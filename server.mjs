// Local development server: serves the static frontend and /api/radar
// with the exact same proxy logic used by the Vercel function.
// Usage:  node server.mjs            (sample data mode)
//         COINGECKO_API_KEY=... COINGECKO_API_PLAN=demo node server.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { getRadar } from "./lib/radar.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 4173);
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".md": "text/markdown", ".svg": "image/svg+xml", ".png": "image/png" };
const BLOCKED = new Set([".env", "server.mjs"]);

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/radar") {
    try {
      const data = await getRadar(process.env);
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify(data));
    } catch (err) {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Radar proxy failed", detail: String(err?.message || err) }));
    }
    return;
  }
  const rel = normalize(url.pathname === "/" ? "index.html" : url.pathname.slice(1));
  if (rel.startsWith("..") || BLOCKED.has(rel) || rel.startsWith("api/") || rel.startsWith("lib/")) {
    res.writeHead(404).end("Not found");
    return;
  }
  try {
    const body = await readFile(join(root, rel));
    res.writeHead(200, { "content-type": TYPES[extname(rel)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

server.listen(port, () => {
  console.log(`Solana Long Tail Radar: http://localhost:${port}`);
  console.log(process.env.COINGECKO_API_KEY ? "Mode: live CoinGecko data (key from environment)" : "Mode: sample data (set COINGECKO_API_KEY for live data)");
});
