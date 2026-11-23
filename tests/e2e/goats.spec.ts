import { test, expect } from '@playwright/test';

test('nav has GOATS and the page shows four boards of ten', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'GOATS' }).first().click();
  await expect(page).toHaveURL(/\/goats/);
  await expect(page.locator('.goat-board')).toHaveCount(5);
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

test('range from the URL recounts the boards', async ({ page }) => {
  await page.goto('/goats?from=1980&to=1989');
  await expect(page.locator('#from')).toHaveValue('1980');
  await expect(page.locator('#to')).toHaveValue('1989');
  await expect(page.locator('[data-board="wins"] .goat-row').first()).toContainText('Alain Prost');
});

test('changing the range updates boards and URL', async ({ page }) => {
  await page.goto('/goats');
  await page.locator('#to').selectOption('1957');
  await expect(page).toHaveURL(/to=1957/);
  await expect(page.locator('[data-board="wins"] .goat-row').first()).toContainText('Juan Fangio');
  await page.locator('#titles-teams').click();
  await expect(page.getByText('No team titles in this range.')).toBeVisible();
  await expect(page.locator('[data-board="titles"] .goat-more')).toBeHidden();
});

test('From after To moves To along', async ({ page }) => {
  await page.goto('/goats?from=1980&to=1989');
  await page.locator('#from').selectOption('1995');
  await expect(page.locator('#to')).toHaveValue('1995');
  await expect(page).toHaveURL(/from=1995&to=1995/);
});

test('win percentage board needs 10 starts and shows percentages', async ({ page }) => {
  await page.goto('/goats');
  const row = page.locator('[data-board="winpct"] .goat-row').first();
  await expect(row).toContainText('Juan Fangio');
  await expect(row.locator('.goat-value')).toHaveText('47.1%');
  await row.focus();
  await expect(row.locator('.goat-detail')).toContainText('24 wins from 51 starts');
  await expect(page.getByText('At least 10 starts in the range.')).toBeVisible();
});
