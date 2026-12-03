import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import { PrismaClient } from "@prisma/client";
import { rackets } from "../data/rackets.js";

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL || "file:./dev.db"
    }
  }
});
const target = resolve("mobile/src/data/catalog.json");

const photoById = new Map(rackets.map((racket) => [racket.id, racket.imageUrl]));

try {
  const rows = await prisma.racket.findMany({
    include: {
      brand: true,
      pros: { orderBy: { position: "asc" } },
      cons: { orderBy: { position: "asc" } }
    },
    orderBy: [{ brand: { name: "asc" } }, { model: "asc" }]
  });

  const catalog = rows.map((row) => ({
    id: row.slug,
    brand: row.brand.name,
    model: row.model,
    fullName: row.fullName,
    season: row.season,
    shape: row.shape,
    skillLevel: row.skillLevel,
    playStyle: row.playStyle,
    hardness: row.hardness,
    weight: row.weightG,
    balance: row.balance,
    sweetSpot: row.sweetSpot,
    faceMaterial: row.faceMaterial,
    frameMaterial: row.frameMaterial,
    coreMaterial: row.coreMaterial,
    currentPrice: 0,
    verdict: row.verdict,
    whoItFits: row.whoItFits,
    pros: row.pros.map((item) => item.text),
    cons: row.cons.map((item) => item.text),
    imageUrl: photoById.get(row.slug) ?? null,
    sourceUrl: row.sourceLabel?.startsWith("https://") ? row.sourceLabel : undefined,
    offers: []
  }));

  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
  console.log(`Exported ${catalog.length} rackets to ${target}`);
} finally {
  await prisma.$disconnect();
}
