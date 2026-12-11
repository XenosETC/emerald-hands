const {test,expect}=require('@playwright/test');
const checkers={version:2,mode:'local',difficulty:'standard',moves:[[40,33],[17,24],[44,35],[19,26],[33,19],[12,26]],wins:{1:0,'-1':0},draws:0};
const journey={version:1,current:'2-2',completed:['1-1','1-2','1-3','1-4','1-5','2-1'],shards:8,owned:['dash'],inProgress:{id:'2-2',slot:3,x:2800,shards:[0,1],relics:[],frogs:[],tauntDone:true}};
for(const width of [320,1440])test(`hub resumes real Paradox and Checkers saves without rewriting them at ${width}px`,async({page},info)=>{
  await page.setViewportSize({width,height:900});const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(({journey,checkers})=>{
    localStorage.setItem('emerald-pepe-paradox-campaign-v1',JSON.stringify(journey));localStorage.setItem('pepe-checkers:match',JSON.stringify(checkers));
    localStorage.setItem('pepe-checkers:settings',JSON.stringify({mode:'local',difficulty:'standard'}));
  },{journey,checkers});
  await page.goto('/index.html');await page.waitForFunction(()=>window.ArcadeProgress?.keys.paradox);
  await expect(page.locator('[data-save-summary="paradox"]')).toContainText('Saved lantern');
  await expect(page.locator('[data-save-summary="pepeCheckers"]')).toContainText('Saved match');
  const paradox=page.locator('#recentGames [data-continue-id="paradox"]'),match=page.locator('#recentGames [data-continue-id="pepeCheckers"]');
  await expect(paradox).toContainText('Resume at lantern 4');await expect(match).toContainText('Crimson must continue the jump with C5');
  expect(await page.evaluate(()=>localStorage.getItem('emerald-pepe-paradox-campaign-v1'))).toBe(JSON.stringify(journey));
  expect(await page.evaluate(()=>localStorage.getItem('pepe-checkers:match'))).toBe(JSON.stringify(checkers));
  await match.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('continue-playing.png')});await match.click();
  await expect(page.locator('#turn-title')).toHaveText('Jump again');await expect(page.locator('#board')).toHaveAttribute('data-forced-capture','true');
  await page.goto('/index.html');await page.locator('#recentGames [data-continue-id="paradox"]').click();await page.locator('#startButton').click();
  const state=await page.evaluate(()=>window.__pepesParadoxDebug.getState());expect(state.stage).toBe('2-2');expect(state.x).toBe(2800);expect(state.shards).toBe(2);
  expect(errors).toEqual([]);
});
