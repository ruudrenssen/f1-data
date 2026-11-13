import { test, expect } from '@playwright/test';

test('shows the network by default', async ({ page }) => {
  await page.goto('/circuits');
  await expect(page.locator('#view-network')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.circuit-node').first()).toBeVisible();
  expect(await page.locator('.circuit-node').count()).toBeGreaterThanOrEqual(20);
  expect(await page.locator('.circuit-link').count()).toBeGreaterThan(0);
});

test('selecting Monza lists Baku as alike and keeps it in the URL', async ({ page }) => {
  await page.goto('/circuits');
  await page.locator('.circuit-node[data-ref="monza"]').click();
  await expect(page).toHaveURL(/circuit=monza/);
  await expect(page.locator('#partners')).toContainText('Baku');
});

test('lays out the same way on reload', async ({ page }) => {
  await page.goto('/circuits');
  const node = page.locator('.circuit-node[data-ref="monza"]');
  const pos = () => node.evaluate((n) => `${n.getAttribute('cx')},${n.getAttribute('cy')}`);
  const first = await pos();
  await page.reload();
  await expect(node).toBeVisible();
  expect(await pos()).toBe(first);
});

test('switches to the grid and back', async ({ page }) => {
  await page.goto('/circuits');
  await page.locator('#view-grid').click();
  await expect(page).toHaveURL(/view=grid/);
  await expect(page.locator('.grid-cell').first()).toBeVisible();
  expect(await page.locator('.grid-cell').count()).toBeGreaterThan(100);
  await page.locator('#view-network').click();
  await expect(page.locator('.circuit-node').first()).toBeVisible();
});

test('selecting a grid label highlights it and fills the panel', async ({ page }) => {
  await page.goto('/circuits?view=grid');
  await page.locator('.grid-label[data-ref="monza"]').first().click();
  await expect(page).toHaveURL(/circuit=monza/);
  await expect(page.locator('#partners')).toContainText('Baku');
  expect(await page.locator('.grid-cell.selected').count()).toBeGreaterThan(0);
});

test('keeps the circuit when switching period if it exists there', async ({ page }) => {
  await page.goto('/circuits?view=grid&circuit=monza');
  await page.locator('#period').selectOption('2022');
  await expect(page).toHaveURL(/circuit=monza/);
  await page.goto('/circuits?circuit=vegas');
  await page.locator('#period').selectOption('2014-2021');
  await expect(page).toHaveURL(/period=2014-2021/);
  await expect(page).not.toHaveURL(/circuit=/);
});

test('the grid scrolls inside its box on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/circuits?view=grid');
  await expect(page.locator('.grid-cell').first()).toBeAttached();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('a selected circuit without drawn links dims the rest of the network', async ({ page }) => {
  await page.goto('/circuits?circuit=monza');
  await expect(page.locator('.circuit.selected')).toHaveCount(1);
  await expect(page.locator('.circuit:has(.circuit-node[data-ref="baku"])')).toHaveClass(/dimmed/);
});

test('a height-only resize keeps the grid scroll position on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/circuits?view=grid');
  await expect(page.locator('.grid-cell').first()).toBeAttached();
  await page.locator('#chart').evaluate((el) => { el.scrollLeft = 200; });
  await page.setViewportSize({ width: 390, height: 700 });
  await page.waitForTimeout(400);
  expect(await page.locator('#chart').evaluate((el) => el.scrollLeft)).toBe(200);
});
