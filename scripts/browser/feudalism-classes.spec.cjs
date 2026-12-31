const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const button=(page,name)=>page.getByRole('button',{name,exact:true});
async function ready(page){
  await page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
}
async function enter(page,id,branch,mastery){
  await button(page,'Train a class').click();
  await page.locator('.path-tabs button').filter({hasText:new RegExp(id,'i')}).click();
  await page.locator('[data-train="'+id+'"]').click();
  await page.locator('[data-branch="'+branch+'"]').click();
  await page.locator('[data-mastery="'+mastery+'"]').click();
}
async function battle(page){
  await page.locator('#map-toggle').click();
  await page.locator('#destinations').selectOption('hunt');
  await button(page,'Inspect').click();
  await button(page,'Travel to Briar Forest').click();
  await page.clock.runFor(1600);
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+2000));
  await button(page,'Enter forest encounter').click();
  await page.clock.runFor(100);
}

for(const [id,branch,mastery,icon] of [['warden',2,2,6],['tideblade',1,1,3],['vanguard',1,2,0]]){
  test(id+' training persists, class skills animate and pause with combat',async({page},info)=>{
    test.setTimeout(60000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.clock.install();
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/pepe-feudalism/index.html');
    await ready(page);
    await page.evaluate(()=>{
      const state=window.feudalismDiagnostics().campaign;
      state.wins=4;state.level=3;state.inventory=['mana','potion'];
      localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(state));
    });
    await page.reload();await ready(page);
    await enter(page,id,branch,mastery);
    await expect(page.locator('.path-hero[data-loaded]')).toBeVisible();
    await page.locator('.path-forks button').nth(branch-1).click();
    await page.clock.runFor(330);
    await page.screenshot({path:info.outputPath(id+'-tree.png')});
    await page.reload();await ready(page);
    const before=(await read(page)).campaign;
    expect(before).toMatchObject({classId:id,branch,mastery,gold:140,spentPoints:0,weapon:'sword'});
    await battle(page);
    expect((await read(page)).battle.loadout[mastery===1?'z':'x'].upgraded).toBe(true);
    await page.keyboard.press('z');
    expect((await read(page)).battle.hero.mp).toBe(100);
    await page.keyboard.down('d');
    for(let i=0;i<32;i++){
      await page.clock.runFor(120);
      if(!/Move within/.test(await page.locator('#ability-z').getAttribute('title')))break;
    }
    await page.keyboard.up('d');
    await page.keyboard.press('z');await page.clock.runFor(160);
    const active=(await read(page)).battle;
    expect(active.z).toBeGreaterThan(0);
    expect(active.effects.some(e=>e.classFx===icon)).toBe(true);
    await page.screenshot({path:info.outputPath(id+'-cast.png')});
    await page.keyboard.press('p');
    await page.clock.runFor(500);
    expect((await read(page)).battle.effects).toEqual(active.effects);
    await page.keyboard.press('p');await page.clock.runFor(120);
    await page.locator('#ability-x').click();
    await page.clock.runFor(240);
    const second=(await read(page)).battle;
    expect(second.effects.some(e=>e.classFx===icon+branch)).toBe(true);
    expect(second.x).toBeGreaterThan(0);
    expect(second.hero.mp).toBeLessThan(active.hero.mp);
    await page.screenshot({path:info.outputPath(id+'-branch.png')});
    await page.locator('#character-toggle').click();
    await page.locator('#actions').getByRole('button',{name:/Class training/}).click();
    await page.locator('.path-tabs button').nth(id==='warden'?0:2).click();
    await expect(page.locator('[data-train]')).toBeDisabled();
    expect((await read(page)).campaign.classId).toBe(id);
    expect(errors).toEqual([]);
  });
}

test('the full skill bar fits landscape and portrait at small sizes',async({page},info)=>{
  await page.clock.install();
  await page.addInitScript(()=>localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify({
    version:1,location:'ruins',gold:30,army:['archer'],upgrade:0,level:3,wins:4,
    owned:['home'],journal:'Bar check',weapon:'sword',classId:'tideblade',branch:1,mastery:1,
    quests:{relic:'active'}
  })));
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await button(page,'Current destination').click();
  await button(page,'Explore the ruins').click();
  await page.clock.runFor(30);
  await page.keyboard.press('p');
  for(const [width,height] of [[1366,768],[1024,768],[844,390],[710,355],[568,320],[390,844],[320,640]]){
    await page.setViewportSize({width,height});
    await page.screenshot({path:info.outputPath('bar-'+width+'.png')});
    const layout=await page.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const bar=rect('#controls'),game=rect('#game');
      return {layout:bar.top>=game.bottom-1&&bar.bottom<=innerHeight+1,
        offscreen:[...document.querySelectorAll('#controls button')].filter(el=>{
          const b=el.getBoundingClientRect();
          return b.left<0||b.right>innerWidth+1||b.bottom>innerHeight+1||b.width<1;
        }).map(el=>el.id||el.textContent)};
    });
    expect(layout,'Viewport '+width).toEqual({layout:true,offscreen:[]});
  }
});

test('all six sparring choices loan equipment and potions without touching the campaign',async({page},info)=>{
  test.setTimeout(70000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install();
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1500));
  const saved=()=>page.evaluate(()=>localStorage.getItem('pepe-feudalism-campaign-v1'));
  const campaign=(await read(page)).campaign,previous=await saved();
  await button(page,'Train a class').click();
  for(const id of ['warden','tideblade','vanguard']){
    await page.locator('.path-tabs button').filter({hasText:new RegExp(id,'i')}).click();
    for(let i=0;i<2;i++){
      await page.locator('.practice-choices button').nth(i).click();
      await ready(page);
      expect((await read(page)).battle.practice).toBe(true);
      await page.keyboard.press('z');
      await page.clock.runFor(300);
      if(id==='warden'&&!i)await page.clock.runFor(1100);
      await page.keyboard.press('x');await page.clock.runFor(240);
      const d=await read(page);
      expect(d.battle.loadout.id).toBe(id);
      expect(d.battle.x,id+' branch '+i).toBeGreaterThan(0);
      expect(d.battle.z).toBeGreaterThan(0);
      await page.screenshot({path:info.outputPath('practice-'+id+'-'+i+'.png')});
      await page.keyboard.press('t');
      expect((await read(page)).battle.hero.mp).toBe(100);
      await button(page,'End practice').click();
      await expect(page.locator('#description')).toContainText('2/2');
      expect((await read(page)).campaign).toEqual(campaign);
      expect(await saved()).toBe(previous);
    }
  }
  // A real completed spar must also leave progress untouched.
  await page.locator('.practice-choices button').first().click();
  await page.clock.runFor(500);await page.keyboard.press('z');await page.keyboard.press('x');
  for(let i=0;i<35&&(await read(page)).battle;i++)await page.clock.runFor(1000);
  expect((await read(page)).battle).toBeNull();
  await expect(page.locator('#description')).toContainText('Campaign unchanged');
  expect(await saved()).toBe(previous);
  expect((await read(page)).campaign).toEqual(campaign);
  expect(errors).toEqual([]);
});

test('a class outfit is optional, persists through reload, and keeps real stats and gear',async({page},info)=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await button(page,'Train a class').click();
  await page.locator('[data-train="vanguard"]').click();
  const start=await read(page);
  await button(page,'Wear class outfit').click();await ready(page);
  await page.reload();await ready(page);
  const dressed=await read(page);
  expect(dressed.campaign).toEqual({...start.campaign,classLook:true});
  expect(dressed.crownArt.source).toContain('worn-basalt');
  await page.screenshot({path:info.outputPath('outfit-town.png')});
  await button(page,'Class training').click();
  await button(page,'Show equipped gear').click();await ready(page);
  expect((await read(page)).crownArt.source).toBe(start.crownArt.source);
});
