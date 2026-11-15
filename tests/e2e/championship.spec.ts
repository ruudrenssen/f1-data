import { test, expect } from '@playwright/test';

test('shows the 2021 title fight by default', async ({ page }) => {
  await page.goto('/championship?season=2021');
  await expect(page.locator('.champ-line')).toHaveCount(3);
  await expect(page.locator('#entries .chip[aria-pressed="true"]')).toHaveCount(3);
  await expect(page.locator('.champ-label').first()).toHaveText('VER');
});

test('shows the full 2026 calendar', async ({ page }) => {
  await page.goto('/championship?season=2026');
  await expect(page.locator('.x-axis .tick')).toHaveCount(23);
});

test('switching a chip off and on updates chart and URL', async ({ page }) => {
  await page.goto('/championship?season=2021');
  await page.locator('#entries .chip').first().click();
  await expect(page.locator('.champ-line')).toHaveCount(2);
  await expect(page).toHaveURL(/show=hamilton%2Cbottas|show=hamilton,bottas/);
  await page.locator('#entries .chip').first().click();
  await expect(page.locator('.champ-line')).toHaveCount(3);
});

test('all chips off shows a hint', async ({ page }) => {
  await page.goto('/championship?season=2021&show=max_verstappen');
  await page.locator('#entries .chip[aria-pressed="true"]').click();
  await expect(page.getByText('Pick one or more drivers.')).toBeVisible();
});

test('constructors toggle', async ({ page }) => {
  await page.goto('/championship?season=2021&mode=constructors');
  await expect(page.locator('.champ-label').first()).toHaveText('Mercedes');
});

test('no constructors before 1958', async ({ page }) => {
  await page.goto('/championship?season=1955&mode=constructors');
  await expect(page.locator('#mode-constructors')).toBeDisabled();
  await expect(page).toHaveURL(/mode=drivers/);
});

test('home and menu link to the championship', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Championship' }).first()).toBeVisible();
});
