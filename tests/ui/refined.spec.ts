import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { DATA, open } from '../support';

const names = (page: Page) => page.locator('.card__title a');
const [alpha, zebra, mango, home] = DATA.apps as any[];
const RANKED = { ...DATA, apps: [
  { ...alpha, version: 'v3', tests: '10 tests' },
  { ...zebra, version: 'v12', tests: undefined },
  { ...mango, version: 'v3', tests: '20 Playwright · 5 Postman tests', focus: 'bottom' },
  { ...home, version: 'v1' },
] };

test('the portfolio leads, then the most refined: highest version, then most tests', async ({ page }) => {
  await open(page, '/', RANKED);
  await expect(names(page)).toHaveText(['Home', 'Zebra', 'Mango', 'Alpha']);
});

test('effort stands in for the version number', async ({ page }) => {
  await open(page, '/', { ...RANKED, apps: RANKED.apps.map((a: any) => (a.name === 'Alpha' ? { ...a, effort: 20 } : a)) });
  await expect(names(page)).toHaveText(['Home', 'Alpha', 'Zebra', 'Mango']);
});
test('the sort button goes round: refined, recently updated, name; the link remembers it', async ({ page }) => {
  await open(page, '/', RANKED);
  const sort = page.locator('#sort');
  for (const [label, url] of [['Most refined first', /\/$/], ['Recently updated', /\?sort=updated$/], ['Name (A–Z)', /\?sort=name$/], ['Most refined first', /\/$/]] as const) {
    await expect(sort).toHaveAccessibleName(label);
    await expect(sort.locator('svg:visible')).toHaveCount(1);
    await expect(page).toHaveURL(url);
    await sort.click();
  }
  await page.goto('/?sort=nonsense');
  await expect(sort).toHaveAccessibleName('Most refined first');
});

test('the real list opens with the portfolio, then effort or version from high to low', async ({ page }) => {
  await open(page, '/', null);
  await expect(names(page).first()).toHaveText('Julie Toussaint');
  const real = JSON.parse(readFileSync(new URL('../../site/apps.json', import.meta.url), 'utf8')).apps as any[];
  const v = (await names(page).allTextContents()).slice(1).map(n => { const a = real.find(x => x.name === n); return a.effort || parseInt(a.version.slice(1), 10); });
  expect(v.length).toBeGreaterThan(5);
  expect(v).toEqual([...v].sort((a, b) => b - a));
});

test('a trimmed banner keeps the side with the name', async ({ page }) => {
  await open(page, '/', { ...RANKED, apps: RANKED.apps.map(a => ({ ...a, image: 'img/webcave.webp' })) });
  for (const [slug, side] of [["zebra", "50% 15%"], ["mango", "50% 100%"]])
    await expect(page.locator(`[data-slug="${slug}"] img`)).toHaveCSS("object-position", side);
});

test('small cards show no slideshow dots, large ones do', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await open(page, '/', null);
  await expect(page.locator('.small .slide-dots').first()).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 860 });
  await expect(page.locator('.slide-dots').first()).toBeVisible();
});

test('a shared category link shows its chip in full on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, '/?cat=research', null);
  const chip = page.locator('.chip[aria-pressed="true"]');
  await expect(chip).toContainText('Research');
  const [c, row] = [await chip.boundingBox(), await page.locator('#cats').boundingBox()];
  expect(c!.x).toBeGreaterThanOrEqual(row!.x);
  expect(c!.x + c!.width).toBeLessThanOrEqual(row!.x + row!.width + 1);
});
