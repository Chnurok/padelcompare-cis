import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { PrismaClient } from "@prisma/client";

import { rackets } from "../data/rackets.js";
import snapshot from "../mobile/src/data/catalog.json";

test("bundled catalog matches the seed and pairs each racket with its own photo", async () => {
  const source = new Map(rackets.map((racket) => [racket.id, racket]));
  assert.equal(source.size, rackets.length);
  assert.equal(snapshot.length, source.size);
  assert.equal(new Set(snapshot.map((racket) => racket.id)).size, source.size);

  const hashes = await Promise.all(snapshot.map(async (racket) => {
    const item = source.get(racket.id);
    assert.ok(item, racket.id);
    assert.equal(racket.imageUrl, item.imageUrl);
    if ("verifiedAt" in item) assert.equal(racket.sourceUrl, item.shopUrl);
    const filename = racket.imageUrl.split("/").at(-1);
    const [web, mobile] = await Promise.all([
      readFile(new URL(`../public${racket.imageUrl}`, import.meta.url)),
      readFile(new URL(`../mobile/assets/rackets/${filename}`, import.meta.url))
    ]);
    assert.deepEqual(web, mobile, racket.id);
    return createHash("sha256").update(web).digest("hex");
  }));
  assert.equal(new Set(hashes).size, snapshot.length, "Duplicate product photo in the release snapshot");
});

test("release SQLite contains exactly the bundled models and no runtime data", async () => {
  const path = fileURLToPath(new URL("../prisma/dev.db", import.meta.url)).replaceAll("\\", "/");
  const db = new PrismaClient({ datasourceUrl: `file:${path}` });
  try {
    const [rows, offers, prices, events, leads, runs] = await Promise.all([
      db.racket.findMany({ select: { slug: true } }),
      db.offer.count(),
      db.offerPriceLog.count(),
      db.analyticsEvent.count(),
      db.lead.count(),
      db.importRun.count()
    ]);
    assert.deepEqual(rows.map(({ slug }) => slug).sort(), snapshot.map(({ id }) => id).sort());
    assert.deepEqual({ offers, prices, events, leads, runs }, { offers: 0, prices: 0, events: 0, leads: 0, runs: 0 });
  } finally {
    await db.$disconnect();
  }
});
