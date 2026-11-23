import { test, expect } from '@playwright/test';

const PAGES = ['/', '/lap-times', '/team-progress', '/pit-stops', '/circuits', '/championship', '/qualifying', '/grid', '/forecast', '/goats'];

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of PAGES) {
    test(`hamburger opens and closes the menu on ${path}`, async ({ page }) => {
      await page.goto(path);
      const toggle = page.getByRole('button', { name: 'Menu' });
      const menu = page.locator('#site-menu');
      await expect(toggle).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(menu).toBeHidden();

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(menu.getByRole('link', { name: 'GOATS', exact: true })).toBeVisible();
      // The open menu fits the phone: no horizontal scroll.
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(toggle).toBeFocused();
    });
  }

  test('a click outside closes the menu, a link navigates', async ({ page }) => {
    await page.goto('/lap-times');
    const toggle = page.getByRole('button', { name: 'Menu' });
    await toggle.click();
    await page.mouse.click(200, 800);
    await expect(page.locator('#site-menu')).toBeHidden();
    await toggle.click();
    await page.locator('#site-menu').getByRole('link', { name: 'Championship' }).click();
    await expect(page).toHaveURL(/\/championship/);
    await expect(page.locator('#site-menu')).toBeHidden();
  });

  test('the current page is marked in the menu', async ({ page }) => {
    await page.goto('/qualifying');
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.locator('#site-menu a[aria-current="page"]')).toHaveText('Qualifying');
  });
});

test('on a desktop all links show and there is no hamburger', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
  await expect(page.locator('#site-menu').getByRole('link', { name: 'GOATS', exact: true })).toBeVisible();
});
