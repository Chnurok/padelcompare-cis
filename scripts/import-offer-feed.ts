import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";

import { importOfferFeed } from "../lib/catalog/offer-feed";

const [path, flag, ...extra] = process.argv.slice(2);
if (!path || (flag !== undefined && flag !== "--apply") || extra.length) {
  throw new Error("Usage: npm run offers:feed -- <offers.json> [--apply]");
}
const url = process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL explicitly before running the offer import.");

const payload: unknown = JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, ""));
const db = new PrismaClient({ datasourceUrl: url });
try {
  const result = await importOfferFeed(db, payload, flag === "--apply");
  console.log(JSON.stringify(result, null, 2));
} finally {
  await db.$disconnect();
}
