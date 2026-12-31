const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
async function setup(page,briar){
  await page.clock.install();
  await page.addInitScript(briar=>{
    const key='pepe-feudalism-campaign-v1';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:1,gold:140,wins:0,level:1,upgrade:0,weapon:'sword',weapons:['sword'],
      army:Array(12).fill('guard'),armyXp:Array(12).fill(3),owned:['home'],
      location:'home',quests:{briar},journal:'On patrol'
    }));
  },briar);
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
}
async function tapMap(page,point,touch=false){
  const {camera}=await read(page),box=await page.locator('#game').boundingBox();
  const scale=Math.min(box.width/1200,box.height/640);
  const x=box.x+box.width/2+(point.x-camera.x)*camera.zoom*scale;
  const y=box.y+box.height/2+(point.y-camera.y)*camera.zoom*scale;
  if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
}
async function explore(page){
  await page.locator('#map-toggle').click();
  await page.locator('#explore').click();await page.clock.runFor(50);
}

test('patrol contact, evasion, manual movement and withdrawal leave the contract intact',async({page})=>{
  await setup(page,'active');
  await explore(page);
  const start=await read(page);
  expect(start.ford).toBeNull();
  await page.keyboard.down('w');await page.clock.runFor(250);await page.keyboard.up('w');
  expect((await read(page)).walk.y).toBeLessThan(start.walk.y-60);
  await page.locator('#quests-toggle').click();
  const frozen=(await read(page)).walk;
  await page.clock.runFor(500);
  expect((await read(page)).walk).toEqual(frozen);
  await page.keyboard.press('Escape');
  const meet=async()=>{
    const p=(await read(page)).walk.patrols[0];
    await tapMap(page,{x:p.x,y:p.y-20});
    await page.clock.runFor(2000);
    expect((await read(page)).contact).toBe(p.id);
  };
  await meet();
  await button(page,'Evade patrol').click();
  expect((await read(page)).walk.grace).toBeGreaterThan(0);
  await meet();
  await button(page,'Fight patrol').click();
  expect((await read(page)).battle.targets).toHaveLength(5);
  await button(page,'Withdraw').click();
  expect((await read(page)).report.gold).toBe(0);
  await button(page,'Return to Crownhaven').click();
  const end=await read(page);
  expect(end.campaign.quests.briar).toBe('active');
  expect(end.townMode).toBe(true);
  expect(end.walk).toBeNull();
});

test('turning in Briar reveals the ford and a real victory permanently opens the shortcut',async({page},info)=>{
  test.setTimeout(90000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1440,height:900});
  await setup(page,'ready');
  expect((await read(page)).ford).toBeNull();
  await button(page,'Quest board').click();
  await button(page,'Claim 45 gold').click();
  await expect(page.locator('#panel-body')).toContainText('Willow Ford revealed');
  await page.keyboard.press('Escape');await explore(page);
  await page.screenshot({path:info.outputPath('explore.png')});
  const {ford}=await read(page);
  await tapMap(page,ford);
  await page.clock.runFor(1300);
  await expect(page.locator('#panel-title')).toHaveText('Willow Ford');
  // Advance combat only through runFor. Capturing frames on a slow machine
  // must not consume Crown's dodge window.
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+2000));
  await button(page,'Fight for Willow Ford').click();
  const initial=(await read(page)).battle;
  expect(initial.environment).toBe('ford');
  expect(initial.targets[0].captain).toBe('Warden Reedlock');
  await page.clock.runFor(500);
  await page.screenshot({path:info.outputPath('ford.png')});
  expect((await read(page)).battle.allies.some((u,i)=>u.x!==initial.allies[i].x)).toBe(true);
  await page.clock.runFor(2100);
  expect((await read(page)).battle.volley).toBeTruthy();
  await page.screenshot({path:info.outputPath('volley.png')});
  await page.keyboard.down('s');await page.clock.runFor(900);await page.keyboard.up('s');
  expect((await read(page)).battle.hero.y).toBeGreaterThan(initial.hero.y+94);
  await page.clock.runFor(1000);
  expect((await read(page)).battle.hero.hp).toBe(initial.hero.hp);
  for(let i=0;i<30&&(await read(page)).battle;i++)await page.clock.runFor(1000);
  const result=await read(page);
  expect(result.report?.won).toBe(true);
  expect(result.ford.open).toBe(true);
  expect(result.campaign.owned).toEqual(['home']);
  expect(result.campaign.gold).toBe(270);
  await expect(page.locator('#battle-report')).toContainText('direct road');
  await button(page,'Dismiss report').click();
  await page.keyboard.press('f');
  expect((await read(page)).contact).toBeNull();
  await page.reload();await ready(page);
  expect((await read(page)).ford.open).toBe(true);
  await page.locator('#map-toggle').click();
  await page.locator('#destinations').selectOption('port');
  await button(page,'Inspect').click();
  await button(page,'Travel to Tideharbor').click();
  expect((await read(page)).travel.ids).toEqual(['home','port']);
  await page.clock.runFor(2000);
  expect((await read(page)).campaign.location).toBe('port');
  expect(errors).toEqual([]);
});

test.describe('touch exploration',()=>{
  test.use({hasTouch:true,viewport:{width:390,height:844}});
  test('touch controls stay reachable, including a walk into Mossford',async({page},info)=>{
    await setup(page,'completed');
    await explore(page);
    for(const [width,height] of [[390,844],[844,390],[568,320],[320,640]]){
      await page.setViewportSize({width,height});
      for(const id of ['#explore','#walk-ford','#visit-site','#follow']){
        await expect(page.locator(id)).toBeInViewport({ratio:.98});
        await page.locator(id).tap({trial:true,timeout:2000});
      }
      await page.screenshot({path:info.outputPath('map-'+width+'.png')});
    }
    await page.locator('#walk-ford').tap();
    await page.clock.runFor(1300);
    await button(page,'Leave crossing').tap();
    await page.locator('#explore').tap();
    await page.locator('#explore').tap();
    await tapMap(page,(await read(page)).nodes.find(n=>n.id==='mossford'),true);
    await page.clock.runFor(1400);
    expect((await read(page)).campaign.location).toBe('mossford');
    await button(page,'Enter Mossford').tap();
    expect((await read(page)).townMode).toBe(true);
  });
});
