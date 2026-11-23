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

test('the hero shows one race and alternates between reloads', async ({ page }) => {
  const seen = new Set<string>();
  for (let i = 0; i < 12; i++) {
    await page.goto('/');
    const visible = page.locator('[data-hero]:visible');
    await expect(visible).toHaveCount(1);
    seen.add((await visible.getAttribute('data-hero'))!);
  }
  expect(seen.size).toBeGreaterThanOrEqual(2);
});

test('without JavaScript the first hero race and every chapter show', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('[data-hero]:visible')).toHaveCount(1);
  await expect(page.locator('[data-hero]').first()).toBeVisible();
  await expect(page.locator('section[data-chapter]')).toHaveCount(9);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2021 Abu Dhabi Grand Prix: One last lap.');
  await expect(page.locator('[data-hero]').first().locator('.kicker')).toHaveText('Seventy-seven seasons · told through lap times, pit stops, points and grids');
  await expect(page.locator('[data-hero]').first().locator('.copy')).toHaveText('The race where a title flipped on the final lap.');
  await ctx.close();
});

test('the hero highlights two cars in two different grays', async ({ page }) => {
  await page.goto('/');
  const strokes = await page.locator('[data-hero]:visible path[stroke-width="4"]').evaluateAll((els) => els.map((e) => e.getAttribute('stroke')));
  expect(strokes.sort()).toEqual(['#8a8a96', '#f1f1f4']);
});

test('circuit links are red only inside the anchor family', async ({ page }) => {
  await page.goto('/');
  const reds = await page.locator('#circuits path[stroke="#e10600"]').count();
  const grays = await page.locator('#circuits path[data-family="opposite"]').evaluateAll((els) => els.map((e) => e.getAttribute('stroke')));
  expect(reds).toBeGreaterThan(0);
  expect(grays.length).toBeGreaterThan(0);
  for (const s of grays) expect(s).toBe('#9a9aa6');
});
