import { test, expect } from '@playwright/test';

test('defaults to the next GP of 2026', async ({ page }) => {
  await page.goto('/forecast');
  await expect(page.locator('#race option:checked')).toContainText('Las Vegas');
  await expect(page.locator('.fc-bar').first()).toBeVisible();
  await expect(page.locator('.fc-nudge').first()).toBeAttached();
  await expect(page.locator('.fc-actual')).toHaveCount(0);
  await expect(page.getByText(/Based on 20 races of 2026/)).toBeVisible();
});

test('a finished season opens on its last GP with actual results', async ({ page }) => {
  await page.goto('/forecast?season=2025');
  await expect(page.locator('#race option:checked')).toContainText('Abu Dhabi');
  await expect(page.locator('.fc-actual').first()).toBeAttached();
  await expect(page.getByText(/The predicted winner won \d+ of \d+ times/)).toBeVisible();
  await expect(page.getByText(/built from that season and later ones/)).toBeVisible();
});

test('tabs switch views and are kept in the URL', async ({ page }) => {
  await page.goto('/forecast?season=2025');
  await page.getByRole('tab', { name: 'Finishing order' }).click();
  await expect(page.locator('.fc-link').first()).toBeAttached();
  await expect(page).toHaveURL(/tab=order/);
  await page.getByRole('tab', { name: 'Chances' }).click();
  await expect(page.locator('table.fc-chances tbody tr').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Chances' })).toHaveAttribute('aria-selected', 'true');
});

test('upcoming GP shows only the forecast column', async ({ page }) => {
  await page.goto('/forecast?tab=order');
  await expect(page.locator('.fc-slot').first()).toBeAttached();
  await expect(page.locator('.fc-actual-slot')).toHaveCount(0);
});

test('early-season GP says there is not enough data', async ({ page }) => {
  await page.goto('/forecast?season=2026&race=1169&tab=chances');
  await expect(page.getByText('Not enough races yet this season.')).toBeVisible();
  await expect(page.locator('table.fc-chances')).toHaveCount(0);
});

test('a race from another season falls back to the default', async ({ page }) => {
  await page.goto('/forecast?season=2026&race=1100&tab=bogus');
  await expect(page.locator('#race option:checked')).toContainText('Las Vegas');
  await expect(page.getByRole('tab', { name: 'Team pace' })).toHaveAttribute('aria-selected', 'true');
});

test('home page links to the forecast', async ({ page }) => {
  await page.goto('/');
  await page.locator('#forecast').getByRole('link', { name: 'See the forecast' }).click();
  await expect(page).toHaveURL(/\/forecast/);
});
