const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const saved=page=>page.evaluate(()=>localStorage.getItem('pepe-feudalism-campaign-v1'));
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
async function training(page,late=false){
  await page.clock.install();
  if(late)await page.addInitScript(()=>{
    const key='pepe-feudalism-campaign-v1';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:1,gold:140,level:6,wins:10,upgrade:0,weapon:'sword',weapons:['sword'],
      owned:['home'],location:'home',army:['spearman','archer'],armyXp:[0,0],
      classId:'vanguard',branch:1,journal:'Ready'
    }));
  });
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  await button(page,late?'Class training':'Train a class').click();
  await button(page,'V · Ascension').click();
}

test('both V branches, their previews and active casts are usable before training',async({page},info)=>{
  test.setTimeout(65000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1440,height:930});
  await training(page);
  const original=await saved(page);
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+2000));
  await expect(page.locator('.learn-v')).toBeDisabled();
  const names=['Meteor Hammer','Iron Bastion','Storm Surge','Echo Step','Sunburst','Sacred Grove'];
  for(const [i,name] of names.entries()){
    if(i%2===0)await page.locator('.path-tabs button').nth(i/2).click();
    await page.locator('.ascension-nodes button').nth(i%2).click();
    await expect(page.locator('.ascension-tree .path-detail strong')).toContainText(name);
    await page.clock.runFor(240);
    if(!i)await page.screenshot({path:info.outputPath('trial-menu.png')});
    await page.locator('.try-v').nth(i%2).click();
    await ready(page);
    const {battle}=await read(page);
    expect(battle.loadout.v).toMatchObject({name,augment:i%2+1});
    await page.keyboard.press('v');await page.clock.runFor(240);
    const d=await read(page);
    expect(d.battle.v,name).toBeGreaterThan(0);
    expect(d.battle.effects.some(e=>e.classFx===9+i),name).toBe(true);
    await page.screenshot({path:info.outputPath('cast-'+i+'.png')});
    await button(page,'End practice').click();
    await expect(page.locator('#description')).toContainText('1/3');
    expect(await saved(page)).toEqual(original);
  }
  expect(errors).toEqual([]);
});

test('trained V and augment survive reload and changing V only resets that augment',async({page},info)=>{
  await page.setViewportSize({width:1400,height:940});
  await training(page,true);
  await page.locator('.learn-v').click();
  await page.locator('[data-augment="2"]').click();
  await page.reload();await ready(page);
  expect((await read(page)).campaign).toMatchObject({level:6,ascension:1,branch:1,augment:2});
  await button(page,'Class training').click();
  await button(page,'V · Ascension').click();
  await expect(page.locator('[data-augment="2"]')).toHaveAttribute('aria-pressed','true');
  await page.locator('.ascension-nodes button').last().click();
  await page.locator('.learn-v').click();
  expect((await read(page)).campaign).toMatchObject({ascension:2,branch:1,augment:0});
  await page.locator('[data-augment="1"]').click();
  await expect(page.locator('.v-note')).toContainText('Rampart active');
  await page.locator('[data-opponent="keep"]').click();
  await page.screenshot({path:info.outputPath('trained-v.png')});
  const before=await saved(page);
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1300));
  await page.locator('.try-v').last().click();
  await ready(page);
  await page.clock.runFor(1750);
  const initial=await read(page);
  expect(initial.battle.commander.cast.name).toBe('Shadow Cross');
  expect(initial.crownArt.relics).toMatchObject({weapon:'forgehammer',shield:'furnaceshield'});
  expect(initial.battle.loadout.v.augment).toBe(2);
  await page.locator('#ability-v').click();
  await page.clock.runFor(240);
  expect((await read(page)).battle.v).toBeGreaterThan(0);
  await page.screenshot({path:info.outputPath('ashfang-trial.png')});
  await page.clock.runFor(1500);
  expect((await read(page)).battle.commander.record.blocks).toBe(1);
  await button(page,'End practice').click();
  await expect(page.locator('#description')).toContainText('1 blocked');
  expect(await saved(page)).toBe(before);
  expect((await read(page)).crownArt.relics).toBeNull();
});

test('commander trials and V controls fit touch viewports',async({browser},info)=>{
  test.setTimeout(75000);
  const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  try{
    const page=await context.newPage();
    await training(page);
    await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1200));
    const before=await saved(page);
    for(const [width,height,id] of [[390,844,'highpass'],[568,320,'jadeforest'],[320,640,'outpost'],[844,390,'keep'],[1024,768,'highpass']]){
      await page.setViewportSize({width,height});
      await page.locator('.ascension-nodes button').last().tap();
      await page.locator('[data-opponent="'+id+'"]').tap();
      await expect(page.locator('[data-opponent="'+id+'"]')).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('.path-kit')).toContainText('Heartforge Maul');
      await page.screenshot({path:info.outputPath('select-'+width+'.png')});
      await page.locator('.try-v').first().tap();
      await ready(page);await page.clock.runFor(1680);
      expect((await read(page)).battle.commander.id).toBe(id);
      await page.screenshot({path:info.outputPath('trial-'+width+'.png')});
      const clipped=await page.locator('#controls button').evaluateAll(nodes=>nodes.filter(n=>{
        const rect=n.getBoundingClientRect();
        return rect.left< -1||rect.right>innerWidth+1||rect.bottom>innerHeight+1||rect.top<0;
      }).map(n=>n.id||n.innerText));
      expect.soft(clipped,String(width)).toEqual([]);
      if(height>width){
        await expect(page.locator('.walk-prompt')).toHaveAttribute('data-tone','danger');
        await button(page,'Step down').tap();
        await page.clock.runFor(900);
        await expect(page.locator('.walk-prompt')).toHaveAttribute('data-tone','safe');
        await page.clock.runFor(700);
        expect((await read(page)).battle.commander.record.dodges).toBe(1);
      }
      await page.locator('#ability-v').tap();await page.clock.runFor(200);
      expect((await read(page)).battle.v).toBeGreaterThan(0);
      await button(page,'End practice').tap();
      expect(await saved(page)).toBe(before);
    }
  }finally{await context.close();}
});

test('a Warden carries the full set and a trained augment into a campaign battle',async({page},info)=>{
  await page.clock.install();
  await page.setViewportSize({width:1366,height:840});
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  await page.evaluate(()=>{
    const player=window.feudalismDiagnostics().campaign;
    const set=['wildscepter','heartleaf'];
    Object.assign(player,{classId:'warden',level:6,wins:10,branch:1,ascension:2,augment:2,
      legends:set,relics:set,inventory:['mana'],location:'hunt'});
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(player));
  });
  await page.reload();await ready(page);
  await page.locator('#character-toggle').click();
  await expect(page.locator('.set-active')).toContainText('The Evergreen Court');
  await expect(page.locator('#panel-body')).toContainText('125 MP');
  await expect(page.locator('#panel-body')).toContainText('Wellspring');
  await page.locator('#close-scroll').click();
  await button(page,'Current destination').click();
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1200));
  await button(page,'Enter forest encounter').click();
  await page.clock.runFor(150);
  const d=await read(page);
  expect(d.battle.hero).toMatchObject({hp:420,mp:125});
  expect(d.battle.practice).toBe(false);
  expect(d.battle.loadout.v).toMatchObject({id:'sacredGrove',augment:2});
  await page.keyboard.press('v');
  await page.clock.runFor(240);
  expect((await read(page)).battle.v).toBeGreaterThan(10);
  await page.screenshot({path:info.outputPath('warden-campaign.png')});
  await page.keyboard.press('t');await page.clock.runFor(70);
  await expect(page.locator('#mp-text')).toHaveText('MP 125/125');
  expect((await read(page)).campaign.inventory).toEqual([]);
});
