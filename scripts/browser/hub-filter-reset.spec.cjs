const { test, expect } = require('@playwright/test');

for (const width of [320, 1440]) {
  test(`clear active filters with matching games at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
    await page.addInitScript(() => localStorage.setItem('emerald-library-v1', JSON.stringify({
      favorites: ['pepeChess'], recent: [{ id: 'pepeChess', at: 100 }],
    })));
    await page.goto('/?q=chess&favorites=1&touch=1&genre=strategy&sort=recent&campaign=night#games');
    await expect(page.locator('.game-card:visible')).toHaveCount(1);
    await expect(page.locator('#emptyLibrary')).toBeHidden();
    const clear = page.getByRole('button', { name: 'Clear filters', exact: true });
    await clear.focus();
    await page.keyboard.press('Enter');
    await expect(clear).toBeHidden();
    await expect(page.locator('.game-card:visible')).toHaveCount(21);
    await expect(page.locator('#gameSearch')).toBeFocused();
    await expect(page.locator('#gameSort')).toHaveValue('featured');
    await expect(page.locator('#favoriteCount')).toHaveText('1');
    const url = new URL(page.url());
    expect([...url.searchParams]).toEqual([['campaign', 'night']]);
    expect(url.hash).toBe('#games');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('emerald-library-v1')).favorites)).toEqual(['pepeChess']);
    await page.getByRole('button', { name: 'Quick play', exact: true }).click();
    await expect(clear).toBeVisible();
    await clear.click();
    await expect(page.locator('.game-card:visible')).toHaveCount(21);
  });
}
