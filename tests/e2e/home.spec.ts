import { test, expect } from '@playwright/test';

test('home links to both charts', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Lap times' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Team progression' }).first()).toBeVisible();
});

test('home links to circuit similarity', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Circuit similarity' }).first()).toBeVisible();
});

test('home links to qualifying', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Qualifying' }).first()).toBeVisible();
});
