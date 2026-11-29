import { expect, test } from '@playwright/test';

test('demo board renders headers and flap units', async ({ page }) => {
  await page.goto('/board.html?t=demo');

  const board = page.locator('#board');
  await expect(board.locator('.row-group').first()).toBeVisible();
  await expect(board.locator('.flap-unit').first()).toBeVisible();
  // demo.json defines 7 columns and hides `stop` via ui.hiddenColumns.
  await expect(board.locator('.header-item')).toHaveCount(6);
  await expect(board.locator('.header-item').first()).toContainText('のりば');

  const destWidth = await board.evaluate(el => getComputedStyle(el).getPropertyValue('--col-dest-width'));
  expect(destWidth.trim()).not.toBe('');
});

test('a first-load failure shows the fallback error overlay', async ({ page }) => {
  await page.goto('/board.html?t=__nonexistent__');

  await expect(page.locator('#system-status .status-error')).toBeVisible();
  await expect(page.locator('#system-status .status-main')).toContainText('ただいま調整中 / System Adjustment');
});

test('a failed refresh uses the configured error message', async ({ page }) => {
  await page.goto('/board.html?t=demo');
  await expect(page.locator('#board .flap-unit').first()).toBeVisible();

  // The configured message is known only after a successful first load.
  await page.route('**/timetable/demo.json', route => route.fulfill({ status: 500, body: 'boom' }));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

  await expect(page.locator('#system-status .status-main')).toContainText('ただいま、時刻表を取得できません');
  await expect(page.locator('#system-status .status-description')).toContainText('Timetable data is not available');
});

test('host example supports refresh, destroy, and remount', async ({ page }) => {
  await page.goto('/examples/host-integration.html');

  const board = page.locator('#board');
  await expect(board.locator('.flap-unit').first()).toBeVisible();

  await page.getByRole('button', { name: 'Refresh Board' }).click();
  await expect(page.locator('#status')).toContainText('updateBoard()');

  await page.getByRole('button', { name: 'Destroy Board' }).click();
  await expect(board.locator('.flap-unit')).toHaveCount(0);
  await expect(page.locator('#status')).toContainText('destroyBoard()');

  await page.getByRole('button', { name: 'Remount Board' }).click();
  await expect(board.locator('.flap-unit').first()).toBeVisible();
  await expect(page.locator('#status')).toContainText('mountBoard()');
});
