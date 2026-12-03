import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../_site", import.meta.url));
const prefix = "/padelcompare-cis/";
const types = {
  ".html": "text/html; charset=utf-8",
  ".json": "application/json",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg"
};

createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    if (!path.startsWith(prefix)) throw new Error("Outside the Pages mount");
    const entry = path.endsWith("/") ? `${path}index.html` : path;
    const file = resolve(root, entry.slice(prefix.length));
    if (!file.startsWith(root + sep)) throw new Error("Outside the artifact");
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(3211, "127.0.0.1");
