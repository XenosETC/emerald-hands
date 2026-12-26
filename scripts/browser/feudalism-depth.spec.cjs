const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
async function ready(page){await page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);}
async function clickCanvas(page,x,y){const box=await page.locator('#game').boundingBox(),scale=Math.min(box.width/1200,box.height/640);await page.mouse.click(box.x+(box.width-1200*scale)/2+x*scale,box.y+(box.height-640*scale)/2+y*scale);}

test('focused battle commands retain native Space activation',async({page})=>{
  await page.clock.install();
  await page.addInitScript(()=>localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify({version:1,gold:140,level:1,wins:0,upgrade:0,weapon:'sword',weapons:['sword'],army:['spearman','spearman','archer'],armyXp:[0,0,0],owned:['home'],location:'hunt',journal:'Prepared first-battle input fixture.'})));
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await page.getByRole('button',{name:'Current destination',exact:true}).click();await page.getByRole('button',{name:'Enter forest encounter',exact:true}).click();
  const original=page.viewportSize();
  for(const size of [{width:844,height:390},{width:568,height:320},original]){
    await page.setViewportSize(size);
    const field=await page.locator('#game').boundingBox();
    const orders=await page.locator('#controls').boundingBox();
    expect(field.y+field.height).toBeLessThanOrEqual(orders.y+1);
    expect(orders.y+orders.height).toBeLessThanOrEqual(size.height);
  }
  await page.locator('#pause-battle').focus();await page.keyboard.press('Space');
  expect((await read(page)).paused).toBe(true);
  const frozen=(await read(page)).battle.time;await page.clock.runFor(1000);expect((await read(page)).battle.time).toBe(frozen);
  await page.locator('#pause-battle').focus();await page.keyboard.press('Space');expect((await read(page)).paused).toBe(false);
  await page.locator('#ability-q').focus();await page.keyboard.press('Space');expect((await read(page)).battle.q).toBeGreaterThan(0);
  await page.getByRole('button',{name:'3 / attack',exact:true}).click();
  await page.getByRole('button',{name:'2 / hold',exact:true}).focus();await page.keyboard.press('Space');expect((await read(page)).battle.order).toBe('hold');
});

test('cancelled world-map touch drag does not follow later mouse hovering',async({page})=>{
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await page.getByRole('button',{name:'World map',exact:true}).click();
  const box=await page.locator('#game').boundingBox();
  const start={x:box.x+box.width*.5,y:box.y+box.height*.6},end={x:start.x+70,y:start.y-30};
  const cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[end]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  const cancelled=(await read(page)).camera;
  await page.mouse.move(start.x-80,start.y+50);
  expect((await read(page)).camera).toEqual(cancelled);
});

test('fresh campaign completes a contract with earned preparation and reloads its reward',async({page},info)=>{
  test.setTimeout(120000);const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.setViewportSize({width:1440,height:900});await page.clock.install();
  await page.addInitScript(()=>localStorage.setItem('emerald-arcade-v1','preserve-other-arcade-progress'));
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  const townStart=(await read(page)).townHero.x;
  await page.locator('#game').focus();await page.keyboard.down('d');await page.clock.runFor(250);await page.keyboard.up('d');
  expect((await read(page)).townHero.x).toBeGreaterThan(townStart+20);
  const beforeShortcut=(await read(page)).townHero.x;
  await page.locator('#game').dispatchEvent('keydown',{key:'d',ctrlKey:true});await page.clock.runFor(250);
  expect((await read(page)).townHero.x).toBe(beforeShortcut);
  await page.getByRole('button',{name:'Quest board',exact:true}).click();await page.getByRole('button',{name:'Accept quest',exact:true}).click();
  expect((await read(page)).campaign.quests.briar).toBe('active');await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Barracks',exact:true}).click();await page.getByRole('button',{name:/^Recruit Reed Spearman/}).click();await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Forge',exact:true}).click();await page.getByRole('button',{name:'Strengthen weapons / 70 gold',exact:true}).click();await page.keyboard.press('Escape');
  expect((await read(page)).campaign.gold).toBe(35);
  await page.getByRole('button',{name:'World map',exact:true}).click();await page.getByRole('button',{name:'Overview',exact:true}).click();
  const map=await read(page),node=map.nodes.find(node=>node.id==='hunt');
  await clickCanvas(page,(node.x-map.camera.x)*map.camera.zoom+600,(node.y-map.camera.y)*map.camera.zoom+320);
  await page.getByRole('button',{name:'Travel to Briar Forest',exact:true}).click();await page.clock.runFor(4000);
  expect((await read(page)).campaign.location).toBe('hunt');
  await page.getByRole('button',{name:'Enter forest encounter',exact:true}).click();expect((await read(page)).battle.hero.damage).toBe(37);
  await page.locator('#inventory-toggle').click();const frozen=(await read(page)).battle.time;await page.clock.runFor(1000);expect((await read(page)).battle.time).toBe(frozen);await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'3 / attack',exact:true}).click();await page.keyboard.down('Space');
  for(let step=0;step<80&&(await read(page)).battle;step++){
    const snapshot=await read(page),hero=snapshot.battle.hero;
    const target=snapshot.battle.targets.sort((a,b)=>Math.hypot(a.x-hero.x,a.y-hero.y)-Math.hypot(b.x-hero.x,b.y-hero.y))[0];
    if(target)await clickCanvas(page,target.x,target.y-50);
    await page.keyboard.press('q');await page.keyboard.press('e');await page.clock.runFor(500);
  }
  await page.keyboard.up('Space');const result=await read(page);
  expect(result.report?.won).toBe(true);expect(result.campaign.quests.briar).toBe('ready');expect(result.campaign.gold).toBe(120);
  expect(result.campaign.inventory).toEqual(['jade','potion']);await page.screenshot({path:info.outputPath('fresh-briar-victory.png')});
  await page.getByRole('button',{name:'Return to Crownhaven',exact:true}).click();await page.clock.runFor(4000);
  await page.getByRole('button',{name:'Enter Crownhaven',exact:true}).click();await page.getByRole('button',{name:'Open quest board',exact:true}).click();
  await page.getByRole('button',{name:'Claim 45 gold',exact:true}).click();expect((await read(page)).campaign.gold).toBe(165);
  await page.keyboard.press('Escape');await page.reload();await ready(page);
  expect((await read(page)).campaign.quests.briar).toBe('completed');expect((await read(page)).campaign.gold).toBe(165);
  expect(await page.evaluate(()=>localStorage.getItem('emerald-arcade-v1'))).toBe('preserve-other-arcade-progress');
  await page.setViewportSize({width:390,height:844});await page.locator('#inventory-toggle').click();
  await expect(page.locator('#scroll-panel')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
  await page.screenshot({path:info.outputPath('phone-inventory-after-quest.png')});
  expect(errors).toEqual([]);
});
