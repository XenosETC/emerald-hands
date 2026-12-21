const { test, expect } = require('@playwright/test');

test.use({hasTouch:true, reducedMotion:'reduce'});

test('Gauntlet links open the selected map safely and Exit restores the campaign picker', async ({page}) => {
  await page.setViewportSize({width:844,height:390});
  await page.goto('/pepe-tower-defense.html');
  await page.locator('#mapSelect').selectOption('twinroot-grove');
  await page.locator('#startButton').tap();
  await page.locator('[data-pad="0"]').tap();
  const checkpoint = () => page.evaluate(() => localStorage.getItem('pepe-tower-defense-map-twinroot-grove-v1'));
  const saved = await checkpoint();
  expect(saved).toBeTruthy();
  await page.goto('/pepe-tower-defense.html?challenge=gauntlet&map=twinroot-grove');
  await expect(page.locator('#trialMap')).toContainText('Twinroot Grove');
  await expect(page.locator('#startGauntlet')).toBeInViewport({ratio:1});
  await expect(page.locator('#trialMenu')).toBeVisible();
  const picker = page.getByRole('combobox',{name:'Boss trial battleground'});
  await expect(picker.locator('option')).toHaveCount(6);
  await picker.selectOption('emerald-celestial-hall');
  await expect(page.locator('#trialMap')).toContainText('Emerald Celestial Hall');
  await expect(page).toHaveURL(/challenge=gauntlet&map=emerald-celestial-hall/);
  await page.reload();
  await expect(picker).toHaveValue('emerald-celestial-hall');
  await picker.selectOption('twinroot-grove');
  await expect(page.locator('#mapSelect')).toHaveValue('twinroot-grove');
  expect(await checkpoint()).toBe(saved);
  await page.locator('#startGauntlet').tap();
  await expect(page.locator('#vaultLabel')).toHaveText('6');
  await page.locator('#waveButton').tap();
  await page.locator('#mapMenuButton').tap();
  expect(await checkpoint()).toBe(saved);
  await page.locator('#resumeDefenseButton').tap();
  await expect(page.locator('#vaultLabel')).toHaveText('100');
  await expect(page.locator('[data-pad="0"]')).toHaveAccessibleName(/Pepe Blaster/);
  await expect(page).toHaveURL(/pepe-tower-defense\.html$/);
  await page.goto('/pepe-tower-defense.html?challenge=gauntlet&map=not-a-real-map');
  await expect(page.locator('#trialMap')).toContainText('Twinroot Grove');
  await expect(page.locator('#trialTally')).toContainText('0 / 18');
  await page.locator('[data-trial="35"]').tap();
  await expect(page.locator('#waveLabel')).toHaveText('35');
  await expect(page.locator('#vaultLabel')).toHaveText('100');
  await expect(page).toHaveURL(/pepe-tower-defense\.html$/);
});

test('Gauntlet links all three fights, carries relic HP and saves only a completed run', async ({page}, info) => {
  test.setTimeout(150000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.setViewportSize({width:320,height:568});
  await page.clock.install({time:new Date('2026-12-10T12:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-10T12:01:00Z'));
  await page.goto('/pepe-tower-defense.html?challenge=gauntlet&map=twinroot-grove');
  const run = page.locator('#startGauntlet');
  const menu = page.locator('#trialMenu');
  const counter = page.locator('#bossCounter');
  let remaining = 6;
  for (const [i,wave] of [20,35,50].entries()) {
    await expect(run).toHaveText(i ? 'Next fight' : 'Start gauntlet');
    await expect(run).toBeInViewport({ratio:1});
    await run.tap();
    await expect(page.locator('#bossIdentity')).toContainText((i+1)+'/3');
    await expect(page.locator('#waveLabel')).toHaveText(String(wave));
    await expect(page.locator('#shardLabel')).toHaveText('500');
    await expect(page.locator('#vaultLabel')).toHaveText(String(remaining));
    await page.locator('#speedButton').tap();
    await page.locator('#waveButton').tap();
    // Read only the on-screen orders. No direct control over tower stats or enemy HP.
    for (let step = 0; step < 32 && !await menu.isVisible(); step++) {
      if (await counter.isVisible() && await counter.isEnabled()) await counter.tap();
      await page.clock.runFor(1000);
    }
    await expect(menu).toBeVisible();
    await expect(page.locator('#trialOutcome')).toHaveAttribute('data-passed','true');
    await expect(page.locator('#trialMapChoice')).toBeEnabled({enabled:wave===50});
    const records=await page.evaluate(()=>window.ArcadeChallenges.snapshot());
    remaining-=records.trials['twinroot-grove'][wave];
    expect(remaining).toBeGreaterThan(0);
    expect(records.gauntlets['twinroot-grove']).toBe(wave===50 ? 6-remaining : undefined);
    await page.screenshot({path:info.outputPath('after-'+wave+'.png')});
  }
  await expect(page.locator('#trialTitle')).toHaveText('Gauntlet cleared');
  await expect(run).toHaveText('Retry gauntlet');
  await run.tap();
  await expect(page.locator('#vaultLabel')).toHaveText('6');
  await expect(page.locator('#waveLabel')).toHaveText('20');
  await page.reload();
  await expect(page.locator('#gauntletHeading')).toContainText('Best');
  await expect(page.locator('#trialTally')).toContainText('3 / 18');
  await expect(page.locator('#trialMapChoice option:checked')).toContainText('3/3');
  await page.locator('#trialMapChoice').selectOption('courtyard');
  await expect(page.locator('#trialMap')).toContainText('0/3');
  await expect(page.locator('#gauntletHeading')).not.toContainText('Best');
  expect(errors).toEqual([]);
});
