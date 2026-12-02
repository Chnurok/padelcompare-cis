import assert from "node:assert/strict";
import { copyFile, mkdtemp, rmdir, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { PrismaClient } from "@prisma/client";

import { importOfferFeed } from "../lib/catalog/offer-feed";

test("offer feed validates IDs, updates one merchant and preserves price history", async () => {
  const directory = await mkdtemp(join(tmpdir(), "padel-offers-"));
  const file = join(directory, "catalog.db");
  await copyFile(new URL("../prisma/dev.db", import.meta.url), file);
  const db = new PrismaClient({ datasourceUrl: `file:${file.replaceAll("\\", "/")}` });

  try {
    const now = Date.now();
    const original = {
      merchant: "Feed Test Store",
      checkedAt: new Date(now - 3_000).toISOString(),
      offers: [{
        racketId: "babolat-150181",
        url: "https://example.com/counter-veron-26",
        currency: "EUR",
        price: 210,
        availability: "in_stock"
      }]
    };
    const initialCount = await db.offer.count();
    assert.equal((await importOfferFeed(db, original)).created, 1);
    assert.equal(await db.offer.count(), initialCount);
    await assert.rejects(importOfferFeed(db, {
      ...original, offers: [...original.offers, { ...original.offers[0], racketId: "missing-model" }]
    }, true), /Unknown racket IDs/);
    await assert.rejects(importOfferFeed(db, { ...original, checkedAt: "2020-01-01T00:00:00Z" }), /48 hours/);
    await assert.rejects(importOfferFeed(db, { ...original, offers: [...original.offers, ...original.offers] }), /Duplicate racketId/);
    assert.equal(await db.offer.count(), initialCount);

    assert.equal((await importOfferFeed(db, original, true)).created, 1);
    const other = { ...original, merchant: "Second Feed Test Store" };
    await importOfferFeed(db, other, true);
    const latest = {
      ...original,
      checkedAt: new Date(now - 1_000).toISOString(),
      offers: [{ ...original.offers[0], price: 195, previousPrice: 210, availability: "out_of_stock" }]
    };
    assert.equal((await importOfferFeed(db, latest, true)).updated, 1);
    assert.equal((await importOfferFeed(db, latest, true)).skipped, 1);
    assert.equal((await importOfferFeed(db, original, true)).skipped, 1);
    await assert.rejects(importOfferFeed(db, {
      ...latest, offers: [{ ...latest.offers[0], price: 199 }]
    }, true), /Conflicting data/);

    const offers = await db.offer.findMany({
      where: { merchant: { name: { in: [original.merchant, other.merchant] } } },
      include: { merchant: true, priceHistory: { orderBy: { capturedAt: "asc" } } }
    });
    const changed = offers.find((offer) => offer.merchant.name === original.merchant);
    assert.equal(changed?.availability, "out_of_stock");
    assert.deepEqual(changed?.priceHistory.map((entry) => Number(entry.priceAmount)), [210, 195]);
    assert.equal(Number(offers.find((offer) => offer.merchant.name === other.merchant)?.priceAmount), 210);
    assert.equal(await db.offer.count(), initialCount + 2);
  } finally {
    await db.$disconnect();
    await unlink(file);
    await rmdir(directory);
  }
});
