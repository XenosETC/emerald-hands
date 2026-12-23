const {test, expect} = require('@playwright/test');
const fs = require('node:fs');

test.use({hasTouch:true,isMobile:true,reducedMotion:'reduce',viewport:{width:320,height:568}});
test.beforeEach(async ({page}) => {
  await page.route('https://api.coingecko.com/**',route => route.abort());
  await page.route('https://fonts.googleapis.com/**',route => route.abort());
});

const tile = (page,mode) => page.locator('.passport-tile[data-game="'+mode+'"]');
async function back(page) {
  const link = page.getByRole('link',{name:'Return to Arcade Passport'});
  await expect(link).toBeInViewport();
  await link.tap();
  await expect(page).toHaveURL(/index\.html#passport$/);
  await expect(page.locator('#openCard')).toBeInViewport();
}

test('a finished Sprint earns a Passport star and exports a local player card', async ({page},info) => {
  await page.clock.install({time:new Date('2026-12-10T12:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-10T12:01:00Z'));
  await page.goto('/');
  await page.locator('#passportNav').tap();
  await expect(page.locator('#starCount')).toHaveText('0 / 18 ★');
  await tile(page,'sprint').tap();
  await page.locator('#startSprint').tap();
  await page.evaluate(() => {
    // Let all three routes run, including handoffs, without any jump inputs.
    for (let i=0;i<2300 && state.sprint;i++) update(1/60);
    draw();
  });
  await expect(page.locator('#sprintReport')).toBeVisible();
  const caught = await page.evaluate(() => window.ArcadeChallenges.snapshot().sprint);
  expect(caught).not.toBeNull();
  expect(caught).toBeLessThan(10);
  await page.locator('#closeSprint').tap();
  await back(page);
  await expect(tile(page,'sprint')).toContainText(caught+'/15');
  await expect(page.locator('#starCount')).toHaveText('1 / 18 ★');
  await expect(page.locator('#passportRecap')).toContainText('Secret Sprint · +1 ★');
  await page.locator('#openCard').tap();
  await expect(page.locator('#cardCovers button:disabled')).toHaveCount(4);
  await expect(page.locator('#saveCard')).toBeEnabled();
  await expect(page.locator('#saveCard')).toBeInViewport({ratio:1});
  await expect(page.locator('#cardMessage')).toContainText('Nothing uploaded');
  const download = page.waitForEvent('download');
  await page.locator('#saveCard').tap();
  const png = await download;
  expect(png.suggestedFilename()).toBe('emerald-passport-1-stars.png');
  const bytes = fs.readFileSync(await png.path());
  expect(bytes.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
  expect([bytes.readUInt32BE(16),bytes.readUInt32BE(20)]).toEqual([960,1200]);
  await page.screenshot({path:info.outputPath('earned-card.png')});
  await page.getByRole('button',{name:'Close player card'}).tap();
  await expect(page.locator('#openCard')).toBeFocused();
});

for (const [mode,path,control,close] of [
  ['expert','emerald-galactic-heroes.html?mode=expert','#expertMode'],
  ['relay','pepe-temple-run/index.html?challenge=relay','#start'],
  ['echo','etc-pets.html?challenge=echo','#echoAction','#closeEcho'],
  ['keys','shard-rush.html?mode=keys','#overlayStartButton'],
  ['gauntlet','pepe-tower-defense.html?challenge=gauntlet','#startGauntlet','#closeTrials']
]) {
  test('Passport opens '+mode+', returns on mobile and leaves stars at zero',async ({page})=>{
    await page.goto('/#passport');
    const entry=tile(page,mode);
    await expect(entry).toHaveAttribute('href',path+'&from=passport');
    await entry.tap();
    await expect(page.locator(control)).toBeVisible();
    if (close) await page.locator(close).tap();
    await back(page);
    await expect(page.locator('#starCount')).toHaveText('0 / 18 ★');
    await expect(page.locator('#passportRecap')).toBeHidden();
    if (!close) await expect(page.locator('#continueGame')).toHaveAttribute('href',path);
  });
}

test('a newly unlocked cover can be equipped directly from the return recap',async ({page}) => {
  await page.goto('/#passport');
  await tile(page,'expert').tap();
  await expect(page.locator('#expertMode')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('emerald-rift-v1',JSON.stringify({
    expert:{score:36000,perfect:10,cleared:12,maxCleared:12}
  })));
  await back(page);
  await page.getByRole('button',{name:'Use Moonwell cover'}).tap();
  await expect(page.locator('#coverStatus')).toContainText('Moonwell');
  await page.reload();
  await expect(page.locator('#passportRecap')).toBeHidden();
  await page.locator('#openCard').tap();
  await expect(page.locator('#coverStatus')).toContainText('Moonwell');
});

test('an open card follows cross-tab bests, cover choices, rotation and record removal', async ({page,context}) => {
  await page.goto('/#passport');
  await page.locator('#openCard').tap();
  const other=await context.newPage();
  await other.goto('/');
  await other.evaluate(() => {
    localStorage.setItem('emerald-pets-echo-v1',JSON.stringify({best:25,pet:'pepe'}));
    localStorage.setItem('pepe-temple-relay-v1',JSON.stringify({best:12}));
    localStorage.setItem('emerald-rift-v1',JSON.stringify({expert:{score:42000,perfect:3,cleared:9,maxCleared:12}}));
  });
  await expect(page.locator('#starCount')).toHaveText('9 / 18 ★');
  await expect(page.locator('#cardCovers button:disabled')).toHaveCount(2);
  await page.getByRole('button',{name:'Emberfall',exact:true}).tap();
  await expect(page.locator('#coverStatus')).toContainText('Emberfall');
  await page.setViewportSize({width:568,height:320});
  await expect(page.locator('#saveCard')).toBeInViewport({ratio:1});
  await page.reload();
  await page.locator('#openCard').tap();
  await expect(page.locator('#coverStatus')).toContainText('Emberfall');
  await other.evaluate(() => localStorage.removeItem('emerald-pets-echo-v1'));
  await expect(page.locator('#coverStatus')).toContainText('Stormwire');
  await expect(page.locator('#playerArt')).toHaveAttribute('aria-label',/6 of 18 stars/);
  await other.close();
});

test('blocked storage and missing artwork still allow preview and challenge access', async ({page}) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = Storage.prototype.setItem = () => {throw new Error('storage unavailable')};
  });
  await page.route('**/stormwire-v1.webp',route=>route.abort());
  await page.goto('/#passport');
  await expect(page.locator('#passportNote')).toContainText('unavailable');
  await expect(page.locator('.passport-tile')).toHaveCount(6);
  await page.locator('#openCard').tap();
  await expect(page.locator('#saveCard')).toBeEnabled();
  await expect(page.locator('#cardMessage')).toContainText('artwork is unavailable');
});
