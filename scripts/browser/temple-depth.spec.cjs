const { test, expect } = require('@playwright/test');

async function swipe(page, cdp, action) {
  const box = await page.locator('#game').boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height * .62;
  const dx = action === 'left' ? -65 : action === 'right' ? 65 : 0;
  const dy = action === 'jump' ? -65 : action === 'slide' ? 65 : 0;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('Temple Run native touch gameplay', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('unavailable sound stays optional through jump, slide, corner, chapter, defeat and saved retry', async ({ page }, info) => {
    test.setTimeout(90000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.clock.install();
    await page.addInitScript(() => {
      const unavailable = class { constructor() { throw Error('audio device unavailable'); } };
      window.AudioContext = window.webkitAudioContext = unavailable;
    });
    // Exercise the shipped fallback renderer with the actual controller/swipes.
    await page.route('**/pepe-temple-run/character.js*', route => route.abort());
    await page.goto('/pepe-temple-run/index.html');
    await expect(page.locator('#start')).toBeEnabled();
    await page.locator('#sound').tap();
    await expect(page.locator('#sound')).toHaveText('Sound off');
    await page.locator('#start').tap();
    const cdp = await page.context().newCDPSession(page);
    const read = () => page.evaluate(() => templeRunDiagnostics());
    const seen = new Set();
    for (let tick = 0; tick < 400; tick++) {
      const state = await read();
      expect(state.state).toBe('running');
      if (state.distance >= 600) break;
      if (state.turn.window && !state.turn.accepted) {
        await swipe(page, cdp, state.turn.direction); seen.add('corner');
      } else {
        const hazards = state.objects.filter(object => !object.hit && ['gap', 'gate', 'idol', 'boulder', 'spire'].includes(object.type));
        const next = hazards.filter(object => object.z > 7).sort((a, b) => a.z - b.z)[0];
        if (next && next.z < 24) {
          if (next.pattern === 0 && !state.action) { await swipe(page, cdp, 'jump'); seen.add('jump'); }
          else if (next.pattern === 1 && !state.action) { await swipe(page, cdp, 'slide'); seen.add('slide'); }
          else if (next.pattern > 1) {
            const group = hazards.filter(object => Math.abs(object.z - next.z) < .01);
            const safe = [0, 1, 2].find(lane => !group.some(object => object.lane === lane));
            if (safe !== state.lane) await swipe(page, cdp, safe < state.lane ? 'left' : 'right');
          }
        }
      }
      await page.clock.runFor(100);
    }
    const chapter = await read();
    expect(chapter.distance).toBeGreaterThanOrEqual(600);
    expect(chapter.turn.completed).toBeGreaterThanOrEqual(1);
    expect(chapter.chapter.label).toContain('SUNKEN SANCTUM');
    expect(chapter.jade).toBeGreaterThan(10);
    expect([...seen].sort()).toEqual(['corner', 'jump', 'slide']);
    await page.screenshot({ path: info.outputPath('silent-native-sanctum.png') });
    // Stop supplying inputs: actual hazards or a missed corner end the run.
    await page.clock.runFor(12000);
    expect((await read()).state).toBe('dead');
    const best = (await read()).best;
    expect(best).toBeGreaterThanOrEqual(600);
    await page.screenshot({ path: info.outputPath('native-defeat.png') });
    await page.locator('#start').tap();
    await page.clock.runFor(100);
    const retry = await read();
    expect(retry.state).toBe('running'); expect(retry.jade).toBe(0);
    expect(retry.turn.completed).toBe(0); expect(retry.distance).toBeLessThan(10);
    expect(retry.best).toBe(best);
    await page.reload();
    await expect(page.locator('#start')).toBeEnabled();
    expect((await read()).best).toBe(best);
    expect(errors).toEqual([]);
  });
});

test.describe('Temple Run standard renderer touch controls', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  test('default graphics load and actual swipes move, jump and slide without overflow', async ({ page }, info) => {
    test.setTimeout(90000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto('/pepe-temple-run/index.html');
    await expect(page.locator('#start')).toBeEnabled({ timeout: 60000 });
    expect(await page.evaluate(() => !!templeRunDiagnostics().track?.loaded)).toBe(true);
    await expect(page.locator('#graphics')).toBeEnabled();
    await page.locator('#start').tap();
    const cdp = await page.context().newCDPSession(page);
    await swipe(page, cdp, 'right');
    expect(await page.evaluate(() => templeRunDiagnostics().lane)).toBe(2);
    await swipe(page, cdp, 'left');
    await swipe(page, cdp, 'jump');
    expect(await page.evaluate(() => templeRunDiagnostics().action)).toBe('jump');
    await expect.poll(() => page.evaluate(() => templeRunDiagnostics().action)).toBe('');
    await swipe(page, cdp, 'slide');
    expect(await page.evaluate(() => templeRunDiagnostics().action)).toBe('slide');
    const pauseBox = await page.locator('#pause').boundingBox();
    expect(pauseBox.width).toBeGreaterThanOrEqual(44);
    expect(pauseBox.height).toBeGreaterThanOrEqual(44);
    await page.locator('#pause').tap();
    await expect.poll(() => page.evaluate(() => templeRunDiagnostics().state)).toBe('paused');
    await page.screenshot({ path: info.outputPath('default-renderer-mobile.png') });
    await page.locator('#pause').press('Enter');
    await expect.poll(() => page.evaluate(() => templeRunDiagnostics().state)).toBe('running');
    await page.locator('#pause').press('Space');
    await expect.poll(() => page.evaluate(() => templeRunDiagnostics().state)).toBe('paused');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    await info.attach('renderer.json', { body: JSON.stringify(await page.evaluate(() => ({ graphics: document.querySelector('#graphics').value, graphicsDisabled: document.querySelector('#graphics').disabled, trackLoaded: !!templeRunDiagnostics().track?.loaded }))), contentType: 'application/json' });
    expect(errors).toEqual([]);
  });
});
