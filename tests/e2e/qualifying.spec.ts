import { test, expect } from '@playwright/test';

test('defaults to the latest 2026 GP with lap times', async ({ page }) => {
  await page.goto('/qualifying');
  await expect(page.locator('#race option:checked')).toContainText('Mexico City');
  await expect(page.locator('.qr-row')).toHaveCount(22);
  await expect(page.locator('.qr-cut')).toHaveCount(2);
  await expect(page.locator('#coverage')).toContainText('20 of 23 races');
});

test('2024 Azerbaijan shows the cuts, the Q2 tag and a DNF', async ({ page }) => {
  await page.goto('/qualifying?season=2024&race=1137');
  await expect(page.locator('.qr-row')).toHaveCount(20);
  await expect(page.locator('.qr-tag')).toHaveText('Q2');
  await expect(page.locator('.qr-gained', { hasText: 'DNF' })).toHaveCount(1);
});

test('a race with positions but no times says so', async ({ page }) => {
  await page.goto('/qualifying?season=2026&race=1188');
  await expect(page.locator('.qr-row')).toHaveCount(22);
  await expect(page.locator('.qr-bar')).toHaveCount(0);
  await expect(page.locator('#notimes')).toBeVisible();
});

test('season tab: drivers and teams, kept in the URL', async ({ page }) => {
  await page.goto('/qualifying?season=2023');
  await page.getByRole('tab', { name: 'Season' }).click();
  await expect(page.locator('#race')).toBeHidden();
  await expect(page.locator('#chart-gap .qs-label').first()).toHaveText('VER');
  await expect(page.locator('#chart-gained .qs-label').first()).toHaveText('HUL');
  await expect(page.locator('#chart-gained .qs-value').first()).toHaveText('−2.0');
  await page.getByRole('button', { name: 'Teams' }).click();
  await expect(page).toHaveURL(/mode=teams/);
  await expect(page).toHaveURL(/tab=season/);
  await page.reload();
  await expect(page.locator('#chart-gap .qs-label').first()).toHaveText('Red Bull');
});

test('2001 warns that the ranking says little and fades every bar', async ({ page }) => {
  await page.goto('/qualifying?season=2001&tab=season');
  await expect(page.locator('#warning')).toContainText('Only 1 of 17 races');
  await expect(page.locator('#chart-gap .qs-row:not(.faded)')).toHaveCount(0);
});

test('switching season twice ends on the last choice', async ({ page }) => {
  await page.goto('/qualifying');
  await expect(page.locator('.qr-row').first()).toBeVisible();
  await page.selectOption('#season', '2010');
  await page.selectOption('#season', '2023');
  await expect(page.locator('#race option:checked')).toContainText('Abu Dhabi');
  await expect(page).toHaveURL(/season=2023/);
});

test('fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/qualifying?season=2025');
  await expect(page.locator('.qr-row').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole('tab', { name: 'Season' }).click();
  await expect(page.locator('#chart-gap .qs-row').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('a season that fails to load says so on the Season tab', async ({ page }) => {
  await page.route('**/data/qualifying/2023.json', (r) => r.abort());
  await page.goto('/qualifying?season=2023&tab=season');
  await expect(page.locator('#error')).toContainText("Couldn't load data for this season.");
  await expect(page.locator('#coverage')).toBeHidden();
});
