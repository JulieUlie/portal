// Can search engines find every app? Checks the live sites named in site/apps.json, plus this portal.
// node scripts/check-findable.mjs
import { readFileSync } from "node:fs";

const { apps } = JSON.parse(readFileSync(new URL("../site/apps.json", import.meta.url), "utf8"));
const PORTAL = "https://apps.julietous.workers.dev/";
const get = async (u) => {
  const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(20000), headers: { "cache-control": "no-cache" } });
  return { status: r.status, robots: r.headers.get("x-robots-tag") || "", type: r.headers.get("content-type") || "", text: (await r.text()).replace(/<style[\s\S]*?<\/style>/g, "") }; // tags inside a style block do not count
};
const titles = new Map(), descriptions = new Map();

async function page(url, bad) {
  const p = await get(url), pick = (re) => (p.text.match(re) || [])[1];
  if (p.status !== 200) bad.push(`${url} answers ${p.status}`);
  if (/noindex/i.test(p.robots) || /<meta name="robots"[^>]*noindex/i.test(p.text)) bad.push(`${url} is noindex`);
  if (pick(/<link rel="canonical" href="([^"]+)"/) !== url) bad.push(`${url} has a wrong or missing canonical`);
  if (!pick(/<html[^>]*lang="([^"]+)"/)) bad.push(`${url} has no lang`);
  const title = pick(/<title>([^<]+)<\/title>/), desc = pick(/<meta name="description"[^>]* content="([^"]+)"/);
  for (const [name, value, seen] of [["title", title, titles], ["description", desc, descriptions]]) {
    if (!value) bad.push(`${url} has no ${name}`);
    else if (seen.has(value)) bad.push(`${url} shares its ${name} with ${seen.get(value)}`);
    else seen.set(value, url);
  }
  for (const m of p.text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch { bad.push(`${url} has broken structured data`); }
  }
  return p.text;
}

async function site(url) {
  const bad = [], home = await page(url, bad);
  if (!home.includes("application/ld+json")) bad.push("no structured data");
  const robots = await get(url + "robots.txt"), map = await get(url + "sitemap.xml");
  if (robots.status !== 200 || !robots.text.includes(`Sitemap: ${url}sitemap.xml`)) bad.push("robots.txt does not name the sitemap");
  if (/^Disallow: *\S/m.test(robots.text)) bad.push("robots.txt blocks something");
  if (map.status !== 200 || !/xml/.test(map.type)) bad.push(`sitemap.xml answers ${map.status} ${map.type}`);
  const locs = [...map.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (!locs.includes(url)) bad.push("home page is not in the sitemap");
  await Promise.all(locs.filter((l) => l !== url).map((l) => (/inbox/.test(l) ? bad.push(`${l} is private`) : page(l, bad))));
  return { url, bad, pages: locs.length };
}

const urls = [...new Set([PORTAL, ...apps.map((a) => a.url)])];
const results = await Promise.all(urls.map((u) => site(u).catch((e) => ({ url: u, bad: [String(e)], pages: 0 }))));
const portal = (await get(PORTAL)).text, general = [];
for (const a of apps) if (!portal.includes(`<a href="${a.url}">`)) general.push(`the portal has no plain link to ${a.url}`);
const inbox = await get("https://job-scanner.julietous.workers.dev/inbox/");
if (!/noindex/.test(inbox.robots)) general.push("the private inbox may be indexed");
for (const r of results) console.log(r.bad.length ? "✗" : "✓", r.url, `${r.pages} page(s)`, r.bad.map((b) => `\n    ${b}`).join(""));
for (const g of general) console.log("✗", g);
process.exitCode = general.length || results.some((r) => r.bad.length) ? 1 : 0;
