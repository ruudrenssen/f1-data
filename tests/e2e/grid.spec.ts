import { test, expect } from '@playwright/test';

test('nav has Grid slot', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Grid slot' }).first().click();
  await expect(page).toHaveURL(/\/grid/);
  await expect(page.locator('.grid-row').first()).toBeAttached();
  await expect(page.locator('#period')).toHaveValue('2000');
  await expect(page.locator('.grid-row')).toHaveCount(26);
});

test('measure toggle switches to podium', async ({ page }) => {
  await page.goto('/grid');
  await page.locator('#measure-podium').click();
  await expect(page.locator('#measure-podium')).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/measure=podium/);
  const monaco = page.locator('.grid-row[data-ref="monaco"]');
  await monaco.focus();
  await expect(monaco.locator('.grid-detail')).toContainText('in 20 of 26 races');
});

test('clicking a circuit opens the panel', async ({ page }) => {
  await page.goto('/grid');
  await page.locator('.grid-row[data-ref="monaco"]').click();
  const panel = page.locator('#grid-panel');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Monaco · 26 races');
  await expect(page).toHaveURL(/circuit=monaco/);
  expect(await page.locator('.slot-point[data-series="win"]').count()).toBeGreaterThanOrEqual(5);
  await page.locator('.grid-row[data-ref="monaco"]').click();
  await expect(panel).toBeHidden();
  await expect(page).not.toHaveURL(/circuit=/);
});

test('switching period re-sorts and keeps a listed circuit', async ({ page }) => {
  await page.goto('/grid?circuit=monza');
  await page.locator('#period').selectOption('all');
  await expect(page).toHaveURL(/period=all/);
  await expect(page.locator('.grid-row')).toHaveCount(40);
  await expect(page.locator('#grid-panel')).toContainText('Monza · 76 races');
});

test('drops a circuit missing from the period', async ({ page }) => {
  await page.goto('/grid?period=2000&circuit=vegas');
  await expect(page.locator('.grid-row').first()).toBeAttached();
  await expect(page.locator('#grid-panel')).toBeHidden();
  await expect(page).not.toHaveURL(/circuit=/);
});

test('no horizontal scroll on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/grid?period=all&circuit=monaco');
  await expect(page.locator('#grid-panel')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test('on a phone, picking a circuit scrolls its panel into view', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/grid?period=all');
  await page.locator('.grid-row[data-ref="monaco"]').click();
  await expect(page.locator('#grid-panel .panel-head')).toBeInViewport();
});

test('furthest-back winner names the race', async ({ page }) => {
  await page.goto('/grid?period=all&circuit=monaco');
  await expect(page.locator('.slot-furthest')).toHaveText('Furthest back to win: P14, Olivier Panis, 1996 Monaco Grand Prix');
});

test('panel series colours differ from the above/below colours', async ({ page }) => {
  await page.goto('/grid?circuit=monaco');
  const stroke = (sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).stroke);
  const fill = (sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).backgroundColor);
  const above = await fill('.standout-above .grid-dot');
  const below = await fill('.standout-below .grid-dot');
  for (const s of [await stroke('.slot-line.win:not(.overall)'), await stroke('.slot-line.podium:not(.overall)')]) {
    expect(s).not.toBe(above);
    expect(s).not.toBe(below);
  }
});
