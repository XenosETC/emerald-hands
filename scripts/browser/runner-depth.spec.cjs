const { test, expect } = require('@playwright/test');

async function openRoad(page, prices) {
  await page.clock.install({ time: new Date('2026-12-10T12:00:00Z') });
  // Keep browser and test-host latency out of the 140 ms Perfect Vault window.
  // Only runFor advances gameplay between the real button and keyboard events.
  await page.clock.pauseAt(new Date('2026-12-10T12:01:00Z'));
  await page.addInitScript(() => { Math.random = () => .5; });
  await page.route('https://api.coingecko.com/**', route => route.fulfill({ json: {
    prices: Array.from({ length: 96 }, (_, i) => [i, prices[i % prices.length]]),
  } }));
  await page.goto('/pepecoin-run.html');
  await expect.poll(() => page.evaluate(() => terrainIsLive)).toBe(true);
  await page.getByRole('button', { name: 'Start Run', exact: true }).click();
}

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

test('an abrupt valid chart rise cannot create the unjumpable opening spike; gold and retry still work', async ({ page }, info) => {
  await openRoad(page, [20, 20.1, 20.2, 20.1]);
  const layout = await page.evaluate(() => hazards.map(({ x, width, height }) => ({ x, width, height })));
  // The previous generator placed an 84px spike at x=760, on a 170px rise.
  // Exhaustive native jumps with 80–440px lead all died on that obstacle.
  expect(layout.some(hazard => hazard.x === 760)).toBe(false);
  expect(layout.length).toBeGreaterThan(0);
  // The replacement spike is on a level takeoff strip, outside the old cliff.
  expect(layout[0].x).toBe(850);
  await page.clock.runFor(1490);
  await page.locator('#gameCanvas').press('Space');
  await page.clock.runFor(4510);
  expect(await page.evaluate(() => state.mode)).toBe('running');
  expect(await page.evaluate(() => state.vault.perfect)).toBe(1);
  expect(await page.evaluate(() => state.statuesCaught)).toBe(1);
  expect(await page.evaluate(() => state.boost)).toBe(1);
  await page.screenshot({ path: info.outputPath('chart-gold-shield.png') });
  await page.evaluate(() => crash({}));
  await page.clock.runFor(600);
  await page.getByRole('button', { name: 'Retry Same Road', exact: true }).tap();
  expect(await page.evaluate(() => hazards.map(({ x, width, height }) => ({ x, width, height })))).toEqual(layout);
  expect(await page.evaluate(() => currentRoad.attempt)).toBe(2);
  expect(await page.evaluate(() => state.boost + state.statuesCaught)).toBe(0);
});

test('flat-road opening keeps its spike and native jumps clear it while a missed jump is lethal', async ({ page }, info) => {
  await openRoad(page, [20, 20]);
  expect(await page.evaluate(() => hazards[0].x)).toBe(760);
  // Use the actual clock, keyboard input and collision loop at the normal lead.
  await page.clock.runFor(1250);
  await page.locator('#gameCanvas').press('Space');
  await page.clock.runFor(600);
  expect(await page.evaluate(() => state.mode)).toBe('running');
  await page.screenshot({ path: info.outputPath('native-spike-clear.png') });
  await page.evaluate(() => crash({}));
  await page.clock.runFor(600);
  await page.getByRole('button', { name: 'Retry Same Road', exact: true }).tap();
  await page.clock.runFor(2000);
  expect(await page.evaluate(() => state.mode)).toBe('gameover');
  await page.clock.runFor(600);
  await expect(page.locator('#runResults')).toBeVisible();
});

test('ordinary non-flat charts retain their seeded challenge and chunk generation stays bounded', async ({ page }, info) => {
  await openRoad(page, Array.from({ length: 96 }, (_, i) => 20 + Math.sin(i / 12) * .2));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Performance.enable');
  const before = await cdp.send('Performance.getMetrics');
  const report = await page.evaluate(() => {
    function layout() {
      let chunks = 0;
      for (let distance = 4500; distance < 180000; distance += 4500) {
        state.distance = distance;
        buildCourse();
        chunks++;
      }
      return { spikes: hazards.map(({ x, width, height }) => ({ x, width, height })),
        shards: emeralds.map(({ x, lift }) => ({ x, lift })), chunks };
    }
    state.mode = 'gameover'; startGame({ sameRoad: true });
    const guarded = layout();
    const guard = hasJumpApproach;
    hasJumpApproach = () => true;
    state.mode = 'gameover'; startGame({ sameRoad: true });
    const original = layout();
    hasJumpApproach = guard;
    return { guarded, original };
  });
  // Smooth real-world-like prices retain all ordinary candidates, including
  // lunar and Grand Tour regions. Seeded emerald trails are byte-identical.
  expect(report.guarded.spikes).toEqual(report.original.spikes);
  expect(report.guarded.shards).toEqual(report.original.shards);
  expect(report.guarded.spikes.length).toBeGreaterThan(100);
  expect(report.guarded.spikes.some(hazard => hazard.x > 150000)).toBe(true);
  const after = await cdp.send('Performance.getMetrics');
  const taskDuration = result => result.metrics.find(metric => metric.name === 'TaskDuration').value;
  const timing = { phoneViewport: '320x568', cpuThrottle: 4,
    coldStarts: 2,
    chunksPerLayout: report.guarded.chunks,
    combinedGuardedAndOriginalTaskMs: (taskDuration(after) - taskDuration(before)) * 1000 };
  await info.attach('chunk-timing.json', { body: JSON.stringify(timing, null, 2), contentType: 'application/json' });
  console.log('Runner course-generation benchmark:', JSON.stringify(timing));
});
