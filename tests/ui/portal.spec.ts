import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { DATA, open } from '../support';

const names = (page: Page) => page.locator('.card__title a');
const chip = (page: Page, name: string) => page.getByRole('group', { name: /Category|Categorie/ }).getByRole('button', { name });

test('pinned first, then the most recently updated; sorting by name keeps the pin', async ({ page }) => {
  await open(page, '/?sort=updated');
  await expect(names(page)).toHaveText(['Home', 'Zebra', 'Mango', 'Alpha']);
  await page.locator('#sort').click();
  await expect(names(page)).toHaveText(['Home', 'Alpha', 'Mango', 'Zebra']);
  await expect(page).toHaveURL(/\?sort=name$/);
});

test('a category filters the cards, tells screen readers, and lives in the URL @mobile', async ({ page }) => {
  await open(page);
  await chip(page, 'Games').click();
  await expect(names(page)).toHaveText(['Mango', 'Zebra']);
  await expect(chip(page, 'Games')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status')).toHaveText('2 of 4 apps');
  await page.reload();
  await expect(names(page)).toHaveText(['Mango', 'Zebra']);
});

test('a shared search link works in both languages, and no match offers to show all', async ({ page }) => {
  await open(page, '/?q=nederlands+alpha');
  await expect(names(page)).toHaveText(['Alpha']);
  await open(page, '/?q=nothinglikethis');
  await expect(names(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(names(page)).toHaveCount(4);
});

test('an unknown category in the link falls back to all apps', async ({ page }) => {
  await open(page, '/?cat=nope');
  await expect(names(page)).toHaveCount(4);
});

test('the details show everything about an app, and Back and Escape close them @mobile', async ({ page }) => {
  await open(page);
  await expect(names(page).filter({ hasText: 'Alpha' })).toHaveAttribute('href', 'https://example.com/alpha'); // a link search engines can follow
  await names(page).filter({ hasText: 'Alpha' }).click();
  const dlg = page.getByRole('dialog', { name: 'Alpha' });
  await expect(dlg).toBeVisible();
  await expect(page).toHaveURL(/#alpha$/);
  await expect(dlg.locator('#dlg-new')).toContainText('New in v2');
  await expect(dlg.locator('#dlg-new')).toContainText('Faster search');
  await expect(dlg.locator('#dlg-tests')).toContainText('12 tests');
  await expect(dlg.getByRole('link', { name: 'Open Alpha' })).toHaveAttribute('href', 'https://example.com/alpha');
  await expect(dlg.getByRole('link', { name: 'Source code on GitHub' })).toHaveAttribute('href', 'https://github.com/JulieUlie/alpha');
  await page.goBack();
  await expect(dlg).toBeHidden();
  await names(page).filter({ hasText: 'Alpha' }).click();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  await expect(page).not.toHaveURL(/#/);
});

test('a link with #app opens its details; a source link outside GitHub is not shown', async ({ page }) => {
  await open(page, '/#mango');
  await expect(page.getByRole('dialog', { name: 'Mango' })).toBeVisible();
  await expect(page.locator('#dlg-repo')).toBeHidden();
  await expect(page.locator('#dlg-new')).toBeHidden();
});

test('Dutch: texts, page language and link, remembered on the next visit', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'NL' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await expect(chip(page, 'Spelletjes')).toBeVisible();
  await expect(page).toHaveURL(/lang=nl/);
  await page.goto('/');
  await expect(chip(page, 'Spelletjes')).toBeVisible();
});

test('many apps go over pages, with buttons and arrow keys', async ({ page }) => {
  const apps = Array.from({ length: 60 }, (_, i) => ({ ...DATA.apps[1], slug: `a${i}`, name: `App ${String(i).padStart(2, '0')}` }));
  await open(page, '/?sort=name', { ...DATA, apps });
  await expect(names(page).first()).toHaveText('App 00', { timeout: 3000 });   // a long list must not freeze the page
  await expect(page.locator('#prev')).toBeDisabled();
  await page.locator('#next').click();
  await expect(names(page).first()).not.toHaveText('App 00');
  await page.locator('#next').blur();
  await page.keyboard.press('ArrowLeft');
  await expect(names(page).first()).toHaveText('App 00');
});

test('a list that cannot be loaded says so', async ({ page }) => {
  await page.route('**/apps.json', r => r.fulfill({ status: 500 }));
  await open(page, '/', null);
  await expect(page.getByText('The list of apps could not be loaded. Please reload the page.')).toBeVisible();
});

test('the real list: every app has a card and every picture loads', async ({ page, request }) => {
  const { apps } = await (await request.get('/apps.json')).json();
  await open(page, '/', null);
  await expect(page.locator('#count')).toHaveText(String(apps.length).padStart(2, '0'));
  for (const src of apps.flatMap((a: any) => [a.image, ...(a.slides ?? [])]).filter(Boolean))
    expect((await request.get('/' + src)).status(), src).toBe(200);
});

for (const [name, path] of [['overview', '/'], ['details', '/#applytrack'], ['Dutch', '/?lang=nl']]) {
  test(`no WCAG A/AA problems: ${name}`, async ({ page }) => {
    await open(page, path, null);
    await expect(names(page).first()).toBeAttached();
    if (path.includes('#')) await expect(page.locator('#dlg')).toBeVisible();
    await page.waitForTimeout(500);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '')).join(' | ')}`)).toEqual([]);
  });
}

// 14 apps left strips too low for the names under the small cards (28 Dec 2026)
for (const [width, height] of [[1440, 800], [1366, 641], [1280, 720], [1536, 737], [1600, 860], [1920, 953], [1100, 800], [1024, 700], [2560, 1313], [1440, 789], [1300, 760]])
  test(`no name under a card is cut off at ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('.card').first()).toBeVisible();
    const cut = await page.locator('.card__info').evaluateAll(list => list.filter(i => (i as HTMLElement).checkVisibility()).flatMap(i => {
      const n = i.querySelector('.card__name') as HTMLElement | null;
      if (!n?.checkVisibility()) return [];
      const a = n.getBoundingClientRect(), b = i.getBoundingClientRect();
      return a.top < b.top - 1 || a.bottom > b.bottom + 1 ? [n.textContent + ' ' + Math.round(b.height) + 'px'] : [];
    }));
    expect(cut).toEqual([]);
  });

test('an unknown address gives the 404 page with a way back @mobile', async ({ page }) => {
  const res = await page.goto('/no/such/page');
  expect(res!.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await expect(page.getByRole('link', { name: 'See all apps' })).toHaveAttribute('href', '/');
});

test('canonical address, icons and landmarks are in place', async ({ page, request }) => {
  await open(page);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://apps.julietous.workers.dev/');
  for (const rel of ['icon', 'apple-touch-icon']) {
    expect((await request.get((await page.locator(`link[rel="${rel}"]`).getAttribute('href'))!)).status(), rel).toBe(200);
  }
  await expect(page.locator('main h1')).toHaveCount(1);
  expect((await new AxeBuilder({ page }).withTags(['best-practice']).analyze()).violations).toEqual([]);
});
