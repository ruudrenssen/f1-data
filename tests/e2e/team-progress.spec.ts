import { test, expect } from '@playwright/test';

test('shows a bar or "no data" per team for 2024', async ({ page }) => {
  await page.goto('/team-progress?season=2024');
  await expect(page.getByText('Relative to the field — a team can get faster and still show a loss.')).toBeVisible();
  await expect(page.locator('.team-bar, .no-data').first()).toBeVisible();
  expect(await page.locator('.team-bar, .no-data').count()).toBeGreaterThanOrEqual(10);
  const first = (await page.locator('.bar-label').first().textContent())!;
  expect(first.startsWith('+') || first === '0 ms').toBe(true);
});

test('keeps the selection in the URL', async ({ page }) => {
  await page.goto('/team-progress?season=2024');
  await page.locator('#from').selectOption({ index: 0 });
  await expect(page).toHaveURL(/from=\d+/);
});
