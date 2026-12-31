const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const snap=(page,info,name)=>page.screenshot({path:info.outputPath(name+'.png')});
async function seed(page,location){
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  await page.evaluate(location=>{
    const s=window.feudalismDiagnostics().campaign;
    Object.assign(s,{classId:'warden',classLook:true,branch:2,level:7,wins:12,location,
      owned:['home','outpost'],legends:['forgehammer','wildscepter'],relics:['wildscepter'],
      mantles:['wardenMantle'],mantleWins:{wardenMantle:5},weaponWins:{wildscepter:5},
      officers:['outpost'],officer:'outpost',gold:600,
      army:[...Array(10).fill('guard'),'archer','holyMage','archer','guard','archer'],
      armyXp:Array(15).fill(3),armyOrigins:Array(15).fill('sunspire')});
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
  },location);
  await page.reload();await ready(page);
}

test('War council previews all four castles and routes Crown from town on a phone',async({page},info)=>{
  await page.setViewportSize({width:360,height:740});
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  await snap(page,info,'phone-town');
  await button(page,'War council').click();
  await expect(page.locator('[data-fort]')).toHaveCount(4);
  await expect(page.locator('[data-fort=keep]')).toContainText('Take Reedwatch');
  await snap(page,info,'phone-council');
  for(const width of [320,390,700,960,1440]){
    await page.setViewportSize({width,height:width>700?920:720});
    expect(await page.locator('#scroll-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
  }
  await snap(page,info,'council');
  await button(page,'Scout Rimewall').click();
  await expect(button(page,'Travel to Rimewall')).toBeVisible();
  await expect(page.locator('#panel-body')).toContainText('Sir Hailstone');
  await button(page,'Close scroll').click();
  await button(page,'Overview').click();
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await snap(page,info,'roads');
});

for(const [id,name,captain] of [['rimewall','Rimewall','Sir Hailstone'],['thornhold','Thornhold','Lady Bramble']]){
  test(name+' siege, courtyard, capture and garrison persist through reload',async({page},info)=>{
    test.setTimeout(70000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.setViewportSize({width:1440,height:920});
    await page.clock.install();
    await seed(page,id);
    await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1400));
    await button(page,'Current destination').click();
    await button(page,'Attack '+name).click();
    await page.clock.runFor(1600);
    let {battle}=await read(page);
    expect(battle.siege.cast).toBeTruthy();
    expect(battle.targets.map(u=>u.structure)).toEqual(['gatehouse','ballista']);
    await snap(page,info,id+'-gate');
    await page.keyboard.press('p');
    await page.clock.runFor(300);
    expect((await read(page)).battle.time).toBe(battle.time);
    await page.keyboard.press('p');
    for(let i=0;i<25&&battle?.siege;i++){
      await page.clock.runFor(500);
      battle=(await read(page)).battle;
    }
    expect(battle.breach).toBeTruthy();
    expect(battle.targets.some(t=>t.captain===captain)).toBe(true);
    await page.clock.runFor(1250);
    await snap(page,info,id+'-court');
    for(let i=0;i<40&&(await read(page)).battle;i++)await page.clock.runFor(1000);
    const {report,campaign}=await read(page);
    expect(report.won).toBe(true);
    expect(report.conquest).toContain(name+' captured');
    await snap(page,info,id+'-capture');
    await page.clock.resume();await page.reload();await ready(page);
    expect((await read(page)).campaign.owned).toContain(id);
    await button(page,'War council').click();
    await button(page,'Station at '+name).click();
    const card=page.locator('[data-fort='+id+']');
    await card.getByRole('button',{name:/Tribute/}).click();
    await expect(card).toContainText('20 gold per victory');
    await snap(page,info,id+'-garrison');
    await page.reload();await ready(page);
    const saved=(await read(page)).campaign;
    expect(saved.army.length).toBe(campaign.army.length-1);
    expect(saved.garrison[id]).toMatchObject({role:'tax',xp:3,origin:'sunspire'});
    await button(page,'War council').click();
    await button(page,'Recall soldier').click();
    expect((await read(page)).campaign.army).toEqual(campaign.army);
    expect(errors).toEqual([]);
  });
}

test.describe('siege drills on touch',()=>{
  test.use({hasTouch:true,viewport:{width:390,height:844}});
  test('a level one Crown can try a borrowed endgame army and leave intact',async({page},info)=>{
    test.setTimeout(50000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install();
    await page.goto('/pepe-feudalism/index.html');await ready(page);
    const before=(await read(page)).campaign;
    await button(page,'War council').tap();await button(page,'Siege drills').tap();
    await page.getByLabel('Fortress',{exact:true}).selectOption('keep');
    await page.getByLabel('Crown’s class',{exact:true}).selectOption('tideblade');
    await page.getByLabel('Commander',{exact:true}).selectOption('outpost');
    await page.getByLabel('Regiment',{exact:true}).selectOption('sunspire');
    await expect(page.locator('.drill-panel')).toContainText('+25% charge');
    await expect(page.locator('select[aria-label="Commander"] option[value="keep"]')).toHaveJSProperty('disabled',true);
    for(const width of [320,390,700,1440]){
      await page.setViewportSize({width,height:width>700?920:740});
      expect(await page.locator('#scroll-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
    }
    await snap(page,info,'drills');
    await page.setViewportSize({width:390,height:844});
    await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1900));
    await button(page,'Start siege drill').tap();
    await page.clock.runFor(1700);
    const {battle,crownArt}=await read(page);
    expect(battle.practice).toBe(true);
    expect(crownArt.mantle.name).toBe('Tempest Mantle');
    expect(battle.siege.cast.type).toBe('salvo');
    await snap(page,info,'phone-cinder');
    await button(page,'Step right').tap();
    await page.clock.runFor(1460);
    expect((await read(page)).battle.officer.casts).toBeGreaterThan(0);
    await button(page,'End practice').tap();
    expect((await read(page)).campaign).toEqual(before);
    await expect(page.locator('.drill-result')).toContainText('Campaign unchanged');
    await page.clock.resume();
    await page.reload();await ready(page);
    expect((await read(page)).campaign).toEqual(before);
    expect(errors).toEqual([]);
  });
});
