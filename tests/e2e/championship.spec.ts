import { test, expect } from '@playwright/test';

test('shows the 2021 title fight by default', async ({ page }) => {
  await page.goto('/championship?season=2021');
  await expect(page.locator('.champ-line')).toHaveCount(3);
  await expect(page.locator('#entries .chip[aria-pressed="true"]')).toHaveCount(3);
  await expect(page.locator('.champ-label').first()).toHaveText(/^VER 395.5 · P1$/);
});

test('shows the full 2026 calendar', async ({ page }) => {
  await page.goto('/championship?season=2026');
  await expect(page.locator('.x-axis .tick')).toHaveCount(23);
});

test('switching a chip off and on updates chart and URL', async ({ page }) => {
  await page.goto('/championship?season=2021');
  await page.locator('#entries .chip').first().click();
  await expect(page.locator('.champ-line')).toHaveCount(2);
  await expect(page).toHaveURL(/show=hamilton%2Cbottas|show=hamilton,bottas/);
  await page.locator('#entries .chip').first().click();
  await expect(page.locator('.champ-line')).toHaveCount(3);
});

test('all chips off shows a hint', async ({ page }) => {
  await page.goto('/championship?season=2021&show=max_verstappen');
  await page.locator('#entries .chip[aria-pressed="true"]').click();
  await expect(page.getByText('Pick one or more drivers.')).toBeVisible();
});

test('constructors toggle', async ({ page }) => {
  await page.goto('/championship?season=2021&mode=constructors');
  await expect(page.locator('.champ-label').first()).toHaveText(/^Mercedes 613.5 · P1$/);
});

test('no constructors before 1958', async ({ page }) => {
  await page.goto('/championship?season=1955&mode=constructors');
  await expect(page.locator('#mode-constructors')).toBeDisabled();
  await expect(page).toHaveURL(/mode=drivers/);
});

test('home and menu link to the championship', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Championship' }).first()).toBeVisible();
});

test('slider defaults to the last run round and is left out of the URL', async ({ page }) => {
  await page.goto('/championship?season=2021');
  await expect(page.locator('#round')).toHaveValue('21');
  await expect(page.locator('#round-label')).toHaveText('Round 22 · Abu Dhabi');
  await expect(page).not.toHaveURL(/round=/);
});

test('dragging back hides the marker and puts the round in the URL', async ({ page }) => {
  await page.goto('/championship?season=2021');
  await expect(page.locator('.decided-mark')).toHaveCount(1);
  await page.locator('#round').fill('10');
  await expect(page.locator('.decided-mark')).toHaveCount(0);
  await expect(page).toHaveURL(/round=11/);
  await expect(page.locator('#round-label')).toContainText('Round 11');
});

test('marker shows at the deciding round', async ({ page }) => {
  await page.goto('/championship?season=2023&round=17');
  await expect(page.locator('.decided-label')).toHaveText('VER champion');
  await page.goto('/championship?season=2023&round=16');
  await expect(page.locator('.decided-mark')).toHaveCount(0);
});

test('no marker before 1991', async ({ page }) => {
  await page.goto('/championship?season=1988');
  await expect(page.locator('.champ-line').first()).toBeVisible();
  await expect(page.locator('.decided-mark')).toHaveCount(0);
});

test('round in the URL is restored', async ({ page }) => {
  await page.goto('/championship?season=2021&round=5');
  await expect(page.locator('#round')).toHaveValue('4');
  await expect(page.locator('.champ-label').first()).toContainText(' · P');
});

test('play from the end restarts at round 1', async ({ page }) => {
  await page.goto('/championship?season=2021');
  await page.locator('#play').click();
  await expect(page.locator('#round')).toHaveValue('0', { timeout: 500 });
  await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Pause');
  await expect(page.locator('#round')).toHaveValue('1', { timeout: 1500 });
});

test('changing season stops play and resets the slider', async ({ page }) => {
  await page.goto('/championship?season=2021&round=3');
  await page.locator('#play').click();
  await page.locator('#season').selectOption('2023');
  await expect(page.locator('#play')).toHaveAttribute('aria-label', 'Play');
  await expect(page.locator('#round')).toHaveValue('21');
  await expect(page).not.toHaveURL(/round=/);
});
