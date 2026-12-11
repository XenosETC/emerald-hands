const { test, expect } = require('@playwright/test');
test.use({ hasTouch: true });

for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
  test(`selling restores pad focus and permits rebuilding at ${size.width}px`, async ({ page }, info) => {
    await page.setViewportSize(size);
    await page.goto('/pepe-tower-defense.html');
    await page.locator('#startButton').click();
    const pad = page.locator('[data-pad="0"]');
    await pad.tap();
    await expect(page.locator('#shardLabel')).toHaveText('105');
    await pad.tap();
    const sell = page.locator('#sellTowerButton');
    await sell.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#shardLabel')).toHaveText('157');
    await expect(pad).toHaveAccessibleName(/Build - 75/);
    await expect(pad).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#shardLabel')).toHaveText('82');
    await expect(pad).toHaveAccessibleName(/Pepe Blaster/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('rebuilt-pad.png') });
  });
}
