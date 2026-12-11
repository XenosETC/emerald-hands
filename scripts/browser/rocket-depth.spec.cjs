const { test, expect } = require('@playwright/test');
test.use({ hasTouch: true });
async function hangar(page) {
  await page.locator('.strategy-screen-tools').getByRole('button', { name: 'Hangar', exact: true }).tap();
  return page.locator('.strategy-details');
}
async function closeHangar(page) { await page.locator('[data-strategy-close]').tap(); }
const readSave = page => page.evaluate(() => JSON.parse(localStorage.getItem('etc-rocket-simulator-v1')));

for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`two hangars preserve sequential purchases, affordability and backup restore at ${size.width}px`, async ({ page, context }, info) => {
    await page.setViewportSize(size); await page.goto('/etc-rocket-simulator.html');
    const other = await context.newPage(); await other.setViewportSize(size); await other.goto('/etc-rocket-simulator.html');
    await hangar(page); await page.locator('[data-upgrade="engine"]').tap();
    await expect(page.locator('#shardBalance')).toHaveText('90');
    await hangar(other); await other.locator('[data-upgrade="fuel"]').tap();
    expect(await readSave(other)).toMatchObject({ shards: 15, upgrades: { engine: 2, fuel: 2 } });
    // This control still looked affordable in the older hangar; activating it must recheck.
    await page.locator('[data-upgrade="fuel"]').tap();
    await expect(page.locator('[data-upgrade="fuel"]')).toBeDisabled();
    await expect(page.locator('#shardBalance')).toHaveText('15');
    expect(await readSave(page)).toMatchObject({ shards: 15, upgrades: { engine: 2, fuel: 2 } });
    await page.locator('.rocket-recovery summary').tap();
    await expect(page.locator('#rocketBackupStatus')).toContainText('90 shards');
    await Promise.all([page.waitForEvent('load'), page.locator('#restoreRocketBackup').tap()]);
    expect(await readSave(page)).toMatchObject({ shards: 90, upgrades: { engine: 2, fuel: 1 } });
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('etc-rocket-simulator-v1-before-restore')).shards)).toBe(15);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath('restored-hangar-mobile.png') });
  });

  test(`natural flight banks onto another hangar purchase and permits upgrade/relaunch at ${size.width}px`, async ({ page, context }, info) => {
    test.setTimeout(60000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(size); await page.clock.install(); await page.goto('/etc-rocket-simulator.html');
    const other = await context.newPage(); await other.goto('/etc-rocket-simulator.html');
    await page.locator('#launchButton').tap();
    await hangar(other); await other.locator('[data-upgrade="engine"]').tap();
    // Opening the flight's own hangar pauses it, but must not retrofit the newer engine.
    await hangar(page);
    expect(await page.evaluate(() => rocketSystems().topSpeed)).toBe(103);
    const held = await page.locator('#distanceLabel').textContent(); await page.clock.runFor(1500);
    await expect(page.locator('#distanceLabel')).toHaveText(held);
    await closeHangar(page); await page.clock.runFor(15000);
    await expect(page.locator('#launchButton')).toBeEnabled();
    await expect(page.locator('#missionTitle')).toContainText('Fuel lattice exhausted');
    const result = await page.evaluate(() => ({ distance: state.distance, reward: Math.max(25, Math.round((35 + Math.sqrt(state.distance) * 3.5) * 1.13)) }));
    const saved = await readSave(page);
    expect(saved.shards).toBe(90 + result.reward); expect(saved.runs).toBe(1);
    expect(saved.upgrades.engine).toBe(2); expect(saved.bestDistance).toBe(result.distance);
    await hangar(page); await page.locator('[data-upgrade="fuel"]').tap(); await closeHangar(page);
    expect(await readSave(page)).toMatchObject({ shards: saved.shards - 75, upgrades: { engine: 2, fuel: 2 } });
    await page.reload(); await page.locator('#launchButton').tap();
    expect(await page.evaluate(() => rocketSystems().topSpeed)).toBe(141);
    await expect(page.locator('#launchButton')).toBeDisabled(); await page.clock.runFor(1000);
    await expect(page.locator('#distanceLabel')).not.toHaveText('0 km');
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
    await page.screenshot({ path: info.outputPath('upgraded-relaunch-mobile.png') });
  });
}
