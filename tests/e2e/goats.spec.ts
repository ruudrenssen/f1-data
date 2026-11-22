import { test, expect } from '@playwright/test';

test('nav has GOATS and the page shows four boards of ten', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'GOATS' }).first().click();
  await expect(page).toHaveURL(/\/goats/);
  await expect(page.locator('.goat-board')).toHaveCount(4);
  for (const b of ['wins', 'poles', 'titles', 'dnfs']) await expect(page.locator(`[data-board="${b}"] .goat-row`).nth(9)).toBeAttached();
  await expect(page.locator('[data-board="wins"] .goat-row').first()).toContainText('Lewis Hamilton');
});

test('the top 10 keeps everyone tied with tenth place', async ({ page }) => {
  await page.goto('/goats');
  const wins = page.locator('[data-board="wins"] .goat-row');
  await expect(wins).toHaveCount(11);
  await expect(wins.nth(10)).toContainText('Niki Lauda');
  await expect(page.locator('[data-board="titles"] .goat-row', { hasText: 'Niki Lauda' })).toHaveCount(1);
});

test('show more expands to 25 and back', async ({ page }) => {
  await page.goto('/goats');
  const wins = page.locator('[data-board="wins"]');
  await expect(wins.locator('.goat-row')).toHaveCount(11);
  await wins.locator('.goat-more').click();
  await expect(wins.locator('.goat-row').nth(24)).toBeAttached();
  await wins.locator('.goat-more').click();
  await expect(wins.locator('.goat-row')).toHaveCount(11);
});

test('titles toggle switches to teams', async ({ page }) => {
  await page.goto('/goats');
  await page.locator('#titles-teams').click();
  await expect(page.locator('[data-board="titles"] .goat-row').first()).toContainText('Ferrari');
  await expect(page.locator('#titles-teams')).toHaveAttribute('aria-pressed', 'true');
});

test('focusing a row shows its details', async ({ page }) => {
  await page.goto('/goats');
  const row = page.locator('[data-board="wins"] .goat-row').first();
  await row.focus();
  await expect(row.locator('.goat-detail')).toBeVisible();
  await expect(row.locator('.goat-detail')).toContainText('400 starts');
});

test('phone width has one column and no horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/goats');
  await expect(page.locator('[data-board="wins"] .goat-row').first()).toBeVisible();
  const [a, b] = await page.locator('.goat-board').evaluateAll((els) => els.slice(0, 2).map((e) => e.getBoundingClientRect().left));
  expect(a).toBe(b);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
