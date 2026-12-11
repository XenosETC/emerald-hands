const { test, expect } = require('@playwright/test');

for (const width of [390, 1440]) {
  test(`unavailable Shard Rush art keeps real collision objects visible at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install();
    await page.route('**/assets/shard-rush/*.png', route => route.abort());
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/shard-rush.html');
    await page.locator('#overlayStartButton').click();
    await page.evaluate(() => {
      drops.length = 0;
      state.spawnTimer = 999;
      drops.push({ type: 'shard', x: 350, y: 250, size: 62, speed: 0, spin: 0 });
      drops.push({ type: 'fud', x: 900, y: 250, size: 70, speed: 0, spin: 0 });
      draw();
    });
    const colors = await page.evaluate(() => [
      [350, 235], [900, 270], [state.collectorX - 40, 640],
    ].map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data)));
    expect(colors).toEqual([[18, 70, 45, 255], [77, 21, 29, 255], [21, 62, 48, 255]]);
    await page.screenshot({ path: info.outputPath('fallback-playfield.png') });
    // Move the actual reward into contact with the native collector, then a hazard.
    await page.evaluate(() => { drops[0].x = state.collectorX; drops[0].y = 632; });
    await page.clock.runFor(50);
    expect(await page.evaluate(() => state.score)).toBe(120);
    await page.evaluate(() => { drops[0].x = state.collectorX; drops[0].y = 632; });
    await page.clock.runFor(50);
    expect(await page.evaluate(() => state.hazardsHit)).toBe(1);
    expect(await page.evaluate(() => state.score)).toBe(0);
    expect(errors).toEqual([]);
  });
}
