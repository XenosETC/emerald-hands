const {test, expect} = require('@playwright/test');

test.use({ hasTouch: true, reducedMotion: 'reduce' });

async function enter(page, width, height, mode = 'expert') {
  await page.setViewportSize({ width, height });
  await page.clock.install({ time: new Date('2026-12-10T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-10T12:01:00Z'));
  await page.goto('/emerald-galactic-heroes.html?mode=' + mode);
}

// Drive the entire course at normal keyboard speed, including enemy fire.
async function flyGold(page) {
  await page.locator('#overlayStartButton').tap();
  await page.evaluate(() => {
    for (let i = 0; i < 2400 && state.running; i++) {
      const gate = course()[state.rift.outcomes.length];
      keys.clear();
      if (gate && Math.abs(gate.x - state.hero.x) > 6) keys.add(gate.x > state.hero.x ? 'd' : 'a');
      update(.02);
    }
    draw();
  });
  await expect(page.locator('#riftReview .perfect')).toHaveCount(12);
  await expect(page.locator('#overlayStartButton')).toBeFocused();
}

const records = page => page.evaluate(() => JSON.parse(localStorage.getItem('emerald-rift-v1')));

test('Rift Expert and classic can both be perfected, persisted and revisited', async ({page}) => {
  await enter(page, 320, 568, 'rift&course=expert&from=hub#game');
  await expect(page.locator('#expertMode')).toHaveAttribute('aria-pressed', 'true');
  await flyGold(page);
  await expect(page.locator('#overlayTitle')).toHaveText('Expert cleared');
  const {expert} = await records(page);
  expect(expert).toMatchObject({ perfect: 12, cleared: 12, maxCleared: 12 });
  expect(expert.score).toBeGreaterThanOrEqual(43000);
  await page.reload();
  await expect(page.locator('#flightHint')).toContainText('Local best');
  await page.locator('#riftMode').tap();
  await expect(page).toHaveURL(/mode=rift&from=hub#game$/);
  await expect(page.locator('#flightHint')).toContainText('Finish all 45');
  await flyGold(page);
  const saved = await records(page);
  expect(saved.expert).toEqual(expert);
  expect(saved.classic).toMatchObject({ perfect: 12, cleared: 12, maxCleared: 12 });
  expect(saved.classic.score).toBeLessThan(expert.score);
  await page.locator('#defenseMode').tap();
  await expect(page).toHaveURL(/html\?from=hub#game$/);
  await expect(page.locator('#flightBest')).toContainText('first sector defense');
  await page.locator('#expertMode').tap();
  await expect(page).toHaveURL(/from=hub&mode=expert#game$/);
  await expect(page.locator('#flightHint')).toContainText('12/12 gates');
});

test('Rift Expert touch steering, pause, missed beam, repair and unranked retry', async ({page}) => {
  await enter(page, 390, 844);
  await page.locator('#overlayStartButton').tap();
  await page.clock.runFor(100);
  const b = await page.locator('#heroRail').boundingBox();
  const client = await page.context().newCDPSession(page);
  const steer = async x => {
    const point = {x:b.x + b.width * x / 1280, y:b.y + b.height / 2};
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await page.clock.runFor(600);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const crossNext = () => page.evaluate(() => {
    const count = state.rift.outcomes.length;
    while (state.rift.outcomes.length === count && state.running) update(.02);
    draw();
    return [state.rift.outcomes.at(-1), state.shieldCells, state.rift.chain];
  });
  await steer(360);
  await page.keyboard.press('p');
  const before = await page.evaluate(() => state.elapsed);
  await page.clock.runFor(400);
  expect(await page.evaluate(() => state.elapsed)).toBe(before);
  await page.keyboard.press('p');
  expect(await crossNext()).toEqual(['perfect', 3, 1]);
  expect(await crossNext()).toEqual(['miss', 2, 0]);
  await steer(760);
  expect(await crossNext()).toEqual(['repair', 3, 0]);
  await expect(page.locator('#riftTrack .repair')).toHaveCount(1);
  await page.locator('#finishFlight').tap();
  await expect(page.locator('#riftReview')).toContainText('First miss at gate 2');
  await expect(page.locator('#riftReview .repair')).toHaveCount(1);
  expect(await records(page)).toBeNull();
  await page.locator('#overlayStartButton').tap();
  expect(await page.evaluate(() => [state.score, state.rift.expert, state.rift.outcomes])).toEqual([0, true, []]);
});

test('Rift Expert protects gate progress on score upgrades and tolerates invalid or blocked storage', async ({page}) => {
  await enter(page, 1120, 760);
  const classic = {score: 22000, perfect: 9, cleared: 10, maxCleared: 11};
  await page.evaluate(classic => {
    localStorage.setItem(riftStorage, JSON.stringify({ classic, expert: { ...classic, maxCleared: 13 } }));
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === riftStorage && window.blocked) throw new Error('quota');
      return save.call(this, key, value);
    };
    window.blocked = true;
    showBest();
  }, classic);
  await expect(page.locator('#flightHint')).toContainText('Finish all 45');
  await flyGold(page);
  await expect(page.locator('#flightHint')).toContainText('This visit');
  await page.evaluate(() => {
    window.blocked = false;
    startGame();
    state.score = 66000;
    Object.assign(state.rift, { cleared: 11, perfect: 10 });
    endGame('cleared');
  });
  expect(await records(page)).toEqual({classic, expert: {score: 66000, perfect: 10, cleared: 11, maxCleared: 12}});
  await page.evaluate(() => {
    localStorage.removeItem(riftStorage);
    window.dispatchEvent(new StorageEvent('storage', { key: riftStorage, newValue: null }));
  });
  await expect(page.locator('#flightHint')).toContainText('Finish all 45');
});

for (const [width, height] of [[568,320], [844,390], [390,844]]) {
  test('Rift Expert results and retry fit ' + width + 'x' + height, async ({page}, info) => {
    await enter(page, width, height);
    await expect(page.locator('#overlayStartButton')).toBeInViewport({ ratio: 1 });
    await flyGold(page);
    await page.clock.runFor(100);
    await page.screenshot({ path: info.outputPath('rift-review.png') });
    await expect(page.locator('#riftReview')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#overlayStartButton')).toBeInViewport({ ratio: 1 });
    expect(await page.locator('#galaxyOverlay').evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('#overlayStartButton').tap();
    await page.clock.runFor(2100);
    await page.screenshot({ path: info.outputPath('rift-flight.png') });
    await expect(page.locator('#finishFlight')).toBeInViewport({ ratio: 1 });
  });
}
