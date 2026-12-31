const {test,expect}=require('@playwright/test');

test.use({hasTouch:true,viewport:{width:390,height:844}});
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});

test('phone shop, potion controls and saved counts survive a real Briar battle',async({page})=>{
  test.setTimeout(75000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install();
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  await page.locator('#inventory-toggle').tap();
  await button(page,'Battle loot').tap();
  const shop=page.locator('.potion-stocks');
  await expect(shop).toContainText('Town supplies');
  expect(await page.locator('#scroll-panel').evaluate(p=>p.scrollWidth<=p.clientWidth)).toBe(true);
  const stock=await shop.locator('canvas').evaluateAll(icons=>icons.map(canvas=>{
    const {width,height}=canvas;
    const pixels=canvas.getContext('2d').getImageData(0,0,width,height).data;
    let painted=0,edge=0;
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]>40){
      const x=((i-3)/4)%width,y=Math.floor(i/(4*width));
      painted++;
      if(!x||!y||x===width-1||y===height-1)edge++;
    }
    return {painted,edge};
  }));
  expect(stock).toHaveLength(2);
  for(const icon of stock){
    expect(icon.painted).toBeGreaterThan(1000);
    expect(icon.edge).toBe(0);
  }
  for(const name of ['healing','mana']){
    const buy=button(page,'Buy '+name+' draught / 25 gold');
    await buy.tap();
    await buy.tap();
  }
  expect((await read(page)).campaign.gold).toBe(40);
  expect((await read(page)).campaign.inventory).toEqual(['potion','potion','mana','mana']);
  await page.locator('#close-scroll').tap();
  await page.locator('#map-toggle').tap();
  await page.locator('#destinations').selectOption('hunt');
  await button(page,'Inspect').tap();
  await button(page,'Travel to Briar Forest').tap();
  await page.clock.runFor(2000);

  // Keep regen and enemy attacks independent of the time Playwright takes to tap.
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+2000));
  await button(page,'Enter forest encounter').tap();
  await button(page,'2 / hold').tap();
  await page.clock.runFor(50);
  const heal=page.locator('#quick-heal'),mana=page.locator('#quick-mana');
  for(const control of [heal,mana]){
    await expect(control).toBeDisabled();
    await expect(control).toBeInViewport({ratio:.98});
  }
  await page.locator('#ability-q').tap();
  await page.clock.runFor(50);
  expect((await read(page)).battle.hero.mp).toBeLessThan(100);
  await mana.tap();
  expect((await read(page)).battle.hero.mp).toBe(100);
  await page.locator('#ability-e').tap();
  await page.clock.runFor(50);
  await page.locator('#game').focus();
  await page.keyboard.press('t');
  expect((await read(page)).battle.hero.mp).toBe(100);
  expect((await read(page)).campaign.inventory).toEqual(['potion','potion']);

  for(const method of ['touch','keyboard']){
    let hero=(await read(page)).battle.hero;
    for(let i=0;i<24&&hero.hp===hero.max;i++){
      await page.clock.runFor(500);
      hero=(await read(page)).battle.hero;
    }
    expect(hero.hp).toBeLessThan(hero.max);
    if(method==='touch')await heal.tap();
    else{
      await page.locator('#game').focus();
      await page.keyboard.press('r');
    }
    expect((await read(page)).battle.hero.hp).toBe(Math.min(hero.max,hero.hp+80));
  }
  expect((await read(page)).campaign.inventory).toEqual([]);
  await page.clock.resume();
  await page.reload();
  await ready(page);
  const {campaign}=await read(page);
  expect(campaign.inventory).toEqual([]);
  expect(campaign.gold).toBe(40);
  expect(campaign.location).toBe('hunt');
  expect(errors).toEqual([]);
});
