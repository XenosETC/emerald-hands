const {test,expect}=require('@playwright/test');

const read=page=>page.evaluate(()=>window.feudalismDiagnostics().campaign);
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(root,name)=>root.getByRole('button',{name,exact:true});
const shot=(page,info,id)=>page.screenshot({path:info.outputPath(id+'.png')});
const council=async(page,name)=>{
 await button(page,'War council').click();
 await button(page,name).click();
};

async function seed(page,patch={}){
 await page.goto('/pepe-feudalism/index.html');await ready(page);
 await page.evaluate(patch=>{
  const s=window.feudalismDiagnostics().campaign;
  Object.assign(s,{gold:500,level:6,wins:10,owned:['home','outpost'],legends:['crescentsaber'],
   officer:null,officers:['outpost','highpass'],
   army:Array(9).fill('guard'),armyOrigins:Array(9).fill('outpost'),armyXp:Array(9).fill(2)},patch);
  localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
 },patch);
 await page.reload();await ready(page);
}

test.describe.configure({timeout:90000});
test('Crown establishes a capital, appoints a governor and stops a treasury plot after reload',async({page},info)=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1440,height:1000});
 await seed(page);
 await council(page,'Capitals');
 await button(page,'Crown Reedwatch').click();
 expect((await read(page)).capital).toBe('outpost');
 await shot(page,info,'capitals');
 await button(page,'Royal court').click();
 await page.getByLabel('Governor of Reedwatch').selectOption('outpost');
 await button(page,'Appoint governor').click();
 await button(page,'Levy').click();
 await shot(page,info,'royal-court');
 await button(page,'Commanders').click();
 await expect(page.getByRole('button',{name:/Governing Reedwatch/})).toBeDisabled();
 await button(page,'Royal court').click();
 for(let i=0;i<3;i++)await button(page,'Advance turn').click();
 expect((await read(page)).intrigue.plot).toMatchObject({left:2,id:'outpost'});
 await page.reload();await ready(page);await council(page,'Intrigue');
 await shot(page,info,'intrigue');
 await button(page,'Restore loyalty to 50 · 45 gold').click();
 expect(await read(page)).toMatchObject({gold:455,capital:'outpost',intrigue:{plot:null},officerLoyalty:{outpost:{score:50}}});
 expect(errors).toEqual([]);
});

test('a general can be inspected on the map and finish a raid after a save',async({page},info)=>{
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1360,height:970});
 await seed(page);
 await council(page,'Generals');
 await page.getByLabel('General',{exact:true}).selectOption('outpost');
 await page.getByLabel('Target',{exact:true}).selectOption('thornhold');
 await button(page,'Dispatch · 20 gold').click();
 const start=await read(page);
 expect(start.expeditions[0]).toMatchObject({id:'outpost',site:'thornhold',left:2});
 expect(start.army).toHaveLength(5);
 await shot(page,info,'generals');
 await button(page,'Show campaign').click();
 await expect(page.locator('#scroll-panel')).toBeHidden();
 await shot(page,info,'expedition-map');
 const box=await page.locator('#game').boundingBox();
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
 await expect(button(page,'Show campaign')).toBeVisible();
 await button(page,'Advance turn').click();
 await page.reload();await ready(page);await council(page,'Generals');
 expect((await read(page)).expeditions[0].left).toBe(1);
 await button(page,'Advance turn').click();
 const end=await read(page);
 expect(end.expeditions).toHaveLength(0);
 expect(end.army).toHaveLength(9);
 expect(end.gold).toBe(480);
 expect(end.campaignLog.at(-1)).toContain('supplies raided');
 expect(errors).toEqual([]);
});

test('royal orders fit a narrow touch viewport and allow a recall',async({browser},info)=>{
 const context=await browser.newContext({viewport:{width:320,height:700},hasTouch:true,isMobile:true});
 const page=await context.newPage();
 try{
  await seed(page);
  await button(page,'War council').tap();
  for(const name of ['Royal court','Capitals','Intrigue','Generals']){
   await button(page,name).tap();
   await expect(button(page,name)).toHaveAttribute('aria-pressed','true');
   const overflow=await page.locator('#scroll-panel').evaluate(el=>el.scrollWidth-el.clientWidth);
   expect(overflow,name).toBeLessThanOrEqual(2);
   if(name==='Royal court')await shot(page,info,'mobile-court');
  }
  await button(page,'Dispatch · 20 gold').tap();
  await page.getByRole('button',{name:/^Recall /}).first().tap();
  expect((await read(page)).army).toHaveLength(9);
 }finally{await context.close();}
});

test('all four faction seats load their streets and open the painted hall',async({page},info)=>{
 await page.setViewportSize({width:1280,height:850});
 const towns=['outpost','thornhold','rimewall','keep'];
 for(const id of towns){
  await seed(page,{owned:['home',...towns],location:id,capital:id});
  const canvas=page.locator('#game');
  await canvas.screenshot({path:info.outputPath('town-'+id+'.png')});
  const box=await canvas.boundingBox();
  const scale=Math.min(box.width/1200,box.height/640);
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2+(165-320)*scale);
  await expect(button(page,'Choose capital')).toBeVisible();
 }
});

test('a relief column secures the walls from the Fronts screen, reports the result and releases the commander',async({page})=>{
 await seed(page,{war:{turn:2,raids:1,threat:{site:'outpost',strength:1,total:3,left:2}}});
 await council(page,'Fronts');
 await button(page,'Send a general').click();
 await expect(page.getByLabel('Mission',{exact:true})).toHaveValue('relief');
 await expect(page.getByLabel('Target',{exact:true})).toHaveValue('outpost');
 await button(page,'Dispatch · 20 gold').click();
 await button(page,'Advance turn').click();
 await expect(page.locator('.march-recent')).toContainText('Invasion broken');
 expect(await read(page)).toMatchObject({gold:480,war:{threat:null,repelled:1},expeditions:[]});
 await button(page,'Royal court').click();
 await expect(page.getByLabel('Governor of Reedwatch').locator('option[value=outpost]')).toHaveCount(1);
});

test('final intrigue warning can be cancelled. Ignoring it vacates the court and allows a pardon',async({page})=>{
 await seed(page,{governors:{outpost:{id:'outpost',edict:'levy'}},officerLoyalty:{outpost:{score:36}}});
 await council(page,'Intrigue');
 for(let i=0;i<2;i++)await button(page,'Advance turn').click();
 page.once('dialog',d=>d.dismiss());
 await button(page,'Advance turn').click();
 expect((await read(page)).gold).toBe(500);
 page.once('dialog',d=>d.accept());
 await button(page,'Advance turn').click();
 expect(await read(page)).toMatchObject({gold:400,intrigue:{disgrace:{outpost:2}}});
 await button(page,'Pardon · 35 gold').click();
 const state=await read(page);
 expect(state.gold).toBe(365);
 expect(state.governors).toEqual({});
 expect(state.intrigue.disgrace).toEqual({});
});

test('two generals finish separate orders while a lost capital and garrison are restored',async({page},info)=>{
 await page.setViewportSize({width:1320,height:960});
 await seed(page,{claims:['outpost','thornhold'],capital:'thornhold',war:{losses:1},
  garrison:{thornhold:{type:'archer',origin:'home',xp:1,role:'support'}},
  army:Array(15).fill('guard'),armyXp:Array(15).fill(3),armyOrigins:Array(15).fill('outpost')});
 await council(page,'Generals');
 const mission=page.getByLabel('Mission',{exact:true});
 await expect(mission).toHaveValue('liberate');
 await button(page,'Dispatch · 20 gold').click();
 await mission.selectOption('raid');
 await page.getByLabel('Target',{exact:true}).selectOption('rimewall');
 await button(page,'Dispatch · 20 gold').click();
 await expect(page.locator('[data-general]')).toHaveCount(2);
 expect((await read(page)).army).toHaveLength(7);
 await shot(page,info,'two-generals');
 await page.reload();await ready(page);
 await council(page,'Generals');
 for(let i=0;i<3;i++)await button(page,'Advance turn').click();
 const done=await read(page);
 expect(done.army).toHaveLength(15);
 expect(done.gold).toBe(460);
 expect(done.owned).toContain('thornhold');
 expect(done.campaignLog.at(-1)).toContain('garrison freed');
 await button(page,'Capitals').click();
 await expect(page.locator('[data-capital=thornhold]')).toContainText('Royal capital · active');
});

test('a faltering alliance can fall back to a truce without a second charge',async({page})=>{
 await seed(page,{diplomacy:{outpost:{standing:37,pact:'alliance',turns:8}},
  governors:{outpost:{id:'outpost',edict:'levy'}}});
 await council(page,'Intrigue');
 await button(page,'Advance turn').click();
 await expect(page.locator('.intrigue-board')).toContainText('Alliance in peril');
 await button(page,'Accept truce · 4 turns').click();
 await page.reload();await ready(page);
 const s=await read(page);
 expect(s.intrigue.plot).toBeNull();
 expect(s.diplomacy.outpost).toMatchObject({pact:'truce',turns:4});
 expect(s.gold).toBe(500);
});
