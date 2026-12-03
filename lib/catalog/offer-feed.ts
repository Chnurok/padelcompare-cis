import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { isFreshOfferCheck } from "@/mobile/src/utils/offer-policy";

const feedSchema = z.object({
  merchant: z.string().trim().min(2).max(100),
  checkedAt: z.string().datetime({ offset: true }),
  offers: z.array(z.object({
    racketId: z.string().trim().min(3).max(120),
    url: z.string().trim().max(2048).url().refine((url) => {
      try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && !parsed.username && !parsed.password;
      } catch {
        return false;
      }
    }, "Use a public HTTPS product URL"),
    currency: z.literal("EUR"),
    price: z.number().positive().finite(),
    previousPrice: z.number().positive().finite().optional(),
    availability: z.enum(["in_stock", "limited", "preorder", "out_of_stock"])
  }).strict()).min(1).max(500)
}).strict().superRefine(({ offers }, context) => {
  const seen = new Set<string>();
  for (const [index, offer] of offers.entries()) {
    if (seen.has(offer.racketId)) {
      context.addIssue({ code: "custom", path: ["offers", index, "racketId"], message: "Duplicate racketId" });
    }
    seen.add(offer.racketId);
    if (offer.previousPrice !== undefined && offer.previousPrice <= offer.price) {
      context.addIssue({ code: "custom", path: ["offers", index, "previousPrice"], message: "Previous price must exceed current price" });
    }
  }
});

export async function importOfferFeed(db: PrismaClient, raw: unknown, apply = false) {
  const feed = feedSchema.parse(raw);
  const checkedAt = new Date(feed.checkedAt);
  const importedAt = new Date();
  if (!isFreshOfferCheck(checkedAt, importedAt.getTime())) {
    throw new Error("The feed must have been checked within the last 48 hours.");
  }
  const sourceLabel = `Offer feed: ${feed.merchant}`;
  const merchantSlug = feed.merchant.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (!merchantSlug) throw new Error("Supply a merchant name with Latin letters or digits.");

  return db.$transaction(async (tx) => {
    const [rackets, merchant] = await Promise.all([
      tx.racket.findMany({
        where: { slug: { in: feed.offers.map((offer) => offer.racketId) } },
        select: { id: true, slug: true, brandId: true }
      }),
      tx.merchant.findUnique({ where: { slug: merchantSlug } })
    ]);
    if (merchant && merchant.name !== feed.merchant) {
      throw new Error(`Use the existing store's exact name "${merchant.name}".`);
    }

    const bySlug = new Map(rackets.map((racket) => [racket.slug, racket]));
    const unknown = feed.offers.filter((offer) => !bySlug.has(offer.racketId));
    if (unknown.length) {
      throw new Error(`Unknown racket IDs: ${unknown.map((offer) => offer.racketId).slice(0, 10).join(", ")}`);
    }

    const current = merchant ? await tx.offer.findMany({
      where: { merchantId: merchant.id, racketId: { in: rackets.map((racket) => racket.id) } }
    }) : [];
    const currentByRacket = new Map(current.map((offer) => [offer.racketId, offer]));
    if (currentByRacket.size !== current.length) {
      throw new Error("Multiple existing offers for this store and racket. Resolve the duplicate before importing.");
    }

    const changes = feed.offers.flatMap((offer) => {
      const racketId = bySlug.get(offer.racketId)!.id;
      const existing = currentByRacket.get(racketId);
      const previousCheck = existing?.lastCheckedAt?.getTime();
      if (previousCheck !== undefined && previousCheck > checkedAt.getTime()) return [];
      if (existing && previousCheck === checkedAt.getTime()) {
        const same = existing.productUrl === offer.url && existing.currency === offer.currency &&
          Number(existing.priceAmount) === offer.price && existing.availability === offer.availability &&
          (existing.previousPrice === null ? undefined : Number(existing.previousPrice)) === offer.previousPrice;
        if (!same) throw new Error(`Conflicting data for ${offer.racketId} at the same timestamp.`);
        return [];
      }
      return [{ offer, racketId, existing }];
    });

    const created = changes.filter(({ existing }) => !existing).length;
    const summary = {
      dryRun: !apply,
      merchant: feed.merchant,
      created,
      updated: changes.length - created,
      skipped: feed.offers.length - changes.length
    };
    if (!apply || changes.length === 0) return summary;

    const store = merchant ?? await tx.merchant.create({ data: { slug: merchantSlug, name: feed.merchant } });
    for (const { offer, racketId, existing } of changes) {
      const historyChanged = !existing || Number(existing.priceAmount) !== offer.price ||
        existing.currency !== offer.currency || existing.availability !== offer.availability;
      const data = {
        productUrl: offer.url,
        currency: offer.currency,
        priceAmount: offer.price,
        previousPrice: offer.previousPrice ?? null,
        availability: offer.availability,
        stockNote: null,
        lastCheckedAt: checkedAt,
        importedAt,
        sourceLabel,
        priceHistory: historyChanged ? {
          create: {
            priceAmount: offer.price,
            currency: offer.currency,
            availability: offer.availability,
            capturedAt: checkedAt
          }
        } : undefined
      };
      if (existing) {
        await tx.offer.update({ where: { id: existing.id }, data });
      } else {
        await tx.offer.create({ data: { ...data, racketId, merchantId: store.id } });
      }
    }

    await tx.importRun.create({
      data: {
        sourceLabel,
        rackets: rackets.length,
        createdCount: created,
        updatedCount: summary.updated,
        offers: changes.length,
        brands: new Set(rackets.map((racket) => racket.brandId)).size,
        merchants: 1,
        payloadSize: feed.offers.length
      }
    });
    return summary;
  }, { timeout: 30_000 });
}
