import type { Page } from '@playwright/test';

const app = (slug: string, name: string, category: string, updated: string, more = {}) => ({
  slug, name, category, updated, url: `https://example.com/${slug}`, version: 'v2', color: '#336699',
  summary: { en: `${name} in English`, nl: `${name} in het Nederlands` }, tags: ['Test'], ...more,
});
/** A small fixed list, so the tests do not change with every release. */
export const DATA = {
  categories: { game: { en: 'Games', nl: 'Spelletjes' }, tool: { en: 'Tools', nl: 'Hulpmiddelen' } },
  apps: [
    app('alpha', 'Alpha', 'tool', '2026-01-10', { whatsNew: { en: 'Faster search', nl: 'Sneller zoeken' }, tests: { en: '12 tests', nl: '12 testen' }, repo: 'https://github.com/JulieUlie/alpha' }),
    app('zebra', 'Zebra', 'game', '2026-03-10'),
    app('mango', 'Mango', 'game', '2026-02-10', { repo: 'https://evil.example/repo' }),
    app('home', 'Home', 'tool', '2025-01-01', { pinned: true }),
  ],
};
export async function open(page: Page, path = '/', data: unknown = DATA) {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  if (data) await page.route('**/apps.json', r => r.fulfill({ json: data }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(path);
}
