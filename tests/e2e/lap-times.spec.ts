import { test, expect } from '@playwright/test';

const ABU_DHABI_2021 = 1073;
const USA_1990 = 321;

test('draws lines, pit stops and safety car bands for 2021 Abu Dhabi', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&drivers=VER,HAM`);
  await expect(page.locator('path.driver-line')).toHaveCount(2);
  expect(await page.locator('.pit-marker').count()).toBeGreaterThanOrEqual(1);
  expect(await page.locator('rect.neutralised').count()).toBeGreaterThanOrEqual(1);
  const ticks = await page.locator('.y-axis .tick text').allTextContents();
  expect(ticks.length).toBeGreaterThan(2);
  for (const t of ticks) expect(t).toMatch(/^\d:\d{2}\.\d{3}$/);
});

test('shows the retirement reason', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&drivers=RUS`);
  const marker = page.locator('.retire-marker');
  await expect(marker).toHaveCount(1);
  await expect(page.locator('.retire-label')).toHaveText(/Gearbox/);
});

test('renders a pre-1994 race without pit data', async ({ page }) => {
  await page.goto(`/lap-times?season=1990&race=${USA_1990}`);
  await expect(page.locator('path.driver-line')).toHaveCount(2);
  await expect(page.locator('.pit-marker')).toHaveCount(0);
});

test('keeps the selection in the URL', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&drivers=VER`);
  await page.getByRole('button', { name: 'HAM' }).click();
  await expect(page).toHaveURL(/drivers=VER%2CHAM|drivers=VER,HAM/);
  await expect(page.locator('path.driver-line')).toHaveCount(2);
});
