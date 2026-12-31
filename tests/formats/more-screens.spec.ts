// Screens beyond the usual list in formats.ts: folding phones, phones held sideways, small windows, a zoomed-in page, ultrawide and 4K.
import { test, expect } from '@playwright/test';
import { expectFits, watchErrors } from './formats';
import { open } from '../support';

const SCREENS: [string, number, number, boolean][] = [
  ['folded phone', 344, 748, true], ['smallest phone', 320, 454, true], ['phone 360', 360, 660, true], ['large phone', 430, 739, true],
  ['iPhone sideways', 734, 343, true], ['Android sideways', 780, 300, true], ['iPhone SE sideways', 568, 232, true],
  ['unfolded phone', 717, 730, true], ['smart display', 1024, 600, true], ['HD laptop', 1366, 641, false],
  ['laptop zoomed to 200%', 683, 320, false], ['laptop zoomed to 400%', 320, 180, false], ['half a window', 960, 953, false],
  ['upright monitor', 1080, 1793, false], ['ultrawide 34 inch', 3440, 1313, false], ['super ultrawide', 5120, 1313, false], ['4K', 3840, 2033, false],
];
for (const [name, width, height, touch] of SCREENS) {
  test.describe(`${name} ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    test('cards fill the screen, and the details keep their buttons in view', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, '/', null);
      await expect(page.locator('.card').first()).toBeVisible();
      await expectFits(page, touch, 'overview');
      const layout = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('.card')].map((c) => c.getBoundingClientRect());
        return {
          outside: cards.filter((r) => r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1).length,
          used: (Math.max(...cards.map((r) => r.right)) - Math.min(...cards.map((r) => r.left))) / innerWidth,
          cutNames: [...document.querySelectorAll<HTMLElement>('.card__name > span:first-child')].filter((n) => n.checkVisibility() && n.scrollWidth > n.clientWidth + 1).length,
        };
      });
      expect(layout.outside, 'cards outside the screen').toBe(0);
      expect(layout.used, 'share of the width the cards use').toBeGreaterThan(0.89);
      expect(layout.cutNames, 'names cut off').toBe(0);

      await page.locator('.card').first().click();
      await expect(page.locator('#dlg-open')).toBeFocused();
      const cut = await page.evaluate(() => {
        const box = document.querySelector('.dlg__in')!.getBoundingClientRect(), body = document.querySelector('.dlg__body')!, open = document.querySelector('#dlg-open')!;
        const out = ['#dlg-open', '#dlg-repo', '#dlg-close'].filter((s) => {
          const r = document.querySelector(s)!.getBoundingClientRect();
          return r.left < box.left || r.right > box.right || r.bottom > Math.min(box.bottom, innerHeight) || r.top < box.top;
        });
        if (body.scrollWidth > body.clientWidth + 1) out.push('text wider than the dialog');
        if (open.scrollWidth > open.clientWidth + 1 || open.scrollHeight > open.clientHeight + 1) out.push('text wider than the Open button');
        return out;
      });
      expect(cut).toEqual([]);
      expect(errors).toEqual([]);
    });
  });
}

test('phones get small pictures, a large card gets the full one', async ({ browser }) => {
  for (const [width, height, small] of [[393, 659, true], [1920, 953, false]] as const) {
    const page = await browser.newPage({ viewport: { width, height } });
    await open(page, '/', null);
    const img = page.locator('.card img.on').first();
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
    expect((await img.evaluate((i: HTMLImageElement) => i.currentSrc)).includes('/img/s/')).toBe(small);
    await page.close();
  }
});

test('resizing keeps the cards and their pictures, and every card still opens its own app', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 789 });
  await open(page, '/', null);
  await expect(page.locator('.card').first()).toBeVisible();
  await page.evaluate(() => document.querySelectorAll('.card').forEach((c) => { (c as any).kept = true; }));
  for (const [width, height] of [[1300, 760], [800, 1100], [1920, 953]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => {
      const r = [...document.querySelectorAll('.card')].map((c) => c.getBoundingClientRect());
      return Math.max(...r.map((x) => x.right)) <= innerWidth && Math.max(...r.map((x) => x.right)) > innerWidth * 0.9;
    })).toBe(true);
  }
  expect(await page.evaluate(() => [...document.querySelectorAll('.card')].every((c) => (c as any).kept))).toBe(true);
  await page.locator('[data-slug="webcave"]').click();
  await expect(page.locator('#dlg-title')).toHaveText('Webcave');
});

test('on a phone the one language button switches back and forth and keeps the focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await open(page);
  await page.getByRole('button', { name: 'NL' }).press('Enter');
  await expect(page.getByRole('button', { name: 'EN', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

// a long name, or a phone without the web font, must not push the Open button's text out (31 Dec 2026)
for (const width of [320, 360, 375, 393, 430])
  test(`every app's name fits its Open button at ${width} wide, in a wider font too`, async ({ page, request }) => {
    const { apps } = await (await request.get('/apps.json')).json();
    await page.setViewportSize({ width, height: 700 });
    await open(page, '/', null);
    for (const font of ['', 'Verdana, "DejaVu Sans", sans-serif']) for (const { slug } of apps) {
      await page.evaluate(([f, s]) => { const b = document.querySelector('#dlg-open') as HTMLElement; b.style.fontFamily = f; b.style.letterSpacing = f && '.08em'; location.hash = s; }, [font, slug]);
      await expect(page.locator('#dlg-open')).toBeVisible();
      await expect(page.locator('#dlg-open')).toHaveAttribute('href', apps.find((a: any) => a.slug === slug).url);
      expect(await page.locator('#dlg-open').evaluate((b) => b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1), `${slug} ${font}`).toBe(true);
    }
  });
