import { PrismaClient } from "@prisma/client";

import { rackets } from "../data/rackets.js";

const prisma = new PrismaClient();
type SeedRacket = (typeof rackets)[number];

function slugify(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function main() {
  await prisma.analyticsEvent.deleteMany();
  await prisma.importRun.deleteMany();
  await prisma.lead.deleteMany();
  await prisma.offerPriceLog.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.racketPro.deleteMany();
  await prisma.racketCon.deleteMany();
  await prisma.racket.deleteMany();
  await prisma.merchant.deleteMany();
  await prisma.brand.deleteMany();

  for (const racket of rackets as SeedRacket[]) {
    const verifiedAt = "verifiedAt" in racket && typeof racket.verifiedAt === "string"
      ? racket.verifiedAt
      : undefined;
    const brand = await prisma.brand.upsert({
      where: { name: racket.brand },
      update: {},
      create: {
        name: racket.brand,
        slug: slugify(racket.brand)
      }
    });

    await prisma.racket.create({
      data: {
        externalKey: racket.id,
        slug: racket.id,
        brandId: brand.id,
        model: racket.model,
        fullName: racket.fullName,
        season: racket.season,
        shape: racket.shape,
        skillLevel: racket.skillLevel,
        playStyle: racket.playStyle,
        hardness: racket.hardness,
        weightG: racket.weight,
        balance: racket.balance,
        sweetSpot: racket.sweetSpot,
        faceMaterial: racket.faceMaterial,
        frameMaterial: racket.frameMaterial,
        coreMaterial: racket.coreMaterial,
        verdict: racket.verdict,
        whoItFits: racket.whoItFits,
        sourceLabel: verifiedAt ? racket.shopUrl : "Seed catalog",
        importedAt: new Date(verifiedAt ?? "2026-06-28T00:00:00.000Z"),
        pros: {
          create: racket.pros.map((text: string, position: number) => ({
            text,
            position
          }))
        },
        cons: {
          create: racket.cons.map((text: string, position: number) => ({
            text,
            position
          }))
        }
      }
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
