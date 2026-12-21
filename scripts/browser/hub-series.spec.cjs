const { test, expect } = require('@playwright/test');

test.use({ hasTouch:true, isMobile:true, reducedMotion:'reduce', viewport:{width:320,height:568} });

for (const [mode, name, path, start] of [
  ['gauntlet', 'Boss Gauntlet', 'pepe-tower-defense.html', '#startGauntlet'],
  ['sprint', 'Secret Sprint', 'pepecoin-run.html', '#startSprint'],
]) {
  test(name + ' opens from the spotlight and the recent shelf on a small phone', async ({page}) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://api.coingecko.com/**', r => r.abort());
    await page.goto('/');
    await page.locator('[data-slide="' + mode + '"]').tap();
    const active = page.locator('.spotlight:visible');
    await active.locator('.instructions').tap();
    await expect(page.locator('#challengeName')).toContainText(name);
    await page.locator('.challenge-dialog form button').tap();
    await expect(page.locator('.challenge-dialog')).toBeHidden();
    await active.locator('a.primary').tap();
    await expect(page.locator(start)).toBeInViewport({ratio:1});
    await page.locator(start).tap();
    await expect(page.locator(mode === 'sprint' ? '#secretHUD' : '#waveButton')).toBeVisible();
    await page.goto('/');
    await expect(page.locator('#continueGame')).toHaveText('Return to ' + name);
    const recent = page.locator('#recentGames a').first();
    await expect(recent).toHaveAttribute('href', path + '?challenge=' + mode);
    await recent.tap();
    await expect(page.locator(start)).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('the local records update across tabs, reopen the selected map and clear cleanly', async ({page,context}) => {
  await page.goto('/#updates');
  await page.locator('#challengeRecords summary').tap();
  const source = await context.newPage();
  await source.goto('/pepe-tower-defense.html');
  await source.evaluate(() => {
    const records = window.ArcadeChallenges;
    records.recordTrial('twinroot-grove', 35, 0);
    records.recordGauntlet('twinroot-grove', 4);
    records.recordSecret('moonwell', 5);
    records.recordSprint(12);
  });
  await expect(page.locator('#challengeSummary')).toContainText('1 flawless');
  await expect(page.locator('#trialRecords [title="Flawless"]')).toHaveCount(1);
  await expect(page.locator('#routeRecords .caught')).toHaveCount(5);
  await expect(page.locator('#updates [data-record="sprint"]')).toContainText('12/15');
  await expect(page.locator('#updates [data-record="gauntlet"]')).toContainText('1/6');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await source.evaluate(() => localStorage.removeItem(window.ArcadeChallenges.key));
  await expect(page.locator('#routeRecords .caught')).toHaveCount(0);
  await expect(page.locator('#challengeSummary')).toContainText('0 flawless');
  await page.locator('#trialRecords').getByText('Twinroot Grove').tap();
  await expect(page.locator('#trialMap')).toContainText('Twinroot Grove');
  await page.goto('/');
  await page.locator('#continueGame').tap();
  await expect(page.locator('#trialMap')).toContainText('Twinroot Grove');
  await page.locator('[data-trial="35"]').tap();
  await page.goto('/');
  await expect(page.locator('#continueGame')).toHaveAttribute('href','pepe-tower-defense.html');
});
