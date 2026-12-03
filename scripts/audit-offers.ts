import { PrismaClient } from "@prisma/client";
import { getOfferStatus, isFreshOfferCheck } from "../mobile/src/utils/offer-policy";

const flags = process.argv.slice(2);
if (flags.length > 1 || (flags.length === 1 && flags[0] !== "--strict")) {
  throw new Error("Usage: npm run offers:audit -- [--strict]");
}
const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL explicitly before running the offer audit.");

const db = new PrismaClient({ datasourceUrl: url });
try {
  const merchants = await db.merchant.findMany({
    select: {
      name: true,
      offers: { select: { availability: true, currency: true, lastCheckedAt: true } }
    },
    orderBy: { name: "asc" }
  });
  const now = Date.now();
  const stores = merchants.map(({ name, offers }) => {
    let lastCheckedAt: Date | null = null;
    const counts = { live: 0, stale: 0, unavailable: 0, unsupported_currency: 0 };
    for (const offer of offers) {
      counts[getOfferStatus(offer, now)] += 1;
      if (offer.lastCheckedAt && (!lastCheckedAt || offer.lastCheckedAt > lastCheckedAt)) {
        lastCheckedAt = offer.lastCheckedAt;
      }
    }
    const needsAttention = !isFreshOfferCheck(lastCheckedAt, now) || counts.stale > 0 || counts.unsupported_currency > 0;
    return { name, lastCheckedAt, ...counts, needsAttention };
  });
  const status = !stores.length ? "no_feeds" : stores.some((store) => store.needsAttention) ? "attention" : "ok";
  console.log(JSON.stringify({ status, checkedAt: new Date(now), stores }, null, 2));
  if (flags.includes("--strict") && status !== "ok") process.exitCode = 1;
} finally {
  await db.$disconnect();
}
