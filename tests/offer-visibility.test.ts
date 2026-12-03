import assert from "node:assert/strict";
import { copyFile, mkdtemp, rmdir, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("buyer catalog and deal rankings ignore expired and unavailable offers", async () => {
  const directory = await mkdtemp(join(tmpdir(), "padel-visibility-"));
  const file = join(directory, "catalog.db");
  await copyFile(new URL("../prisma/dev.db", import.meta.url), file);
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = `file:${file.replaceAll("\\", "/")}`;
  const { prisma } = await import("../lib/db");

  try {
    const { getRacketBySlugFromDb, getTopDealsFromDb } = await import("../lib/catalog/catalog-db");
    const slug = "nox-pagenius1827";
    const racket = await prisma.racket.findUniqueOrThrow({ where: { slug } });
    const now = new Date();
    const merchant = await prisma.merchant.create({ data: { name: "Visibility Test Store", slug: "visibility-test-store" } });
    const offer = {
      racketId: racket.id,
      merchantId: merchant.id,
      productUrl: "https://example.com/no-x",
      currency: "EUR",
      priceAmount: 245,
      previousPrice: 280,
      availability: "in_stock",
      lastCheckedAt: now
    };
    await prisma.offer.createMany({ data: [
      offer,
      { ...offer, priceAmount: 50, lastCheckedAt: new Date(now.getTime() - 49 * 60 * 60 * 1000) },
      { ...offer, priceAmount: 70, availability: "out_of_stock" },
      { ...offer, priceAmount: 80, lastCheckedAt: null },
      { ...offer, priceAmount: 90, currency: "GBP" }
    ] });

    const publicRacket = await getRacketBySlugFromDb(slug);
    assert.equal(publicRacket?.currentPrice, 245);
    assert.equal(publicRacket?.offers.length, 1);
    assert.equal((await getTopDealsFromDb()).find((item) => item.id === slug)?.discountAmount, 35);

    await prisma.offer.updateMany({ where: { merchantId: merchant.id }, data: { availability: "out_of_stock" } });
    assert.equal((await getRacketBySlugFromDb(slug))?.currentPrice, 0);
    assert.equal((await getTopDealsFromDb()).some((item) => item.id === slug), false);
  } finally {
    await prisma.$disconnect();
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
    await unlink(file);
    await rmdir(directory);
  }
});
