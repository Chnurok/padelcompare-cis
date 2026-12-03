import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";

const pageUrl = process.env.PAGES_URL;
if (!pageUrl) throw new Error("PAGES_URL is required.");
const revision = process.env.GITHUB_SHA;
if (!revision) throw new Error("GITHUB_SHA is required.");
const base = new URL(pageUrl.endsWith("/") ? pageUrl : `${pageUrl}/`);
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const paths = ["release.json", "index.html", "catalog/index.html", "mobile/src/data/catalog.json"];

for (const path of paths) {
  const expected = path === "release.json"
    ? hash(JSON.stringify({ revision }) + "\n")
    : hash(await readFile(new URL(`../${path}`, import.meta.url)));
  let verified = false;
  for (let attempt = 0; attempt < 10 && !verified; attempt += 1) {
    const pathOnSite = path.endsWith("index.html") ? path.slice(0, -"index.html".length) : path;
    const url = new URL(pathOnSite, base);
    url.searchParams.set("release-check", `${process.env.GITHUB_RUN_ID ?? Date.now()}-${attempt}`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
      verified = response.ok && hash(Buffer.from(await response.arrayBuffer())) === expected;
    } catch {
      // The edge can briefly serve the prior deployment.
    }
    if (!verified && attempt < 9) await wait(5_000);
  }
  assert.ok(verified, `Published path does not match this release: ${path}`);
  console.log(`Verified published ${path}`);
}
