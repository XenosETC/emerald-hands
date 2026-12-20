const { test, expect } = require('@playwright/test');

async function openRunner(page) {
  // Fix the tape, seed and clock, then use only player inputs to clear the spike.
  await page.clock.install({ time: new Date('2026-12-10T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-10T12:01:00Z'));
  await page.addInitScript(() => { Math.random = () => .5; });
  await page.route('https://api.coingecko.com/**', route => route.fulfill({
    json: { prices: Array.from({ length: 96 }, (_, i) => [i, 20]) },
  }));
  await page.goto('/pepecoin-run.html');
  await expect.poll(() => page.evaluate(() => terrainIsLive)).toBe(true);
}

test('Emerald Run keeps keyboard jumping responsive after sound and game info', async ({ page }) => {
  await openRunner(page);
  await page.locator('#startButton').click();
  await page.locator('#soundToggle').click();
  const canvas = page.locator('#gameCanvas');
  await expect(canvas).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('#soundToggle')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => player.grounded)).toBe(false);
  await page.clock.runFor(900);
  expect(await page.evaluate(() => player.grounded)).toBe(true);

  await page.getByRole('button', { name: 'Game info', exact: true }).click();
  const distance = await page.evaluate(() => state.distance);
  await page.clock.runFor(2000);
  expect(await page.evaluate(() => state.distance)).toBe(distance);
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(canvas).toBeFocused();
  await page.clock.runFor(350);
  await page.keyboard.press('Space');
  await expect(page.locator('#canvasGameInfo')).toBeHidden();
  expect(await page.evaluate(() => player.grounded)).toBe(false);
  await page.clock.runFor(800);
  expect(await page.evaluate(() => state.mode)).toBe('running');
});

test('Tower map selection protects the saved build against board shortcuts and canceled restarts', async ({ page }) => {
  await page.goto('/pepe-tower-defense.html');
  const start = page.locator('#startButton');
  const resume = page.locator('#resumeDefenseButton');
  const pad = page.locator('[data-pad="0"]');
  await start.click();
  await pad.click();
  await expect(pad).toBeFocused();
  await page.keyboard.press('2');
  await expect(page.locator('[data-tower="shard"]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('w');
  await expect(page.locator('#waveButton')).toHaveText(/Running/i);
  const order = page.locator('#focusPanel');
  await page.keyboard.press('f');
  await expect(order).toHaveAttribute('data-order', 'focus');
  await page.keyboard.press('z');
  await expect(order).toHaveAttribute('data-order', 'ambush');
  await page.keyboard.press('x');
  await expect(order).toHaveAttribute('data-order', 'auto');
  await page.locator('#mapMenuButton').click();
  await expect(resume).toBeVisible();
  const saved = () => page.evaluate(() => localStorage.getItem('pepe-tower-defense-map-courtyard-v2'));
  const checkpoint = await saved();
  expect(JSON.parse(checkpoint).towers).toHaveLength(1);

  // Even if keyboard navigation returns to the covered board, neither key
  // may launch an empty game or overwrite the map's last build break.
  await page.locator('#gameCanvas').focus();
  for (const key of ['w', 'Enter']) {
    await page.keyboard.press(key);
    await expect(resume).toBeVisible();
    expect(await saved()).toBe(checkpoint);
  }
  await start.click();
  await expect(start).toHaveText('Confirm restart');
  await page.keyboard.press('Escape');
  await expect(start).toHaveText('Start New Defense');
  expect(await saved()).toBe(checkpoint);
  await resume.click();
  await expect(page.locator('#shardLabel')).toHaveText('105');
  await expect(pad).toHaveAccessibleName(/Pepe Blaster/);
  await expect(page.locator('#waveButton')).toBeEnabled();
});

test('a newer defense from another tab invalidates a pending restart', async ({ page, context }) => {
  await page.goto('/pepe-tower-defense.html');
  await page.locator('#startButton').click();
  await page.locator('[data-pad="0"]').click();
  await page.locator('#mapMenuButton').click();
  const restart = page.locator('#startButton');
  await restart.click();
  await expect(restart).toHaveText('Confirm restart');

  const other = await context.newPage();
  await other.goto('/pepe-tower-defense.html');
  await other.locator('#resumeDefenseButton').click();
  await other.locator('[data-pad="1"]').click();
  await expect(other.locator('#shardLabel')).toHaveText('30');
  await other.close();
  await restart.click();
  await expect(page.locator('#resumeDefenseButton')).toBeVisible();
  await page.locator('#resumeDefenseButton').click();
  await expect(page.locator('#shardLabel')).toHaveText('30');
  for (const pad of [0, 1]) {
    await expect(page.locator(`[data-pad="${pad}"]`)).toHaveAccessibleName(/Pepe Blaster/);
  }
});

test.describe('Phone play', () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

  test('a phone shows a save conflict and can reload the new defense', async ({page, context}) => {
    await page.goto('/pepe-tower-defense.html');
    await page.locator('#startButton').tap();
    const other = await context.newPage();
    await other.goto('/pepe-tower-defense.html');
    await other.locator('#resumeDefenseButton').tap();
    await other.locator('[data-pad="1"]').tap();
    await other.close();
    await page.locator('[data-pad="0"]').tap();
    const warning = page.locator('#checkpointHint');
    await expect(warning).toContainText('another tab');
    await expect(warning).toBeInViewport({ratio: 0.95});
    await page.locator('#mapMenuButton').tap();
    await page.locator('#resumeDefenseButton').tap();
    await expect(warning).toBeHidden();
    await expect(page.locator('[data-pad="1"]')).toHaveAccessibleName(/Pepe Blaster/);
    await expect(page.locator('[data-pad="0"]')).not.toHaveAccessibleName(/Pepe Blaster/);
  });

  test('build undo restores an upgrade, sale and original placement before the wave', async ({page}) => {
    await page.goto('/pepe-tower-defense.html');
    const undo = page.locator('#undoBuildButton');
    const pad = page.locator('[data-pad="0"]');
    const shards = page.locator('#shardLabel');
    await page.locator('#startButton').tap();
    await expect(undo).toBeDisabled();
    await pad.tap();
    await expect(undo).toBeInViewport({ratio:1});
    await expect(undo).toBeEnabled();
    await page.locator('[data-upgrade-path="power"]').tap();
    await expect(shards).toHaveText('30');
    await page.locator('#sellTowerButton').tap();
    await expect(pad).toHaveAccessibleName(/Build/);
    await undo.tap();
    await expect(pad).toHaveAccessibleName(/Pepe Blaster/);
    await expect(shards).toHaveText('30');
    await page.keyboard.press('u');
    await expect(shards).toHaveText('105');
    await expect(pad).toBeFocused();
    await undo.tap();
    await expect(shards).toHaveText('180');
    await expect(undo).toBeDisabled();
    await expect(pad).toHaveAccessibleName(/Build/);
    await pad.tap();
    await page.locator('#waveButton').tap();
    await expect(undo).toBeHidden();
    await page.keyboard.press('u');
    await page.reload();
    await page.locator('#resumeDefenseButton').tap();
    await expect(undo).toBeDisabled();
    await expect(shards).toHaveText('105');
    await expect(pad).toHaveAccessibleName(/Pepe Blaster/);
  });

  test('practice can advance to a powered region and keeps clears for this visit', async ({page}) => {
    await openRunner(page);
    await page.emulateMedia({reducedMotion:'no-preference'});
    const atlas = page.locator('#openAtlas');
    await atlas.tap();
    await page.locator('[data-region="valley"]').tap();
    await page.clock.runFor(1250);
    await page.locator('#jumpButton').tap();
    await page.clock.runFor(3300);
    const next = page.locator('#nextRegionButton');
    await expect(next).toBeInViewport({ratio:1});
    await expect(next).toContainText('Cosmic Causeway');
    await next.tap();
    await page.clock.runFor(700);
    const power = await page.evaluate(async () => {
      await lineageCoin.decode();
      return [lineageCoin.naturalWidth, protectedRide(), state.vault.trail.length];
    });
    expect(power[0]).toBe(320);
    expect(power[1]).toBe(true);
    expect(power[2]).toBeGreaterThan(5);
    expect(power[2]).toBeLessThanOrEqual(32);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.clock.runFor(60);
    expect(await page.evaluate(() => state.vault.trail.length)).toBe(0);
    await page.locator('#stopPractice').tap();
    await expect(next).toBeHidden();
    await atlas.tap();
    await expect(page.locator('#atlasCount')).toHaveText('1 / 24 cleared');
    await expect(page.locator('[data-region="valley"]')).toContainText('Cleared');
    await expect(page.locator('[data-region="cosmic"]')).toContainText('Farthest');
    await page.reload();
    await atlas.tap();
    await expect(page.locator('#atlasCount')).toHaveText('0 / 24 cleared');
  });

  test('Atlas practice, retries and a fresh full run have separate results', async ({page}) => {
    await openRunner(page);
    await page.locator('#openAtlas').tap();
    const regions = page.locator('#atlasRegions [data-region]');
    await expect(regions).toHaveCount(24);
    await regions.first().tap();
    await expect(page.locator('#bestCaption')).toHaveText('to go');
    await page.clock.runFor(1250);
    await page.locator('#jumpButton').tap();
    await page.clock.runFor(3600);
    await expect(page.locator('#overlayTitle')).toHaveText('Region cleared');
    await expect(page.locator('#resultVaults')).toContainText('Perfect vaults 1');
    const seed = await page.evaluate(() => currentRoad.seed);
    await page.locator('#retryRoadButton').tap();
    expect(await page.evaluate(() => currentRoad.seed)).toBe(seed);
    await page.clock.runFor(2400);
    await expect(page.locator('#overlayTitle')).toHaveText('Missed the jump');
    await page.locator('#openAtlas').tap();
    await expect(page.locator('#practiceRetryNotice')).toBeVisible();
    await regions.last().tap();
    await page.clock.runFor(200);
    expect(await page.evaluate(() => state.routeId)).toBe('endless');
    await page.locator('#stopPractice').tap();
    await expect(page.locator('#overlayTitle')).toHaveText('Practice ended');
    expect(await page.evaluate(() => localStorage.getItem('pepecoin-emerald-run-v1'))).toBeNull();
    await page.locator('#startButton').tap();
    await expect(page.locator('#bestCaption')).toHaveText('best');
    await expect(page.locator('#stopPractice')).toBeHidden();
    await page.clock.runFor(2900);
    await expect(page.locator('#retryRoadButton')).toHaveText('Retry Same Road');
    expect(await page.evaluate(() => Number(localStorage.getItem('pepecoin-emerald-run-v1')))).toBeGreaterThan(0);
  });

  test('Twinroot coverage forecasts a placement, then ambush and focus take over during a wave', async ({page}) => {
    await page.goto('/pepe-tower-defense.html');
    const twinroot = page.locator('[data-map="twinroot-grove"]');
    await twinroot.tap();
    await expect(twinroot).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#mapSelect')).toHaveValue('twinroot-grove');
    await page.locator('#startButton').tap();
    await page.locator('#coverageButton').tap();
    await page.locator('#planPlacementButton').tap();
    await page.locator('[data-pad="1"]').tap();
    const coverage = page.locator('#coverageSummary');
    await expect(coverage).toHaveText(/^Preview · Upper [1-9].+Lower/);
    expect(await coverage.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const preview = await coverage.innerText();
    await expect(page.locator('#shardLabel')).toHaveText('180');
    await expect(page.locator('#confirmPlacementButton')).toBeInViewport({ratio:1});
    await expect(page.locator('#cancelPlacementButton')).toBeInViewport({ratio:1});
    await page.locator('#confirmPlacementButton').tap();
    await expect(coverage).toHaveText(preview.replace('Preview · ', ''));
    await page.locator('#waveButton').tap();
    await expect(page.locator('#coverageButton')).toBeHidden();
    await page.locator('#ambushButton').tap();
    await expect(page.locator('#focusPanel')).toHaveAttribute('data-order','ambush');
    await page.locator('#focusButton').tap();
    await expect(page.locator('#focusPanel')).toHaveAttribute('data-order','focus');
    await page.locator('#clearFocusButton').tap();
    await expect(page.locator('#focusPanel')).toHaveAttribute('data-order','auto');
    await page.locator('#mapMenuButton').tap();
    await expect(twinroot.locator('small')).toHaveText('Wave 1');
    await page.locator('#resumeDefenseButton').tap();
    await expect(page.locator('#shardLabel')).toHaveText('105');
  });

  test('a timed jump earns one dash and pausing holds its window', async ({ page }, info) => {
    await openRunner(page);
    await page.locator('#startButton').tap();
    const dash = page.locator('#dashButton');
    await expect(dash).toBeDisabled();
    await page.clock.runFor(1250);
    await page.locator('#jumpButton').tap();
    await page.clock.runFor(800);
    await expect(dash).toBeEnabled();
    expect(await page.evaluate(() => [state.vault.perfect, state.vault.charges])).toEqual([1, 1]);
    await page.screenshot({ path: info.outputPath('perfect-vault.png') });
    await dash.tap();
    await page.clock.runFor(200);
    const remaining = await page.evaluate(() => state.vault.timer);
    expect(remaining).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Game info', exact: true }).tap();
    await page.clock.runFor(1800);
    expect(await page.evaluate(() => state.vault.timer)).toBe(remaining);
    await page.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(page.locator('#canvasGameInfo')).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.EmeraldArcade.isPaused())).toBe(false);
    await page.clock.runFor(1250);
    expect(await page.evaluate(() => [state.mode, state.vault.timer, state.vault.charges])).toEqual(['running', 0, 0]);
    await expect(dash).toBeDisabled();
  });

  test('switching maps during restart confirmation preserves two different layouts across reloads', async ({ page }, info) => {
    await page.goto('/pepe-tower-defense.html');
    const map = page.locator('#mapSelect');
    const start = page.locator('#startButton');
    const resume = page.locator('#resumeDefenseButton');
    const maps = page.locator('#mapMenuButton');
    const pad1 = page.locator('[data-pad="0"]');
    const pad2 = page.locator('[data-pad="1"]');
    await start.tap();
    await pad1.tap();
    await maps.tap();
    await start.tap();
    await expect(start).toHaveText('Confirm restart');
    const warning = page.locator('#overlayText');
    await expect(warning).toContainText('1 defender');
    await expect(warning).toBeInViewport({ratio: 1});
    await page.setViewportSize({width: 844, height: 390});
    await expect(warning).toBeInViewport({ratio: 1});
    await page.setViewportSize({width: 320, height: 568});
    await map.selectOption('twinroot-grove');
    await expect(resume).toBeHidden();
    await start.tap();
    await pad2.tap();
    await page.reload();
    await map.selectOption('courtyard');
    await expect(start).toHaveText('Start New Defense');
    await page.screenshot({ path: info.outputPath('map-checkpoints.png') });
    await resume.tap();
    await expect(pad1).toHaveAccessibleName(/Pepe Blaster/);
    await expect(pad2).toHaveAccessibleName(/Build/);
    await maps.tap();
    await map.selectOption('twinroot-grove');
    await resume.tap();
    await expect(pad1).toHaveAccessibleName(/Build/);
    await expect(pad2).toHaveAccessibleName(/Pepe Blaster/);
    await expect(page.locator('#shardLabel')).toHaveText('105');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});
