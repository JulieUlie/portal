// Tiny static server for local runs and tests: node scripts/serve.mjs [port]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../site/", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json" };
const port = Number(process.argv[2] || process.env.PORT || 8142);
createServer(async (req, res) => {
  let p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
  if (!p || p.endsWith("/") || p.endsWith("\\")) p += "index.html";
  if (p.includes("..")) { res.writeHead(400).end(); return; }
  try { const body = await readFile(join(root, p)); res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream", "cache-control": "no-store" }).end(body); }
  catch { res.writeHead(404, { "content-type": "text/html" }).end(await readFile(join(root, "404.html"))); } // like not_found_handling "404-page" on Cloudflare
}).listen(port, "127.0.0.1", () => console.log(`portal on http://127.0.0.1:${port}`));
