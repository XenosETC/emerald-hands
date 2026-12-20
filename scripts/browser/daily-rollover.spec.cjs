const { test, expect } = require('@playwright/test');

test('daily hub refreshes at UTC midnight without reloading', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-10T23:59:45Z') });
  await page.addInitScript(() => localStorage.setItem('shard-rush-daily-v1', JSON.stringify({
    version: 1, records: [{ day: '2026-12-10', score: 12000, attempts: 2 }],
  })));
  await page.goto('/');
  await expect(page.locator('#dailyRushDate')).toContainText('2026-12-10');
  await expect(page.locator('#dailyRushStatus')).toContainText('Best 12,000');
  await page.clock.fastForward(16000);
  await expect(page.locator('#dailyRushDate')).toContainText('2026-12-11');
  await expect(page.locator('#dailyRushStatus')).toHaveText('Bronze 3,000 · Silver 9,000 · Gold 18,000');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('shard-rush-daily-v1')).records[0].score)).toBe(12000);
});

test('returning to a visible hub refreshes a suspended daily card', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-10T23:59:45Z') });
  await page.goto('/');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.fastForward(16000);
  await expect(page.locator('#dailyRushDate')).toContainText('2026-12-10');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('#dailyRushDate')).toContainText('2026-12-11');
});
