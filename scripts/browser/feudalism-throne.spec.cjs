const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(root,name)=>root.getByRole('button',{name,exact:true});
const shot=(page,info,id)=>page.screenshot({path:info.outputPath(id+'.png')});

test.describe.configure({timeout:120000});
async function seed(page,patch={}){
 await page.goto('/pepe-feudalism/index.html');await ready(page);
 await page.evaluate(patch=>{
  const s=window.feudalismDiagnostics().campaign;
  const line=['guard','holyKnight','guard','shadowKnight','holyMage','archer'];
  const army=[...line,...line,...line];
  const sites=['outpost','thornhold','rimewall','keep'];
  Object.assign(s,{level:8,wins:14,upgrade:3,armors:['basalt'],armor:'basalt',shields:['holy'],shield:'holy',
   attributes:{STR:5,VIT:5,DEX:4},owned:['home',...sites],capital:'keep',gold:500,officers:['outpost'],
   army,armyOrigins:army.map(()=>'home'),armyXp:army.map(()=>3),kingdom:{barracks:3,beacons:3},
   diplomacy:Object.fromEntries(sites.map(id=>[id,{standing:25}]))},patch);
  localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
 },patch);
 await page.reload();await ready(page);
 await button(page,'War council').click();
}

async function engage(page,info,id){
 const box=await page.locator('#game').boundingBox();
 const scale=Math.min(box.width/1200,box.height/640);
 await page.clock.runFor(1600);
 const first=await read(page);
 expect(first.battle).toBeTruthy();
 await shot(page,info,id);
 await page.keyboard.down('Space');
 let phase=1;
 for(let i=0;i<55;i++){
  const {battle}=await read(page);
  if(!battle)break;
  if(battle.throne?.phase>phase){
   phase=battle.throne.phase;
   await shot(page,info,id+'-phase-'+phase);
  }
  if(battle.time>=4&&battle.targetId===null){
   const t=battle.targets.find(u=>u.captain)||battle.targets.find(u=>u.structure==='ballista')||battle.targets[0];
   if(t)await page.mouse.click(box.x+box.width/2+(t.x-600)*scale,box.y+box.height/2+(t.y-320-(t.structure?75:50))*scale);
  }
  await page.clock.runFor(900);
 }
 await page.keyboard.up('Space');
 const result=await read(page);
 expect(result.battle).toBeNull();
 expect(result.report.won).toBeTruthy();
 return result;
}

test('a rebel takes a city, leads a real army and can be defeated to recover the garrison',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1400,height:960});
 await page.clock.install();
 await seed(page,{officerLoyalty:{outpost:{score:8}},garrison:{outpost:{type:'guard',xp:2,origin:'home',role:'support'}}});
 await button(page,'Civil war').click();
 await button(page,'Advance turn').click();
 expect((await read(page)).campaign.rebellion).toMatchObject({id:'outpost',left:3});
 await shot(page,info,'revolt');
 await button(page,'Show rebels').click();
 await page.clock.runFor(120);
 await shot(page,info,'rebel-map');
 const map=await page.locator('#game').boundingBox();
 await page.mouse.click(map.x+map.width/2,map.y+map.height/2);
 await expect(button(page,'Fight Marshal Pyre')).toBeVisible();
 await button(page,'Commanders').click();
 await expect(page.getByRole('button',{name:/In revolt/})).toBeDisabled();
 await button(page,'Civil war').click();
 for(let i=0;i<2;i++)await button(page,'Advance turn').click();
 page.once('dialog',d=>d.accept());
 await button(page,'Advance turn').click();
 expect((await read(page)).campaign.owned).not.toContain('outpost');
 await page.reload();await ready(page);
 await button(page,'War council').click();await button(page,'Civil war').click();
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1400));
 await button(page,'Fight Marshal Pyre').click();
 const end=await engage(page,info,'rebel-battle');
 expect(end.campaign.rebellion).toBeNull();
 expect(end.campaign.owned).toContain('outpost');
 expect(end.campaign.garrison.outpost.type).toBe('guard');
 expect(end.report.rebellion).toContain('reclaimed');
 await button(page,'Review civil war').click();
 await expect(page.locator('.rebel-history')).toContainText('surrendered');
 expect(errors).toEqual([]);
});

test('funding an heir has lasting effects on standing and future embassies',async({page},info)=>{
 await page.setViewportSize({width:1420,height:1000});
 await seed(page,{war:{last:'outpost'},succession:{contest:{site:'outpost',left:3}}});
 await button(page,'Succession').click();
 await shot(page,info,'succession');
 await button(page,'Back Dame Lark · 35 gold').click();
 await page.reload();await ready(page);
 await button(page,'War council').click();await button(page,'Succession').click();
 for(let i=0;i<3;i++)await button(page,'Advance turn').click();
 await expect(page.locator('[data-dynasty=outpost]')).toContainText('Dame Lark');
 const s=(await read(page)).campaign;
 expect(s.gold).toBe(465);
 expect(s.succession.reigns.outpost).toBe('envoy');
 await button(page,'Treaties').click();
 const card=page.locator('[data-faction=outpost]');
 await expect(card).toContainText('Envoy · +30');
 await expect(card.locator('[data-proposal=envoy]')).toBeEnabled();
 await card.locator('[data-proposal=envoy]').click();
 expect((await read(page)).campaign.diplomacy.outpost.standing).toBe(s.diplomacy.outpost.standing+30);
});

test('the three-act campaign saves victories and grants one permanent law',async({page},info)=>{
 test.setTimeout(210000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1440,height:1000});
 await page.clock.install();
 await seed(page);
 await button(page,'Throne').click();
 await shot(page,info,'throne');
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1400));
 const stages=['The Gilded Ford','The Last Portcullis','The Emerald Throne'];
 for(const [index,title] of stages.entries()){
  await button(page,'Fight · '+title).click();
  const start=await read(page);
  expect(start.battle.throne.stage).toBe(index);
  expect(start.battle.allies.filter(u=>u.volunteer)).toHaveLength(2);
  const end=await engage(page,info,'act-'+(index+1));
  expect(end.campaign.throne.stage).toBe(index+1);
  expect(end.report.campaignComplete).toBe(index===2);
  expect(end.campaign.war.turn).toBe(index+1);
  if(index===2){
   await expect(page.locator('#battle-report')).toContainText(/Regent Malach · \d+ dodged .*4 reinforcements/);
   await shot(page,info,'victory');
  }
  await button(page,index===2?'Proclaim first law':'Throne campaign').click();
  if(index===0){
   await page.clock.resume();await page.reload();await ready(page);
   await button(page,'War council').click();await button(page,'Throne').click();
   await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1200));
  }
 }
 await shot(page,info,'coronation');
 const decree=button(page,'Proclaim Concord of the Marches');
 page.once('dialog',d=>d.dismiss());
 await decree.click();
 expect((await read(page)).campaign.throne.law).toBeNull();
 page.once('dialog',d=>d.accept());
 await decree.click();
 await page.clock.resume();await page.reload();await ready(page);
 await button(page,'War council').click();await button(page,'Throne').click();
 await expect(page.locator('.royal-decree')).toContainText('All future envoys gain 10 extra standing.');
 expect((await read(page)).campaign.throne).toMatchObject({law:'concord',stage:3,wonTurn:3});
 await button(page,'Campaign chronicle').click();
 await expect(page.locator('#scroll-panel')).toContainText('Crowned on turn 3 with 4 houses sworn. Concord of the Marches');
 await button(page,'Throne campaign').click();
 await expect(page.locator('.royal-decree')).toBeVisible();
 expect(errors).toEqual([]);
});

test('all three royal panels fit at 320px and a touch amnesty returns a rebel to reserve',async({browser},info)=>{
 const context=await browser.newContext({viewport:{width:320,height:740},isMobile:true,hasTouch:true});
 try{
  const page=await context.newPage();
  await seed(page,{rebellion:{id:'outpost',site:'outpost',cause:'loyalty',left:3},succession:{contest:{site:'keep',left:3}}});
  for(const label of ['Throne','Succession','Civil war']){
   await button(page,label).tap();
   await expect(button(page,label)).toHaveAttribute('aria-pressed','true');
   const overflow=await page.locator('#scroll-panel').evaluate(el=>el.scrollWidth-el.clientWidth);
   expect(overflow,label).toBeLessThanOrEqual(2);
   await shot(page,info,'mobile-'+label.replace(' ','-'));
  }
  await button(page,'Offer amnesty · 70 gold').tap();
  const s=(await read(page)).campaign;
  expect(s.rebellion).toBeNull();expect(s.gold).toBe(430);
 }finally{await context.close();}
});
