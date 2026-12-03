import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const snapshot: unknown[] = JSON.parse(readFileSync(new URL("../mobile/src/data/catalog.json", import.meta.url), "utf8"));
const firstId = "nox-pagenius1827";
const secondId = "nox-paqusad27";

test("Pages landing leads to a working catalog and comparison", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("http://127.0.0.1:3211/padelcompare-cis/");
  await page.getByRole("link", { name: "Открыть каталог →" }).click();
  await expect(page.locator("article.card")).toHaveCount(snapshot.length);
  await page.getByRole("combobox", { name: "Бренд" }).selectOption("Nox");
  const search = page.getByRole("searchbox", { name: "Поиск" });
  await search.fill("Genius 18K Alum by Agustín Tapia 2027");
  const card = page.locator("article.card");
  await expect(card).toHaveCount(1);
  await expect(card.getByRole("link", { name: "Характеристики у производителя" }))
    .toHaveAttribute("href", /noxsport\.com\/en\/products\//);
  await card.getByRole("img").scrollIntoViewIfNeeded();
  await expect.poll(() => card.getByRole("img").evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await card.getByRole("button", { name: "Добавить к сравнению" }).click();
  await search.fill("Equation Soft Advanced 2027");
  await card.getByRole("button", { name: "Добавить к сравнению" }).click();
  await expect(page.locator("#compare table thead th")).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(errors).toEqual([]);
});

test("Next app serves product, discovery, comparison and deals routes", async ({ page, request }) => {
  const catalog = await request.get("/api/catalog/rackets");
  expect(catalog.ok()).toBeTruthy();
  expect(catalog.headers()["cache-control"]).toBe("no-store");
  expect((await catalog.json()).total).toBe(snapshot.length);

  for (const [path, heading] of [
    [`/rackets/${firstId}`, /Genius 18K Alum/],
    ["/brands/nox", /Nox/i],
    ["/collections/control-rackets", /Контрольные ракетки/],
    ["/best-for/best-control-padel-rackets", /Best control padel rackets/i],
    ["/finder", /подбор/i],
    ["/deals", /Проверенных скидок пока нет/],
    ["/app", /Твоя следующая ракетка/]
  ] as const) {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response?.status(), path).toBe(200);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
  }

  await page.goto(`/compare?ids=${firstId},${secondId}`);
  await expect(page.getByRole("columnheader", { name: /Genius 18K Alum/ })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: /Equation SOFT Advanced/i })).toBeVisible();
  await expect(page.getByText(/€0\b|EUR 0\b/)).toHaveCount(0);
});

test("admin and import are protected, dry run and analytics are safe", async ({ page, request }) => {
  expect((await request.get("/admin/import")).status()).toBe(401);
  expect((await request.post("/api/admin/import", { data: { dryRun: true } })).status()).toBe(401);
  const auth = Buffer.from("release-check:local-smoke-test-only").toString("base64");
  await page.setExtraHTTPHeaders({ Authorization: `Basic ${auth}` });
  expect((await page.goto("/admin/import", { waitUntil: "domcontentloaded" }))?.status()).toBe(200);
  await page.getByRole("button", { name: "Dry run" }).click();
  await expect(page.getByText("Dry run прошёл.", { exact: false })).toBeVisible();

  const event = await request.post("/api/events", { data: { type: "release_check" } });
  expect(event.ok()).toBeTruthy();
  expect((await event.json()).persistence).toBe("disabled");
});
