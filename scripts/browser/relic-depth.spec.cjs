const { test, expect } = require('@playwright/test');

for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test.describe(`Relic Rumble combat at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });
    test('touch movement, punch combat, charge, jump and pause work in the native tournament', async ({ page }, info) => {
      test.setTimeout(60000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.clock.install({ time: new Date('2026-12-10T12:00:00Z') });
      await page.addInitScript(() => { Math.random = () => .5; });
      await page.goto('/pepe-relic-rumble.html');
      await page.locator('[data-mode="tournament"]').tap();
      await page.locator('#launchButton').tap();
      await page.clock.runFor(50);
      const read = () => page.evaluate(() => window.__relicRumbleDebug.getState());
      expect((await read()).gameState).toBe('playing');
      const buttons = page.locator('#rumbleTouchControls button');
      await expect(buttons).toHaveCount(7);
      for (const button of await buttons.all()) {
        const box = await button.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }
      const cdp = await page.context().newCDPSession(page);
      const point = async code => {
        const box = await page.locator(`[data-rumble-key="${code}"]`).boundingBox();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      };
      const right = await point('KeyD'), punch = await point('KeyF');
      const before = (await read()).fighters[0].x;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...right, id: 1 }] });
      await page.clock.runFor(400);
      expect((await read()).fighters[0].x).toBeGreaterThan(before + 80);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...right, id: 1 }, { ...punch, id: 2 }] });
      await page.clock.runFor(200);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      expect(Number(await page.locator('#p2Health').textContent())).toBeLessThan(100);
      await page.screenshot({ path: info.outputPath('touch-combat.png') });
      await page.evaluate(() => window.EmeraldArcade.setPaused(true));
      const paused = await read();
      const pausedTimer = await page.locator('#timerLabel').textContent();
      await page.clock.runFor(500);
      expect((await read()).fighters.map(f => [f.x, f.y])).toEqual(paused.fighters.map(f => [f.x, f.y]));
      await expect(page.locator('#timerLabel')).toHaveText(pausedTimer);
      await page.evaluate(() => window.EmeraldArcade.setPaused(false));
      await page.clock.runFor(50);
      // Charge while outside an action, then jump with the real touch button.
      await page.clock.runFor(400);
      const charge = await point('KeyS');
      const energy = await page.locator('#p1Energy').evaluate(element => element.value);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...charge, id: 3 }] });
      await page.clock.runFor(250);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      expect(await page.locator('#p1Energy').evaluate(element => element.value)).toBeGreaterThan(energy);
      await page.locator('[data-rumble-key="KeyW"]').tap();
      await page.clock.runFor(100);
      expect((await read()).fighters[0].y).toBeLessThan(566);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}
