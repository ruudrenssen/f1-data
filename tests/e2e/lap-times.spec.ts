import { test, expect } from '@playwright/test';

const ABU_DHABI_2021 = 1073;
const USA_1990 = 321;

test('draws lines, pit stops and safety car bands for 2021 Abu Dhabi', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&drivers=VER,HAM&gap=off`);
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
  await page.goto(`/lap-times?season=1990&race=${USA_1990}&gap=off`);
  await expect(page.locator('path.driver-line')).toHaveCount(2);
  await expect(page.locator('.pit-marker')).toHaveCount(0);
});

test('keeps the selection in the URL', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&drivers=VER`);
  await page.getByRole('button', { name: 'HAM' }).click();
  await expect(page).toHaveURL(/drivers=VER%2CHAM|drivers=VER,HAM/);
  await expect(page.locator('path.driver-line')).toHaveCount(2);
});

test('switching race never swaps in a different driver with the same code', async ({ page }) => {
  // 1984: "FAB" is Teo Fabi in France (440) but Corrado Fabi in Monaco (441).
  await page.goto('/lap-times?season=1984&race=440&drivers=FAB&gap=off');
  await expect(page.locator('.chip[aria-pressed="true"]')).toHaveAttribute('title', /Teo Fabi/);
  await page.locator('#race').selectOption('441');
  await expect(page.locator('path.driver-line').first()).toBeVisible();
  for (const title of await page.locator('.chip[aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('title')))) {
    expect(title).not.toMatch(/Corrado Fabi/);
  }
});

const GAP_TICK = /^(0s|[+−]\d+s|[+−]\d+:\d{2})$/;
const AUSTRIA_2021 = 1060;
const BRITAIN_2021 = 1061;

test('gap view is the default, referenced to the winner', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}`);
  await expect(page.getByRole('button', { name: 'Gap to' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ref')).toHaveValue('830');
  await expect(page.locator('path.driver-line')).toHaveCount(5);
  await expect(page.locator('path.ref-line')).toHaveCount(1);
  await expect(page.locator('.axis-title').filter({ hasText: 'Gap to' })).toHaveText('Gap to VER');
  const ticks = await page.locator('.y-axis .tick text').allTextContents();
  expect(ticks.length).toBeGreaterThan(2);
  for (const t of ticks) expect(t).toMatch(GAP_TICK);
});

test('reference chip is locked', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}`);
  const ver = page.getByRole('button', { name: 'VER' });
  await expect(ver).toHaveAttribute('aria-disabled', 'true');
  await ver.click({ force: true }); // Playwright treats aria-disabled as not clickable
  await expect(ver).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('path.driver-line')).toHaveCount(5);
});

test('choosing a reference adds it and updates the URL', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&drivers=VER`);
  await expect(page.locator('path.driver-line')).toHaveCount(1);
  await page.locator('#ref').selectOption('1');
  await expect(page).toHaveURL(/gap=HAM/);
  await expect(page.locator('path.driver-line')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'HAM' })).toHaveAttribute('aria-disabled', 'true');
  await page.getByRole('button', { name: 'VER' }).click();
  await expect(page.locator('path.driver-line')).toHaveCount(1);
});

test('the mode switch shows lap times', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&drivers=VER,HAM`);
  await page.getByRole('button', { name: 'Lap times' }).click();
  await expect(page).toHaveURL(/mode=laps/);
  await expect(page.locator('#ref')).toBeHidden();
  await page.getByRole('button', { name: 'Gap to' }).click();
  await expect(page.locator('#ref')).toBeVisible();
  await page.getByRole('button', { name: 'Lap times' }).click();
  await expect(page.locator('.y-axis .tick text').first()).toHaveText(/^\d:\d{2}\.\d{3}$/);
  for (const t of await page.locator('.y-axis .tick text').allTextContents()) expect(t).toMatch(/^\d:\d{2}\.\d{3}$/);
});

const HUNGARY_2021 = 1062;

test('positions mode draws the whole field from the grid', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&mode=positions`);
  await expect(page.getByRole('button', { name: 'Positions' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('path.driver-line')).toHaveCount(5);
  await expect(page.locator('path.field-line')).toHaveCount(14); // 19 starters: MAZ withdrew
  const ticks = await page.locator('.y-axis .tick text').allTextContents();
  expect(ticks[0]).toBe('P1');
  expect(ticks.at(-1)).toBe('P19');
  await expect(page.locator('#ref')).toBeHidden();
  await expect(page).toHaveURL(/mode=positions/);
});

test('positions mode: pit lane start at the back, lap-1 retirement on the grid', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${HUNGARY_2021}&mode=positions&drivers=GIO,BOT`);
  await expect(page.locator('.start-label', { hasText: 'GIO' })).toHaveAttribute('data-position', '20');
  await expect(page.locator('.start-label', { hasText: 'BOT' })).toHaveAttribute('data-position', '2');
  await expect(page.locator('.retire-marker')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'BOT' })).toBeEnabled();
});

test('clicking a grey line highlights that driver', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&mode=positions&drivers=VER`);
  await expect(page.locator('path.field-line')).toHaveCount(18);
  await page.locator('path.field-hit').first().dispatchEvent('click');
  await expect(page.locator('path.driver-line')).toHaveCount(2);
  await expect(page).toHaveURL(/drivers=VER%2C[A-Z]{3}|drivers=VER,[A-Z]{3}/);
});

test('old links keep their mode', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&gap=off`);
  await expect(page.getByRole('button', { name: 'Lap times' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&gap=HAM`);
  await expect(page.getByRole('button', { name: 'Gap to' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ref')).toHaveValue('1');
});

test('the reference chip is not locked outside gap mode', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&mode=positions&gap=VER&drivers=VER,HAM`);
  const ver = page.getByRole('button', { name: 'VER' });
  await expect(ver).not.toHaveAttribute('aria-disabled', 'true');
  await ver.click();
  await expect(ver).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('path.driver-line')).toHaveCount(1);
});

test('switching race falls back to the winner if the reference has no laps', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${AUSTRIA_2021}`);
  await expect(page).toHaveURL(/gap=VER/);
  await page.locator('#race').selectOption(String(BRITAIN_2021));
  await expect(page).toHaveURL(/gap=HAM/);
  await expect(page.getByRole('button', { name: 'HAM' })).toHaveAttribute('aria-disabled', 'true');
});

test('switching race keeps a reference who raced', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&gap=HAM`);
  await expect(page).toHaveURL(/gap=HAM/);
  await page.locator('#race').selectOption(String(AUSTRIA_2021));
  await expect(page.locator('#ref')).toHaveValue('1');
  await expect(page).toHaveURL(/gap=HAM/);
});

test('no retirement marker after the reference driver retired', async ({ page }) => {
  // RUS retired on lap 26, PER on lap 55: PER's line stops at 26 and must not claim he retired there.
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&drivers=PER&gap=RUS`);
  await expect(page.locator('path.driver-line')).toHaveCount(2);
  await expect(page.locator('.retire-label', { hasText: 'Engine' })).toHaveCount(0);
});

test('positions mode keeps the grey field when no driver is picked', async ({ page }) => {
  await page.goto(`/lap-times?season=2021&race=${ABU_DHABI_2021}&mode=positions&drivers=VER`);
  await page.getByRole('button', { name: 'VER' }).click();
  await expect(page.locator('path.driver-line')).toHaveCount(0);
  await expect(page.locator('path.field-line')).toHaveCount(19);
});

test('positions mode without grid data starts at lap 1 and says so', async ({ page }) => {
  await page.goto('/lap-times?season=2025&race=1167&mode=positions');
  await expect(page.locator('.no-grid')).toBeVisible();
  await expect(page.locator('.x-axis .tick text').first()).not.toHaveText('Grid');
});
