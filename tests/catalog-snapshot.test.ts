import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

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
