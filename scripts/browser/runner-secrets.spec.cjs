const { test, expect } = require('@playwright/test');

test.use({ hasTouch: true, reducedMotion: 'reduce' });

test('a perfect Stormwire run grants a cosmetic trail and a separate atlas clear', async ({page}, info) => {
  await page.emulateMedia({ reducedMotion:'no-preference' });
  await page.clock.install({time:new Date('2026-12-10T12:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-10T12:01:00Z'));
  await page.route('https://api.coingecko.com/**', r => r.fulfill({json:{prices:Array.from({length:96}, (_, i) => [i,20])}}));
  await page.goto('/pepecoin-run.html');
  await expect.poll(() => page.evaluate(() => terrainIsLive)).toBe(true);
  await page.locator('#openAtlas').click();
  await page.locator('[data-secret="stormwire"]').click();
  const result = await page.evaluate(() => {
    for (let i=0; i<1800 && state.mode === 'running' && !state.secret.results.length; i++) {
      const active = state.secret.active;
      if (active) {
        const point = active.points.find(p => p.status === 'pending');
        if (point && point.x - active.distance < 142 && active.y === 478) jump();
      } else {
        const x = state.distance + player.x;
        const spike = hazards.find(h => !h.hit && h.x > x && h.x-x<900);
        if (player.grounded && spike && takeoffMarker(spike) !== null && x>=takeoffMarker(spike)) jump();
        if (state.secretGate?.ready && state.secretGate.takeoffX <= player.x+3) jump();
      }
      update(1/60);
    }
    for (let i=0; i<40; i++) update(1/60);
    draw();
    return {collected:state.secret.results[0]?.collected, trail:state.vault.trail.length, timer:state.vault.timer};
  });
  expect(result.collected).toBe(5);
  expect(result.trail).toBeGreaterThan(2);
  expect(result.timer).toBe(0);
  await page.screenshot({path:info.outputPath('stormwire-return.png')});
  await page.locator('#stopPractice').click();
  await page.locator('#openAtlas').click();
  await expect(page.locator('[data-secret="stormwire"]')).toContainText('✓ Cleared · 5/5');
  await expect(page.locator('.secret-trails h3')).toContainText('1/3');
  await expect(page.locator('#atlasCount')).toHaveText('0 / 24 cleared');
});

for (const [id, name, action, width, height] of [
  ['stormwire', 'Stormwire', 'Jump', 320, 568],
  ['moonwell', 'Moonwell', 'Flip', 390, 844],
  ['emberfall', 'Emberfall', 'Flap', 844, 390],
]) {
  test(name + ' opens from its gold arrows, responds to touch and rejoins the same practice road', async ({page}, info) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({width, height});
    await page.clock.install({time:new Date('2026-12-10T12:00:00Z')});
    await page.clock.pauseAt(new Date('2026-12-10T12:01:00Z'));
    await page.addInitScript(() => { Math.random = () => .5; });
    await page.route('https://api.coingecko.com/**', r => r.fulfill({json:{prices:Array.from({length:96}, (_, i) => [i,20])}}));
    await page.goto('/pepecoin-run.html');
    await expect.poll(() => page.evaluate(() => terrainIsLive)).toBe(true);
    await page.locator('#openAtlas').tap();
    const card = page.locator('[data-secret="' + id + '"]');
    await expect(card).toContainText('Undiscovered');
    await card.tap();
    // Advance the real simulation between presses. Use the actual button at the ring.
    const approach = await page.evaluate(() => {
      for (let frame = 0; frame < 1400 && state.mode === 'running'; frame++) {
        if (state.secretGate?.ready && state.secretGate.takeoffX <= player.x + 3) {
          draw();
          return state.secretGate.route.id;
        }
        const spike = hazards.find(h => !h.hit && h.x >= state.distance + player.x);
        if (player.grounded && spike && spike.x - state.distance - player.x < state.speed * .365) jump();
        update(1/60);
      }
    });
    expect(approach).toBe(id);
    await page.locator('#jumpButton').tap();
    await page.evaluate(() => {
      for (let i = 0; i < 55 && !state.secret.active; i++) update(1/60);
      draw();
    });
    await expect(page.locator('#secretName')).toHaveText(name);
    await expect(page.locator('#jumpButton')).toContainText(action);
    await expect(page.locator('#dashButton')).toBeHidden();
    const road = () => page.evaluate(() => [currentRoad.seed, state.distance, state.score, state.elapsed]);
    const frozen = await road();
    // Jump, invert gravity or flap into the first target.
    await page.screenshot({path:info.outputPath(id + '.png')});
    const presses = id === 'emberfall' ? [290,415,535] : id === 'stormwire' ? [450] : [360];
    for (const distance of presses) {
      await page.evaluate(distance => {
        for (let i=0; i<90 && state.secret.active.distance < distance; i++) update(1/60);
        draw();
      },distance);
      await page.locator('#jumpButton').tap();
    }
    await page.evaluate(() => {
      for (let i = 0; i < 46; i++) update(1/60);
      draw();
    });
    await expect(page.locator('#secretLights i').first()).toHaveAttribute('data-status','hit');
    expect(await road()).toEqual(frozen);
    await page.evaluate(() => {
      for (let i = 0; i < 700 && state.secret.active; i++) update(1/60);
      draw();
    });
    expect(await road()).toEqual(frozen);
    await expect(page.locator('#secretHUD')).toBeHidden();
    await expect(page.locator('#dashButton')).toBeVisible();
    await page.clock.runFor(250);
    expect((await road())[1]).toBeGreaterThan(frozen[1]);
    await page.locator('#stopPractice').tap();
    await expect(page.locator('#resultVaults')).toContainText(name);
    await page.locator('#openAtlas').tap();
    await page.locator('#findSecrets').tap();
    await expect(card).toContainText(/Best · [1-3]\/5/);
    await expect(page.locator('#atlasCount')).toHaveText('0 / 24 cleared');
    expect(errors).toEqual([]);
  });
}
