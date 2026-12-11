const { test, expect } = require('@playwright/test');
test.use({ hasTouch: true });
const read = page => page.evaluate(() => window.__launchTestState());
async function controls(page) {
  const client = await page.context().newCDPSession(page);
  const points = new Map();
  return async (id, action, down) => {
    let released;
    if (down) {
      const box = await page.locator('#' + action).boundingBox();
      points.set(id, { x: box.x + box.width / 2, y: box.y + box.height / 2, id });
    } else { released=points.get(id); points.delete(id); }
    await client.send('Input.dispatchTouchEvent', { type: down ? 'touchStart' : 'touchEnd', touchPoints: down ? [...points.values()] : [released] });
  };
}

for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`recovery report stays readable above flight controls at ${size.width}px`, async ({ page }, info) => {
    await page.setViewportSize(size); await page.clock.install();
    await page.goto('/pepe-one-more-launch/index.html'); await expect(page.locator('#launch')).toBeEnabled();
    await page.locator('#launch').tap(); await page.clock.runFor(2700);
    const touch=await controls(page);await touch(1,'boost',true);await page.clock.runFor(5000);await touch(1,'boost',false);
    await page.clock.runFor(10000);await expect(page.locator('#result')).toBeVisible();
    await expect(page.locator('.instruments')).toBeHidden();
    const report=await page.locator('#result').boundingBox(),deck=await page.locator('.flight-deck').boundingBox();
    expect(report.y+report.height).toBeLessThanOrEqual(deck.y-3);
    await page.screenshot({path:info.outputPath('readable-recovery-report.png')});
    await page.locator('#reportUpgrade').tap();await expect(page.locator('#hangar')).toBeVisible();
    await page.locator('#closeHangar').tap();await page.locator('#launch').tap();
    await expect(page.locator('.instruments')).toBeVisible();
  });
  test(`independent held controls, real flights, upgrades and recovery at ${size.width}px`, async ({ page }, info) => {
    test.setTimeout(120000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(size); await page.clock.install();
    // A read-only test probe makes module-local input/flight state observable;
    // every state change below still comes from actual controls and RAF physics.
    await page.route('**/pepe-one-more-launch/main.mjs?*', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: await response.text() + '\nwindow.__launchTestState=()=>({phase:director.phase,steer,drift,boostHeld,paused,flight:flight?{...flight}:null,save:{...save}});' });
    });
    await page.goto('/pepe-one-more-launch/index.html');
    await expect(page.locator('#launch')).toBeEnabled(); await page.locator('#launch').tap();
    await page.clock.runFor(2700); expect((await read(page)).phase).toBe('flight');
    const touch = await controls(page);
    await touch(1, 'left', true); await touch(2, 'right', true); await touch(1, 'left', false);
    expect((await read(page)).steer).toBe(1);
    await page.clock.runFor(200); expect((await read(page)).drift).toBeGreaterThan(0);
    await touch(2, 'right', false); expect((await read(page)).steer).toBe(0);
    await page.keyboard.down('KeyA'); await page.keyboard.down('ArrowLeft'); await page.keyboard.up('KeyA');
    expect((await read(page)).steer).toBe(-1); await page.keyboard.up('ArrowLeft');
    await page.keyboard.down('Space'); await touch(3, 'boost', true); await touch(3, 'boost', false);
    expect((await read(page)).boostHeld).toBe(true);
    await page.clock.runFor(500); expect((await read(page)).flight.heat).toBeGreaterThan(0);
    await page.keyboard.up('Space'); await page.clock.runFor(500);
    await touch(4, 'right', true); await page.keyboard.press('Escape');
    const held = await read(page); expect(held.paused).toBe(true); expect(held.steer).toBe(0); expect(held.boostHeld).toBe(false);
    await page.clock.runFor(1000); expect((await read(page)).flight.alt).toBe(held.flight.alt);
    await touch(4, 'right', false); await page.locator('#resume').tap();
    await touch(5, 'boost', true); await page.clock.runFor(5000); await touch(5, 'boost', false);
    expect((await read(page)).phase).toBe('boom');
    expect((await read(page)).save.flights).toBe(1);
    await page.clock.runFor(10000); await expect(page.locator('#result')).toBeVisible();
    await expect(page.locator('#result')).toContainText('SMALL SUN');
    const banked = (await read(page)).save;
    expect(banked.cash).toBeGreaterThanOrEqual(40);
    await page.locator('#reportUpgrade').tap(); await page.locator('[data-part="cooling"]').tap();
    expect((await read(page)).save).toMatchObject({ cash: banked.cash - 40, cooling: 1, flights: 1 });
    await page.locator('#closeHangar').tap(); await page.reload();
    await expect(page.locator('#launch')).toBeEnabled(); await page.locator('#launch').tap(); await page.clock.runFor(2700);
    expect((await read(page)).flight.cooling).toBe(1);
    await page.clock.runFor(18000); expect((await read(page)).flight.fuel).toBe(0);
    expect((await read(page)).phase).toBe('flight');
    await page.screenshot({ path: info.outputPath('fuel-out-coasting.png') });
    await page.clock.runFor(40000); expect((await read(page)).phase).toBe('pad');
    const final = (await read(page)).save;
    expect(final.flights).toBe(2); expect(final.cash).toBeGreaterThan(banked.cash - 40);
    expect(final.cooling).toBe(1);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pepe-one-more-launch-v1')))).toEqual(final);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    expect(errors).toEqual([]);
    await page.screenshot({ path: info.outputPath('second-flight-recovered.png') });
  });
}
