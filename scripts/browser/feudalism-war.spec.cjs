const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const shot=(page,info,name)=>page.screenshot({path:info.outputPath(name+'.png')});
async function openFront(page){
 await button(page,'War council').click();
 await button(page,'Fronts').click();
}
async function seed(page){
 await page.goto('/pepe-feudalism/index.html');await ready(page);
 await page.evaluate(()=>{
  const s=window.feudalismDiagnostics().campaign;
  Object.assign(s,{classId:'vanguard',classLook:true,branch:1,level:6,wins:10,
    owned:['home','outpost'],officer:'outpost',officers:['outpost'],
    kingdom:{masonry:1,trade:1,barracks:1,beacons:1},
    garrison:{outpost:{type:'archer',origin:'port',xp:3,role:'tax'}},
    army:Array(12).fill('guard'),armyOrigins:Array(12).fill('sunspire'),armyXp:Array(12).fill(3)});
  localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
 });
 await page.reload();await ready(page);
 await openFront(page);
 await button(page,'Advance turn').click();
 await button(page,'Advance turn').click();
 await expect(button(page,'Defend Reedwatch')).toBeEnabled();
}

test('a beacon warns early, dispatch protects the post, the gate and loyalty survive reload',async({page},info)=>{
 test.setTimeout(85000);
 await page.setViewportSize({width:1440,height:960});
 await page.clock.install();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await seed(page);
 expect((await read(page)).campaign.war.threat.left).toBe(4);
 await shot(page,info,'fronts');
 await button(page,'Show invasion').click();
 await page.clock.runFor(180);
 await shot(page,info,'invaders');
 await button(page,'Fronts').click();
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1300));
 await button(page,'Defend Reedwatch').click();
 await page.clock.runFor(1900);
 const {battle}=await read(page);
 expect(battle.defense).toMatchObject({gate:320,wave:1,tower:{crew:true}});
 await shot(page,info,'defend');
 for(let i=0;i<48&&(await read(page)).battle;i++)await page.clock.runFor(1000);
 const {report,campaign}=await read(page);
 expect(report).toMatchObject({won:true,trade:5,tribute:20});
 expect(report.defense).toContain('3/3 rams destroyed');
 expect(campaign.war.threat).toBeNull();
 expect(campaign.officerLoyalty.outpost.score).toBe(65);
 await shot(page,info,'held');
 await page.clock.resume();await page.reload();await ready(page);
 expect((await read(page)).campaign.war.repelled).toBe(1);
 expect(errors).toEqual([]);
});

test('capture closes a road, rescues a prisoner on reconquest and retains old progression',async({page},info)=>{
 test.setTimeout(85000);
 await page.clock.install();
 await page.setViewportSize({width:1440,height:960});
 await seed(page);
 for(let i=0;i<3;i++)await button(page,'Advance turn').click();
 await expect(button(page,'Intercept army')).toBeDisabled();
 page.once('dialog',d=>d.accept());
 await button(page,'Yield Reedwatch').click();
 const s=(await read(page)).campaign;
 expect(s.owned).toEqual(['home']);
 expect(s.officerLoyalty.outpost.score).toBe(30);
 expect(s.claims).toContain('outpost');
 await shot(page,info,'occupied');
 await page.reload();await ready(page);
 await openFront(page);
 await button(page,'Retake Reedwatch').click();
 await expect(page.locator('#panel-body')).toContainText('Captain Fen');
 await expect(page.locator('.commander-intel')).toHaveCount(0);
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1600));
 await button(page,'Travel to Reedwatch').click();
 for(let n=0;n<15&&(await read(page)).travel;n++)await page.clock.runFor(1000);
 await button(page,'Attack Reedwatch').click();
 await page.clock.runFor(1800);
 expect((await read(page)).battle.siege).toBeTruthy();
 for(let n=0;n<45&&(await read(page)).battle;n++)await page.clock.runFor(1000);
 const {report,campaign}=await read(page);
 expect(report.conquest).toContain('Your posted soldier is free');
 expect(report.gold).toBe(110);
 expect(campaign.owned).toContain('outpost');
 expect(campaign.garrison.outpost).toEqual(s.garrison.outpost);
 expect(campaign.kingdom).toEqual(s.kingdom);
 await shot(page,info,'retaken');
});

test.describe('defensive drill on touch',()=>{
 test.use({hasTouch:true,viewport:{width:320,height:680}});
 test('borrowed army repels rams without touching the war calendar',async({page},info)=>{
  await page.clock.install();
  await seed(page);
  const before=(await read(page)).campaign;
  await shot(page,info,'fronts-phone');
  expect(await page.locator('#scroll-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
  await button(page,'Siege drills').tap();
  await page.getByLabel('Battle',{exact:true}).selectOption('veteran');
  await page.getByLabel('Fortress',{exact:true}).selectOption('rimewall');
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1600));
  await button(page,'Start siege drill').tap();
  await page.clock.runFor(1500);
  expect((await read(page)).battle.defense).toMatchObject({veteran:true,site:'rimewall'});
  await shot(page,info,'defense-phone');
  await button(page,'End practice').tap();
  expect((await read(page)).campaign).toEqual(before);
  await expect(page.locator('.drill-result')).toContainText('Campaign unchanged');
 });
});

test('selecting the army on the map allows a single ambush before the final defense',async({page},info)=>{
 await page.setViewportSize({width:1360,height:900});
 await seed(page);
 await button(page,'Show invasion').click();
 const marker=await page.evaluate(async()=>{
   const {armyPoint}=await import('./war-art.js');
   const {camera,campaign}=window.feudalismDiagnostics();
   const {x,y}=armyPoint(campaign.war.threat);
   const rect=document.querySelector('#game').getBoundingClientRect();
   const scale=Math.min(rect.width/1200,rect.height/640)*camera.zoom;
   return {x:rect.left+rect.width/2+(x-camera.x)*scale,y:rect.top+rect.height/2+(y-19-camera.y)*scale};
 });
 await page.mouse.click(marker.x,marker.y);
 await button(page,'Intercept army').click();
 const {battle}=await read(page);
 expect(battle.interception).toBeTruthy();
 expect(battle.targets[0].captain).toBe('Captain Fen');
 expect(battle.enemyReserves).toBe(3);
 await button(page,'Withdraw').click();
 await expect(page.locator('#battle-report')).toContainText('Interception failed');
 await button(page,'Dismiss report').click();
 await button(page,'Fronts').click();
 await expect(button(page,'Intercept army')).toBeDisabled();
 await button(page,'Defend Reedwatch').click();
 await button(page,'Withdraw').click();
 expect((await read(page)).campaign.owned).toEqual(['home']);
 await page.reload();await ready(page);
 expect((await read(page)).campaign.war.losses).toBe(1);
});

test('a final warning survives reload and cancelling surrender keeps the post',async({page})=>{
 await seed(page);
 for(let i=0;i<3;i++)await button(page,'Advance turn').click();
 const before=(await read(page)).campaign;
 await page.reload();await ready(page);
 await expect(page.locator('#status')).toContainText('Reedwatch · Defend now!');
 await button(page,'March Gate').click();
 await button(page,'Current destination').click();
 await button(page,'Enter Crownhaven').click();
 await page.getByRole('button',{name:/Final turn.*Respond/}).click();
 await expect(button(page,'Intercept army')).toBeDisabled();
 page.once('dialog',d=>d.dismiss());
 await button(page,'Yield Reedwatch').click();
 const {campaign}=await read(page);
 expect(campaign.war).toEqual(before.war);
 expect(campaign.garrison).toEqual(before.garrison);
 expect(campaign.owned).toEqual(before.owned);
 await expect(button(page,'Defend Reedwatch')).toBeEnabled();
});
