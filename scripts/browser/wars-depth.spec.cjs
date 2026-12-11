const {test,expect}=require('@playwright/test');

async function open(page,size){
  await page.setViewportSize(size);await page.clock.install();
  await page.addInitScript(()=>{Math.random=()=>.5;});
  // Read/control isolated fixtures inside the production closure only in this test.
  await page.route('**/pepe-wars.js?*',async route=>{
    const response=await route.fetch();const source=await response.text();
    await route.fulfill({response,body:source.replace(/\}\)\(\);\s*$/,'window.__warsRead=expression=>eval(expression);})();')});
  });
  await page.goto('/pepe-wars.html');await page.locator('#startButton').click();
  for(const selector of ['.unit-card','.stance-button'])for(const button of await page.locator(selector).all()){
    const box=await button.boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(box.y+box.height).toBeLessThanOrEqual(size.height);
  }
}
const read=(page,expression)=>page.evaluate(expression=>window.__warsRead(expression),expression);

for(const size of [{width:320,height:568},{width:844,height:390}])test(`earned-income siege mines, changes stance and completes at ${size.width}px`,async({page},info)=>{
  test.setTimeout(120000);const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await open(page,size);
  await page.locator('[data-unit="miner"]').click();await page.locator('[data-unit="miner"]').click();
  await page.locator('[data-stance="defend"]').click();await page.clock.runFor(6000);
  await expect(page.locator('#miningReport')).toContainText('2 live miners');
  expect(await read(page,'shardDeposits.reduce((sum,d)=>sum+d.amount,0)')).toBeLessThan(710);
  await page.locator('[data-stance="hold"]').click();await page.clock.runFor(3000);
  await page.locator('[data-stance="attack"]').click();
  for(let i=0;i<40&&await read(page,'state.playing');i++){
    if(await page.locator('[data-unit="archer"]').isEnabled())await page.locator('[data-unit="archer"]').click();
    else if(await page.locator('[data-unit="brawler"]').isEnabled())await page.locator('[data-unit="brawler"]').click();
    await page.clock.runFor(3000);
    if(i===5)await page.screenshot({path:info.outputPath('earned-income-midbattle.png')});
  }
  expect(await read(page,'state.playing')).toBe(false);
  await expect(page.locator('#overlayTitle')).toHaveText('Corrupt base cracked.');
  expect(await read(page,'state.finalScore')).toBeGreaterThan(3500);
  await page.screenshot({path:info.outputPath('earned-income-victory.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
  await page.locator('#startButton').click();expect(await read(page,'[state.shards,state.playerBase,state.enemyBase]')).toEqual([120,1000,1000]);
  expect(errors).toEqual([]);
});

for(const win of [false,true])test(`same-frame kill reward reaches the ${win?'victory':'defeat'} profile`,async({page})=>{
  await open(page,{width:390,height:844});
  await read(page,`state.shards=120;state.score=0;spawnUnit('archer');friendlies[0].x=500;friendlies[0].cooldown=0;spawnUnit('crawler','enemy');enemies[0].x=520;enemies[0].hp=1;
    ${win?"spawnUnit('brawler');friendlies[1].x=1170;friendlies[1].cooldown=0;state.enemyBase=1;":"spawnUnit('crawler','enemy');enemies[1].x=85;enemies[1].cooldown=0;state.playerBase=1;"}
    updateUnits(0);`);
  expect(await read(page,'state.shards')).toBe(138);
  expect(await read(page,'state.finalScore')).toBe(win?3878:324);
  await expect(page.locator('#overlayTitle')).toHaveText(win?'Corrupt base cracked.':'Your relic base fell.');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('emerald-arcade-v1')));
  expect(saved.best.pepeWars.score).toBe(win?3878:324);
});
