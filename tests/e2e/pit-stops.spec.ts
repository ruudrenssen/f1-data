import { test, expect } from '@playwright/test';

const seconds = async (page: import('@playwright/test').Page) =>
  (await page.locator('.bar-label').allTextContents()).map((t) => parseFloat(t));

test('shows one column per team for the 2025 season, fastest first', async ({ page }) => {
  await page.goto('/pit-stops?season=2025');
  await expect(page.locator('.pit-column').first()).toBeVisible();
  expect(await page.locator('.pit-column').count()).toBeGreaterThanOrEqual(10);
  const s = await seconds(page);
  expect(s).toEqual([...s].sort((a, b) => a - b));
  expect(s[0]).toBeGreaterThan(1.5);
  expect(s.at(-1)).toBeLessThan(6);
});

test('switches to a single race and keeps it in the URL', async ({ page }) => {
  await page.goto('/pit-stops?season=2024');
  await expect(page.locator('#race')).toHaveValue('season');
  await page.locator('#race').selectOption({ index: 1 });
  await expect(page).toHaveURL(/season=2024&race=\d+/);
  await expect(page.locator('.pit-column').first()).toBeVisible();
  const s = await seconds(page);
  expect(s).toEqual([...s].sort((a, b) => a - b));
  const url = page.url();
  await page.reload();
  await expect(page.locator('#race')).toHaveValue(new URL(url).searchParams.get('race')!);
});

test('only offers seasons and races with stationary times', async ({ page }) => {
  await page.goto('/pit-stops?season=2024');
  const years = (await page.locator('#season option').allTextContents()).map(Number);
  expect(Math.min(...years)).toBe(2024);
  await expect(page.locator('#race option').first()).toHaveText('United States Grand Prix onwards');
  await expect(page.locator('#race option').nth(1)).toContainText('United States Grand Prix');
});
