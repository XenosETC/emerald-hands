const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(root,name)=>root.getByRole('button',{name,exact:true});
const shot=(page,info,id)=>page.screenshot({path:info.outputPath(id+'.png')});
test.describe.configure({timeout:150000});
async function seed(page,invaders=false){
 await page.goto('/pepe-feudalism/index.html');await ready(page);
 await page.evaluate(invaders=>{
  const s=window.feudalismDiagnostics().campaign;
  const army=Array(18).fill('guard');
  Object.assign(s,{owned:['home','outpost','keep'],level:8,wins:14,upgrade:3,capital:'keep',gold:500,
   army,armyXp:army.map(()=>3),armyOrigins:army.map(()=>'sunspire'),ledger:[],
   economy:{stock:{grain:10,timber:10,stone:10,iron:10}},
   throne:{stage:3,seals:['outpost','keep'],law:'bastion',wonTurn:1},
   incursions:invaders?{threat:{id:'tide',site:'outpost',rank:1,total:3,left:3}}:{}});
  localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
 },invaders);
 await page.reload();await ready(page);await button(page,'War council').click();
}
test('a paid rampart and a guarded wagon settle once and the ledger survives reloading',async({page},info)=>{
 await page.setViewportSize({width:1440,height:980});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await seed(page);
 await button(page,'Economy').click();
 await shot(page,info,'economy');
 await button(page,'Build Ramparts · 50 gold').click();
 expect((await read(page)).campaign.economy.castles.outpost.project.left).toBe(2);
 await button(page,'Caravans').click();
 await page.locator('.trade-escort input').check();
 await button(page,'Dispatch caravan').click();
 await shot(page,info,'caravans');
 await button(page,'Show caravan').click();
 const box=await page.locator('#game').boundingBox();
 await shot(page,info,'wagon');
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
 await expect(button(page,'Show caravan')).toBeVisible();
 await button(page,'Advance turn').click();
 await page.reload();await ready(page);await button(page,'War council').click();
 await button(page,'Ledger').click();
 expect((await read(page)).campaign.economy.caravans[0].left).toBe(1);
 await button(page,'Advance turn').click();
 await shot(page,info,'ledger');
 const {campaign:s}=await read(page);
 expect(s.economy.caravans).toHaveLength(0);
 expect(s.economy.castles.outpost).toMatchObject({ramparts:1,project:null});
 expect(s.gold).toBe(465);
 expect(s.ledger.map(e=>e.gold)).toEqual([500,441,465]);
 await page.reload();await ready(page);
 expect((await read(page)).campaign.ledger).toEqual(s.ledger);
 expect(errors).toEqual([]);
});

test('Brann fights a real foreign siege and keeps his contract apart from the warband',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1440,height:980});
 await page.clock.install();
 await seed(page,true);
 await button(page,'Mercenaries').click();
 await button(page,'Hire Brann Redan · 3 battles · 120 gold').click();
 await shot(page,info,'mercenaries');
 await button(page,'Incursions').click();
 await button(page,'Reinforce gate · 3 timber + 2 stone').click();
 await shot(page,info,'fleet');
 await button(page,'Show invaders').click();
 await page.clock.runFor(160);
 await shot(page,info,'armada');
 await button(page,'Incursions').click();
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1500));
 await button(page,'Repel invaders').click();
 const box=await page.locator('#game').boundingBox(),scale=Math.min(box.width/1200,box.height/640);
 const {battle}=await read(page);
 expect(battle.defense.max).toBe(560);
 expect(battle.allies.filter(u=>u.mercenary==='brann')).toHaveLength(1);
 let casts=0;
 for(let i=0;i<70;i++){
  const {battle:b}=await read(page);
  if(!b)break;
  const ram=b.targets.find(t=>t.structure==='ram');
  if(ram&&b.targetId!==ram.id)await page.mouse.click(box.x+box.width/2+(ram.x-600)*scale,box.y+box.height/2+(ram.y-382)*scale);
  casts=Math.max(casts,b.mercenary.casts);
  if(i===2)await shot(page,info,'brann');
  await page.clock.runFor(900);
 }
 const {report,campaign:s}=await read(page);
 expect(casts).toBeGreaterThan(0);
 expect(report).toMatchObject({won:true});
 expect(report.mercenary).toMatch(/Brann Redan/);
 expect(s.incursions.trophies).toEqual(['tide']);
 expect(s.mercenaries.contracts.brann).toMatchObject({renown:1,left:2});
 expect(s.army.length+report.losses).toBe(18);
 await button(page,'Review incursions').click();
 await shot(page,info,'trophies');
 await page.clock.resume();await page.reload();await ready(page);
 expect((await read(page)).campaign.incursions).toEqual(s.incursions);
 expect(errors).toEqual([]);
});

test('touch council can barter for a mercenary without spending gold',async({browser},info)=>{
 const context=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true});
 try{
  const page=await context.newPage();await seed(page,true);
  for(const id of ['Ledger','Economy','Caravans','Incursions','Mercenaries']){
   await button(page,id).tap();
   const overflow=await page.locator('#scroll-panel').evaluate(el=>el.scrollWidth-el.clientWidth);
   expect(overflow,id).toBeLessThanOrEqual(2);
   await shot(page,info,'phone-'+id);
  }
  await button(page,'Barter Brann Redan · 1 battle · 4 Stone').tap();
  const {campaign:s}=await read(page);
  expect(s.mercenaries.active).toBe('brann');
  expect(s.economy.stock.stone).toBe(6);
  expect(s.gold).toBe(500);
 }finally{await context.close();}
});
