const { test, expect } = require('@playwright/test');

for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test.describe(`Runner touch flow at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });
    test('start is fully visible, touch jumps, collision results and same-road retry work', async ({ page }, info) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('https://api.coingecko.com/**', route => route.fulfill({ json: { prices: Array.from({ length: 96 }, () => [0, 20]) } }));
      await page.goto('/pepecoin-run.html');
      const bounds = await page.evaluate(() => {
        const overlay = document.querySelector('#gameOverlay').getBoundingClientRect();
        const button = document.querySelector('#startButton').getBoundingClientRect();
        return { top: button.top - overlay.top, bottom: overlay.bottom - button.bottom, scrollTop: document.querySelector('#gameOverlay').scrollTop };
      });
      expect(bounds.top).toBeGreaterThanOrEqual(0);
      expect(bounds.bottom).toBeGreaterThanOrEqual(0);
      expect(bounds.scrollTop).toBe(0);
      await page.screenshot({ path: info.outputPath('ready.png') });
      await page.getByRole('button', { name: 'Start Run', exact: true }).tap();
      const road = await page.evaluate(() => currentRoad.seed);
      await page.locator('#jumpButton').tap();
      await expect.poll(() => page.evaluate(() => player.grounded)).toBe(false);
      await expect.poll(() => page.evaluate(() => player.grounded)).toBe(true);
      // Put a spike at the next collision point; the native update handles impact.
      await page.evaluate(() => hazards.push({ x: state.distance + player.x, width: 60, height: 80, hit: false }));
      await expect.poll(() => page.evaluate(() => state.mode)).toBe('gameover');
      await expect(page.locator('#runResults')).toBeVisible();
      await page.screenshot({ path: info.outputPath('results.png') });
      await page.getByRole('button', { name: 'Retry Same Road', exact: true }).tap();
      expect(await page.evaluate(() => currentRoad.seed)).toBe(road);
      expect(await page.evaluate(() => currentRoad.attempt)).toBe(2);
      await expect(page.locator('#jumpButton')).toBeEnabled();
      await page.locator('#gameCanvas').tap();
      await expect.poll(() => page.evaluate(() => player.grounded)).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}
