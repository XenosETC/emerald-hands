const { test, expect } = require('@playwright/test');

for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`Checkers hint opens directly on the tactical advice at ${size.width}px`, async ({ page }, info) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(size);
    await page.addInitScript(() => localStorage.setItem('pepe-checkers:settings', JSON.stringify({ mode: 'bot', difficulty: 'casual' })));
    await page.goto('/pepe-checkers/index.html');
    await page.locator('#board').getByRole('button', { name: /^a3 .*can move/i }).click();
    await page.locator('#board').getByRole('button', { name: /^b4.*destination/i }).click();
    await expect(page.locator('#turn-title')).toHaveText('Emerald to move');
    const saved = await page.evaluate(() => localStorage.getItem('pepe-checkers:match'));
    await page.locator('#hint').click();
    await expect(page.locator('#match-options-dialog')).toBeVisible();
    await expect(page.locator('#hint-title')).toBeInViewport();
    await expect(page.locator('#hint-path')).toBeInViewport();
    await expect(page.locator('#hint-title')).toBeFocused();
    await page.screenshot({ path: info.outputPath('tactical-advice.png') });
    await page.locator('#close-match-options').click();
    await expect(page.locator('#hint')).toBeFocused();
    await expect(page.locator('#board .suggested-target')).not.toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('pepe-checkers:match'))).toBe(saved);
    await page.locator('#hint').click();
    await expect(page.locator('#hint-panel')).toBeHidden();
    await expect(page.locator('#match-options-dialog')).toBeHidden();
    expect(errors).toEqual([]);
  });
}
