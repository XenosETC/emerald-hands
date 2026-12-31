const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const pause=async page=>page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1600));
const save=page=>page.evaluate(()=>localStorage.getItem('pepe-feudalism-campaign-v1'));

test('practice grants one G per battle and can loan the last weapon rank',async({page},info)=>{
  test.setTimeout(75000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.clock.install();
  await page.setViewportSize({width:1440,height:960});
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);await pause(page);
  const before=await save(page);
  await button(page,'Train a class').click();
  await button(page,'G · Ultimate').click();
  for(const [index,id] of ['vanguard','tideblade','warden'].entries()){
    await page.locator('.path-tabs button').nth(index).click();
    await page.locator('.try-ultimate').click();
    await ready(page);
    expect((await read(page)).battle.ultimate).toMatchObject({charge:100,id,spent:false});
    if(index===1)await page.locator('#ability-g').click();
    else await page.keyboard.press('g');
    await page.clock.runFor([515,295,1140][index]);
    const {battle}=await read(page);
    expect(battle.ultimate).toMatchObject({spent:true,charge:0});
    expect(battle.effects.some(e=>e.ultimateFx===id)).toBe(true);
    await page.screenshot({path:info.outputPath('ultimate-'+id+'.png')});
    await page.keyboard.press('p');await page.clock.runFor(300);
    expect((await read(page)).battle.effects).toEqual(battle.effects);
    await page.keyboard.press('p');
    await expect(page.locator('#ability-g')).toBeDisabled();
    await button(page,'End practice').click();
    await expect(page.locator('#description')).toContainText('Ultimate fired');
    expect(await save(page)).toBe(before);
  }
  await page.locator('[data-opponent="keep"]').click();
  await button(page,'Rank III').click();
  await button(page,'Phase III').click();
  await expect(page.locator('.trial-rules')).toContainText('Last Stand');
  await expect(page.locator('.path-kit')).toContainText('Worldtree Scepter');
  await page.screenshot({path:info.outputPath('ultimate-menu.png')});
  await page.locator('.try-ultimate').click();await ready(page);
  expect((await read(page)).battle.hero.mp).toBe(145);
  expect((await read(page)).crownArt.weaponRank).toBe(3);
  await page.clock.runFor(1850);
  const last=await read(page);
  expect(last.battle.commander).toMatchObject({stage:3,summoned:2,cast:{name:'Crownfall'}});
  expect(last.battle.targets.some(u=>u.summonId==='keep')).toBe(true);
  await page.screenshot({path:info.outputPath('last-stand.png')});
  await button(page,'End practice').click();
  expect(await save(page)).toBe(before);
  expect(errors).toEqual([]);
});

test('real Highpass campaign charges through combat and summons Frost Rangers',async({page},info)=>{
  test.setTimeout(60000);
  await page.clock.install();
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await page.evaluate(()=>{
    const player=window.feudalismDiagnostics().campaign;
    Object.assign(player,{level:6,wins:10,classId:'vanguard',branch:1,ascension:2,augment:1,location:'highpass',
      owned:['home','outpost'],inventory:['mana'],classLook:true,
      army:Array(12).fill('guard'),armyXp:Array(12).fill(3),armyOrigins:Array(12).fill('home')});
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(player));
  });
  await page.reload();await ready(page);await pause(page);
  await button(page,'Current destination').click();
  await button(page,'Explore the ruins').click();
  await page.clock.runFor(200);
  await page.keyboard.press('g');
  expect((await read(page)).battle.ultimate).toMatchObject({charge:0,spent:false});
  for(const key of ['x','v','t','q','e'])await page.keyboard.press(key);
  expect((await read(page)).battle.ultimate.charge).toBe(80);
  await page.clock.runFor(1480);
  await page.keyboard.down('s');await page.clock.runFor(800);await page.keyboard.up('s');
  await page.clock.runFor(850);
  expect((await read(page)).battle.ultimate.charge).toBe(100);
  await page.keyboard.press('g');
  expect((await read(page)).battle.ultimate.spent).toBe(true);
  let sawWave=false;
  for(let i=0;i<38;i++){
    await page.clock.runFor(450);
    const {battle}=await read(page);
    if(!battle)break;
    if(battle.commander.stage===2&&battle.targets.some(u=>u.summonName==='Frost Ranger')){
      expect(battle.commander.summoned).toBe(2);
      await page.screenshot({path:info.outputPath('frost-wave.png')});
      sawWave=true;break;
    }
  }
  expect(sawWave).toBe(true);
});

test('touch practice keeps the entire bar on screen and can cast G',async({browser},info)=>{
  test.setTimeout(65000);
  const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
  try{
    const page=await context.newPage();
    await page.clock.install();
    await page.goto('/pepe-feudalism/index.html');await ready(page);await pause(page);
    await button(page,'Train a class').tap();
    await button(page,'G · Ultimate').tap();
    await page.locator('[data-opponent="jadeforest"]').tap();
    await button(page,'Rank II').tap();
    await button(page,'Phase II').tap();
    await expect(button(page,'Phase III')).toHaveCount(0);
    await expect(page.locator('.path-kit')).toContainText('Embercrest Maul');
    await page.locator('.try-ultimate').tap();await ready(page);
    await page.clock.runFor(1550);
    const wave=await read(page);
    expect(wave.battle.commander.cast.name).toBe('Vine Cage');
    expect(wave.battle.targets.some(u=>u.summonName==='Thorn Keeper')).toBe(true);
    for(const [width,height] of [[320,640],[568,320],[844,390],[960,640],[1024,768],[1200,850],[390,844]]){
      await page.setViewportSize({width,height});
      await page.clock.runFor(40);
      const clipped=await page.locator('#controls button').evaluateAll(nodes=>nodes.filter(b=>{
        const r=b.getBoundingClientRect();
        return r.left< -1||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1||b.scrollWidth>b.clientWidth+2;
      }).map(b=>b.id||b.textContent));
      expect.soft(clipped,String(width)).toEqual([]);
      await page.screenshot({path:info.outputPath('g-'+width+'.png')});
    }
    await page.locator('#ability-g').tap();await page.clock.runFor(580);
    expect((await read(page)).battle.ultimate.spent).toBe(true);
  }finally{await context.close();}
});
