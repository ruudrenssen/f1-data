import { test, expect } from '@playwright/test';

const CHAPTERS = ['laps', 'progress', 'stops', 'circuits', 'champ', 'quali', 'grid', 'forecast', 'goats'];
const NAV = ['Lap times', 'Team progression', 'Pit stops', 'Circuit similarity', 'Championship', 'Qualifying', 'Grid slot', 'Race forecast', 'GOATS'];

test('home has nine chapters in order', async ({ page }) => {
  await page.goto('/');
  const ids = await page.locator('section[data-chapter]').evaluateAll((els) => els.map((e) => e.getAttribute('data-chapter')));
  expect(ids).toEqual(CHAPTERS);
});

test('the site nav still lists every page', async ({ page }) => {
  await page.goto('/');
  const nav = page.locator('header.site nav');
  for (const name of NAV) await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
});

test('every call to action opens a page', async ({ page, request }) => {
  await page.goto('/');
  const hrefs = await page.locator('.home a.cta').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('href')!))]);
  expect(hrefs.length).toBeGreaterThanOrEqual(CHAPTERS.length);
  for (const href of hrefs) expect((await request.get(href)).status(), href).toBe(200);
});

test('with reduced motion every heading is fully visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const opacities = await page.locator('section[data-chapter] h2').evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));
  expect(opacities).toHaveLength(CHAPTERS.length);
  for (const o of opacities) expect(o).toBe('1');
});

test('no sideways scroll on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
