import { defineConfig, devices } from '@playwright/test';

// Local: serves ./site itself. Live: BASE_URL=https://... npm test
const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:8142';
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [...(process.env.CI ? [['github'] as ['github']] : []), ['list'], ['html', { open: 'never' }]],
  use: { baseURL: BASE_URL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    // apps.json itself, and the TV app that reads it (skipped where ../tv is not there, such as on GitHub)
    { name: 'data', testDir: './tests/data' },
    { name: 'tv', testDir: './tests/tv', use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } } },
    { name: 'chromium', testDir: './tests/ui', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testDir: './tests/ui', grep: /@mobile/, use: { ...devices['Pixel 7'] } },
    // Screen formats: the most used phones, tablets and desktop screens (tests/formats/formats.ts), in Chromium.
    { name: 'formats', testDir: './tests/formats' },
  ],
  webServer: process.env.BASE_URL ? undefined : { command: 'node scripts/serve.mjs 8142', url: BASE_URL, reuseExistingServer: false },
});
