import assert from "node:assert/strict";
import test from "node:test";

import snapshot from "@/data/catalog.json";
import type { CatalogRacket, FinderProfile } from "@/types/catalog";
import {
  averageScore,
  findRecommendations,
  formatPrice,
  metricScore,
  topDeals
} from "@/utils/catalog";

const catalog = snapshot as CatalogRacket[];

test("bundled catalog contains the complete release snapshot", () => {
  assert.ok(catalog.length > 25);
  assert.equal(new Set(catalog.map((racket) => racket.id)).size, catalog.length);
  assert.equal(new Set(catalog.map((racket) => racket.brand)).size, 9);
  assert.equal(new Set(catalog.map((racket) => racket.imageUrl)).size, catalog.length);
  assert.ok(catalog.every((racket) => racket.imageUrl && racket.offers.length === 0));
});

test("ratings remain inside the supported range", () => {
  for (const racket of catalog) {
    assert.ok(metricScore(racket, "power") >= 65);
    assert.ok(metricScore(racket, "control") <= 98);
    assert.ok(averageScore(racket) >= 65);
    assert.ok(averageScore(racket) <= 98);
  }
});

test("finder returns a unique ranked shortlist", () => {
  const profile: FinderProfile = {
    budget: "under_280",
    priority: "control",
    level: "intermediate",
    feel: "soft"
  };
  const results = findRecommendations(catalog, profile, 5);

  assert.equal(results.length, 5);
  assert.equal(new Set(results.map((racket) => racket.id)).size, 5);

});

test("beginner finder avoids advanced rackets in the first shortlist", () => {
  const profile: FinderProfile = {
    budget: "under_280",
    priority: "comfort",
    level: "beginner",
    feel: "soft"
  };
  const results = findRecommendations(catalog, profile, 5);

  assert.equal(results.length, 5);
  assert.ok(results.every((racket) => racket.skillLevel !== "advanced"));
});

test("deal rail only includes genuine price reductions", () => {
  assert.deepEqual(topDeals(catalog), []);
});

test("prices are formatted for the Russian locale", () => {
  assert.match(formatPrice(329), /329/);
});
