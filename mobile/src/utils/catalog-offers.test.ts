import assert from "node:assert/strict";
import test from "node:test";

import { bundledCatalog } from "@/data/catalog";
import type { CatalogOffer } from "@/types/catalog";
import { nextCatalogOfferExpiry, pruneCatalogOffers } from "@/utils/catalog-offers";
import { OFFER_MAX_AGE_MS } from "@/utils/offer-policy";

test("mobile offer expiry selects the next fresh price and then clears the price", () => {
  const now = Date.parse("2026-12-02T12:00:00Z");
  const firstCheckedAt = now - OFFER_MAX_AGE_MS + 500;
  const fixture: CatalogOffer = {
    merchant: "Test",
    url: "https://example.com/model",
    price: 160,
    currency: "EUR",
    availability: "in_stock",
    previousPrice: null,
    stockNote: null,
    lastCheckedAt: new Date(firstCheckedAt).toISOString(),
    priceHistory: []
  };
  const catalog = [
    { ...bundledCatalog[0], currentPrice: 160, offers: [
      fixture,
      { ...fixture, price: 210, lastCheckedAt: new Date(now).toISOString() }
    ] }
  ];
  assert.equal(nextCatalogOfferExpiry(catalog), now + 500);
  assert.equal(pruneCatalogOffers(catalog, now), catalog);
  const repriced = pruneCatalogOffers(catalog, now + 500);
  assert.equal(repriced[0].currentPrice, 210);
  assert.equal(repriced[0].offers.length, 1);
  const expired = pruneCatalogOffers(repriced, now + OFFER_MAX_AGE_MS);
  assert.equal(expired[0].currentPrice, 0);
  assert.deepEqual(expired[0].offers, []);
  assert.equal(nextCatalogOfferExpiry(expired), Infinity);
});
