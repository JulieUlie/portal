// The Samsung TV app (apps/tv) shows this portal's apps.json. Its folder is packaged whole for the TV, so its
// tests live here. The files are served through page.route; the remote is the keyboard with the TV's key codes.
import { test, expect, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { DATA } from '../support';

const tv = fileURLToPath(new URL('../../../tv/', import.meta.url));
test.skip(!existsSync(join(tv, 'tv.js')), 'the TV app is not in this repository');

async function open(page: Page, live: 'ok' | 'down' = 'ok', bundled: 'ok' | 'missing' = 'ok') {
  const calls: string[] = [];
  await page.exposeFunction('tvCall', (s: string) => { calls.push(s); });
  await page.addInitScript(() => {
    const w = window as any;
    w.tizen = {
      ApplicationControl: function (this: any, _op: string, url: string) { this.url = url; },
      application: {
        launchAppControl: (c: any) => w.tvCall('open ' + c.url),
        getCurrentApplication: () => ({ exit: () => w.tvCall('exit') }),
      },
    };
  });
  await page.route('https://apps.julietous.workers.dev/**', r =>
    live === 'ok' && r.request().url().endsWith('/apps.json')
      ? r.fulfill({ json: DATA, headers: { 'access-control-allow-origin': '*' } }) : r.abort());
  await page.route('http://tv.test/**', r => {
    const name = new URL(r.request().url()).pathname.slice(1) || 'index.html';
    if (name === 'apps.json' && bundled === 'missing') return r.fulfill({ status: 404 });
    return existsSync(join(tv, name)) ? r.fulfill({ path: join(tv, name) }) : r.fulfill({ status: 404 });
  });
  await page.goto('http://tv.test/');
  return calls;
}
const focused = (page: Page) => page.locator('.tile.focused .name');

test('shows the live list, pinned first, with the first tile in focus', async ({ page }) => {
  await open(page);
  await expect(page.locator('.tile')).toHaveCount(4);
  await expect(focused(page)).toHaveText(/^Home/);
});

test('arrow keys reach every tile, and stop at the edge', async ({ page }) => {
  await open(page);
  await expect(focused(page)).toHaveText(/^Home/);
  await page.keyboard.press('ArrowLeft');
  await expect(focused(page)).toHaveText(/^Home/);
  const seen = new Set<string>();
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowUp']) {
    seen.add((await focused(page).textContent())!);
    await page.keyboard.press(key);
  }
  seen.add((await focused(page).textContent())!);
  expect(seen.size).toBe(4);
});

test('OK opens the app in the TV browser and Back closes the TV app', async ({ page }) => {
  const calls = await open(page);
  await expect(focused(page)).toHaveText(/^Home/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#toast')).toHaveText('Opening: Home');
  await page.evaluate(() => document.dispatchEvent(Object.defineProperty(new KeyboardEvent('keydown', { bubbles: true }), 'keyCode', { value: 10009 })));
  await expect.poll(() => calls).toEqual(['open https://example.com/home', 'exit']);
});

test('without internet it shows the bundled list', async ({ page }) => {
  await open(page, 'down');
  await expect(page.locator('.tile')).toHaveCount(JSON.parse(readFileSync(join(tv, 'apps.json'), 'utf8')).apps.length);
});

test('without any list it says it is offline', async ({ page }) => {
  await open(page, 'down', 'missing');
  await expect(page.locator('#toast')).toHaveText('Offline: cannot load apps');
});

test('all tiles of the real list fit a 1920×1080 screen', async ({ page }) => {
  await open(page, 'down');
  await expect(page.locator('.tile').first()).toBeVisible();
  const box = await page.locator('#grid').evaluate(g => ({ x: g.scrollWidth - g.clientWidth, y: g.scrollHeight - g.clientHeight }));
  expect(box.x).toBeLessThanOrEqual(1);
  expect(box.y).toBeLessThanOrEqual(1);
});

test('the bundled fallback list matches the portal', () => {
  const portal = fileURLToPath(new URL('../../site/apps.json', import.meta.url));
  expect(JSON.parse(readFileSync(join(tv, 'apps.json'), 'utf8'))).toEqual(JSON.parse(readFileSync(portal, 'utf8')));
});
