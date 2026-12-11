const { test, expect } = require('@playwright/test');

test('holding Enter on the reactor button cannot bank and relaunch on key repeat', async ({ page }) => {
  await page.clock.install();
  await page.goto('/etc-unstable-launch.html');
  const button = page.locator('#launchButton');
  await button.focus();
  await page.keyboard.down('Enter');
  expect(await page.evaluate(() => state.mode)).toBe('launching');
  await page.clock.runFor(300);
  await page.keyboard.down('Enter');
  expect(await page.evaluate(() => state.mode)).toBe('launching');
  await page.keyboard.up('Enter');
  await button.press('Enter');
  expect(await page.evaluate(() => state.mode)).toBe('locked');
  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  expect(await page.evaluate(() => state.mode)).toBe('locked');
  await page.keyboard.up('Space');
  expect(await page.evaluate(() => state.mode)).toBe('launching');
});
