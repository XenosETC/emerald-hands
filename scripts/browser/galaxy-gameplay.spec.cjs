const {test,expect}=require('@playwright/test');

test('Emerald Ace earned by score is acknowledged before wave five',async({page})=>{
  await page.goto('/emerald-galactic-heroes.html');await page.locator('#overlayStartButton').click();
  await page.evaluate(()=>{state.score=70000;state.wave=3;updateHud();});
  await expect(page.locator('#rankLabel')).toHaveText('Emerald Ace');
  await expect(page.locator('#flightObjective')).toContainText('Emerald Ace reached');
});

test('a paused idle Galactic playfield cannot start a hidden flight with Space',async({page})=>{
  await page.goto('/emerald-galactic-heroes.html');await page.locator('#galaxyCanvas').focus();await page.keyboard.press('p');
  expect(await page.evaluate(()=>window.EmeraldArcade.isPaused())).toBe(true);
  await page.keyboard.press('Space');expect(await page.evaluate(()=>state.running)).toBe(false);
  await page.keyboard.press('p');await page.keyboard.press('Space');await expect(page.locator('#galaxyOverlay')).toHaveClass(/is-hidden/);
  expect(await page.evaluate(()=>state.running)).toBe(true);
});

for(const size of [{width:320,height:568},{width:844,height:390},{width:1440,height:900}]){
  test(`Galactic auto-upgrade guidance, combat, pause and bank/retry at ${size.width}px`,async({page},info)=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize(size);await page.clock.install();
    await page.goto('/emerald-galactic-heroes.html');await page.locator('#overlayStartButton').click();
    await expect(page.locator('#battleObjective')).toContainText('Next Mk II');await expect(page.locator('#battleObjective')).toContainText('5,000');
    // Native held movement, auto-fire and enemies remain live for the opening.
    const x=await page.evaluate(()=>state.hero.x);await page.keyboard.down('ArrowLeft');await page.clock.runFor(400);await page.keyboard.up('ArrowLeft');
    expect(await page.evaluate(()=>state.hero.x)).toBeLessThan(x);expect(await page.evaluate(()=>heroShots.length)).toBeGreaterThan(0);
    // Isolate actual collection/upgrade paths instead of waiting for random drops.
    await page.evaluate(()=>{state.spawnTimer=99;enemies.length=0;enemyShots.length=0;state.score=5000;pickups.push({type:'wingmen',x:state.hero.x,y:state.hero.y,speed:0,size:42});});
    await page.clock.runFor(40);await expect(page.locator('#weaponLabel')).toHaveText('Mk II');await expect(page.locator('#battleObjective')).toContainText('Next Mk III');await expect(page.locator('#allyLabel')).toHaveText('30s');
    await page.keyboard.press('p');const before=await page.evaluate(()=>[state.elapsed,state.allyTimer,state.hero.x]);await page.clock.runFor(1000);expect(await page.evaluate(()=>[state.elapsed,state.allyTimer,state.hero.x])).toEqual(before);await page.keyboard.press('p');
    await page.screenshot({path:info.outputPath('active-flight.png')});
    expect((await page.locator('.galaxy-topbar').boundingBox()).height).toBeLessThanOrEqual(100);
    const bank=await page.locator('#finishFlight').boundingBox();expect(bank.y+bank.height).toBeLessThanOrEqual(size.height);
    expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.locator('#finishFlight').click();await expect(page.locator('#overlayText')).toContainText('Flight finished');await expect(page.locator('#overlayStartButton')).toBeFocused();
    await page.locator('#overlayStartButton').click();expect(await page.evaluate(()=>state.score+state.allyTimer)).toBe(0);await expect(page.locator('#weaponLabel')).toHaveText('Mk I');expect(errors).toEqual([]);
  });
}
