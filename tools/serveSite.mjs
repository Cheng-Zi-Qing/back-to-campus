import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { gzipSync } from "node:zlib";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".wasm": "application/wasm" };
const SHRUNK = new Set([".html", ".js", ".css", ".json", ".svg"]);

export async function serveSite(folder) {
  const shrunk = new Map();
  const server = createServer(async (request, response) => {
    const path = normalize(new URL(request.url ?? "/", "http://site").pathname);
    const kind = extname(path);
    try {
      const bytes = await readFile(join(folder, path));
      const isShrunk = SHRUNK.has(kind);
      if (isShrunk && !shrunk.has(path)) shrunk.set(path, gzipSync(bytes));
      response.writeHead(200, { "content-type": TYPES[kind] ?? "application/octet-stream", ...(isShrunk ? { "content-encoding": "gzip" } : {}) });
      response.end(isShrunk ? shrunk.get(path) : bytes);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}/map.html`, stop: () => server.close() };
}
