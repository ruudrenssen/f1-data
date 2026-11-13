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
