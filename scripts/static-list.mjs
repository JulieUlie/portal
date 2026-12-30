// Writes the plain list of apps into site/index.html, for visitors without JavaScript and for search engines.
// Run after every change of site/apps.json: node scripts/static-list.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const site = new URL("../site/", import.meta.url);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const en = (v) => (typeof v === "string" ? v : v.en);

export function withList(html, apps) {
  const nl = html.includes("\r\n") ? "\r\n" : "\n";
  const items = apps.map((a) => `          <li><a href="${esc(a.url)}">${esc(a.name)}</a>: ${esc(en(a.summary))}</li>`);
  return html.replace(/(<!-- apps:start[^>]*-->)[\s\S]*?([ \t]*<!-- apps:end -->)/, (_, a, b) => [a, ...items, b].join(nl));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL("index.html", site);
  const { apps } = JSON.parse(readFileSync(new URL("apps.json", site), "utf8"));
  writeFileSync(file, withList(readFileSync(file, "utf8"), apps));
  console.log(`${apps.length} apps written to site/index.html`);
}
