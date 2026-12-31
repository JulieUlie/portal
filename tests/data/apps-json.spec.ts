// apps.json is edited by hand on every release, so its rules are checked here.
import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { withList } from '../../scripts/static-list.mjs';

const site = fileURLToPath(new URL('../../site/', import.meta.url));
const { apps, categories } = JSON.parse(readFileSync(join(site, 'apps.json'), 'utf8'));
const file = (src: string) => join(site, src.split('?')[0]);

test('slugs are unique and only the portfolio is pinned', () => {
  const slugs = apps.map((a: any) => a.slug);
  expect(new Set(slugs).size).toBe(slugs.length);
  expect(apps.filter((a: any) => a.pinned).map((a: any) => a.slug)).toEqual(['portfolio']);
});

for (const a of apps) {
  test(`${a.slug}: complete, in both languages, with pictures that exist`, () => {
    for (const k of ['slug', 'name', 'url', 'summary', 'category']) expect(a[k], k).toBeTruthy();
    expect(a.slug).toMatch(/^[a-z0-9-]+$/);
    expect(a.url).toMatch(/^https:\/\//);
    expect(Object.keys(categories)).toContain(a.category);
    for (const k of ['summary', 'whatsNew', 'tests', 'details']) {
      if (a[k] && typeof a[k] === 'object') { expect(a[k].en, `${k}.en`).toBeTruthy(); expect(a[k].nl, `${k}.nl`).toBeTruthy(); }
    }
    if (a.version) expect(a.version).toMatch(/^v\d+(\.\d+)*$/);
    if (a.updated) {
      expect(a.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Date.parse(a.updated), 'updated lies in the future').toBeLessThan(Date.now() + 864e5);
    }
    if (a.color) expect(a.color).toMatch(/^#[0-9a-f]{6}$/i);
    if (a.repo) expect(a.repo).toMatch(/^https:\/\/github\.com\/JulieUlie\//);
    for (const src of [a.image, ...(a.slides ?? [])].filter(Boolean)) {
      expect(existsSync(file(src)), src).toBe(true);
      // the small version for phones: node scripts/small-images.mjs
      expect(existsSync(file(src.replace('img/', 'img/s/'))), `small version of ${src}`).toBe(true);
    }
  });
}

test('the share banner in index.html exists, and the plain list of apps is up to date', () => {
  const html = readFileSync(join(site, 'index.html'), 'utf8');
  expect(withList(html, apps), 'run: node scripts/static-list.mjs').toBe(html);
  for (const a of apps) expect(html).toContain(`<a href="${a.url}">`);
  const banners = [...html.matchAll(/https:\/\/apps\.julietous\.workers\.dev\/(img\/[^"]+)/g)].map(m => m[1]);
  expect(banners.length).toBeGreaterThanOrEqual(3);
  expect(new Set(banners).size, 'all three tags name the same banner').toBe(1);
  expect(existsSync(file(banners[0]))).toBe(true);
});
