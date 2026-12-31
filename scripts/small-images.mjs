// Small versions (640 px wide) of the card banners in apps.json -> site/img/s/, for phones and small cards (smallOf in app.js).
//   node scripts/small-images.mjs      run it after every new or changed banner; a data test fails when one is missing
// Borrows sharp from ../applytrack, like the banner scripts.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url)), site = join(here, '../site');
const sharp = createRequire(join(here, '../../applytrack/package.json'))('sharp');
const { apps } = JSON.parse(readFileSync(join(site, 'apps.json'), 'utf8'));
const files = [...new Set(apps.flatMap((a) => [a.image, ...(a.slides || [])]).filter(Boolean).map((u) => u.split('?')[0]))];
mkdirSync(join(site, 'img/s'), { recursive: true });
let before = 0, after = 0;
await Promise.all(files.map(async (f) => {
  const from = join(site, f), to = join(site, f.replace(/^img\//, 'img/s/'));
  await sharp(from).resize(640).webp({ quality: 80, effort: 6 }).toFile(to);
  before += statSync(from).size; after += statSync(to).size;
}));
console.log(`${files.length} pictures: ${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB`);
