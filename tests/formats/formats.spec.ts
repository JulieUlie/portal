// The overview, an app's details and the Dutch version fit the most used screens (see formats.ts), with the real list.
import { test, expect } from '@playwright/test';
import { FORMATS, expectFits, watchErrors } from './formats';
import { open } from '../support';

for (const f of FORMATS) {
  test.describe(f.name, () => {
    test.use({ ...f.use });

    test('overview, details and Dutch fit the screen', async ({ page }) => {
      const errors = watchErrors(page);
      await open(page, '/', null);
      await expect(page.locator('.card').first()).toBeVisible();
      await expectFits(page, f.touch, 'overview');

      await page.locator('.card').first().click();
      await expect(page.locator('#dlg')).toBeVisible();
      await expectFits(page, f.touch, 'details');
      await page.locator('#dlg-close').click();

      await page.getByRole('button', { name: 'NL' }).click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
      await expectFits(page, f.touch, 'Dutch');
      expect(errors).toEqual([]);
    });
  });
}
