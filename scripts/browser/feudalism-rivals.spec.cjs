const {test,expect}=require('@playwright/test');
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const shot=(page,info,name)=>page.screenshot({path:info.outputPath(name+'.png')});

async function openWars(page){
  await button(page,'War council').click();
  await button(page,'Border wars').click();
}

async function firstCastle(page){
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  await page.evaluate(()=>{
    const s=window.feudalismDiagnostics().campaign;
    // Exercise first-load migration of a kingdom from before the border wars.
    s.owned=['home','outpost'];
    delete s.rivals;
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
  });
  await page.reload();
  await ready(page);
  await openWars(page);
}

test('kingdoms conquer territory while Crown watches and keep it across reload',async({page},info)=>{
  await page.setViewportSize({width:1440,height:960});
  await firstCastle(page);
  const before=(await read(page)).campaign;
  expect(before.rivals.owners.wood).toBe('thornhold');
  await button(page,'Advance turn').click();
  await expect(button(page,'Aid Pale Host')).toBeEnabled();
  await expect(button(page,'Aid Briar Guard')).toBeEnabled();
  await shot(page,info,'border-wars');
  const first=(await read(page)).campaign.rivals;
  expect(first.battle).toMatchObject({attacker:'rimewall',defender:'thornhold',land:'wood',left:3});
  await page.reload();
  await ready(page);
  expect((await read(page)).campaign.rivals).toEqual(first);
  await openWars(page);
  for(let turn=0;turn<3;turn++)await button(page,'Advance turn').click();
  const after=(await read(page)).campaign;
  expect(after.rivals).toMatchObject({battle:null,round:1,owners:{wood:'rimewall',ridge:'rimewall'}});
  expect(after.owned).toEqual(before.owned);
  expect(after.gold).toBe(before.gold);
  await expect(page.locator('.border-records')).toContainText('Pale Host took Briar Weald');
  await shot(page,info,'border-dispatch');
  await page.reload();
  await ready(page);
  expect((await read(page)).campaign.rivals).toEqual(after.rivals);
});

test.describe('choosing a side on touch',()=>{
  test.use({hasTouch:true,viewport:{width:320,height:680}});
  test('withdrawing reverses the forecast, settles one clash and returns the volunteers',async({page},info)=>{
    await firstCastle(page);
    await button(page,'Advance turn').tap();
    const before=(await read(page)).campaign;
    expect(before.rivals.battle.attack).toBeGreaterThan(before.rivals.battle.defense);
    expect(await page.locator('#scroll-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBeTruthy();
    await shot(page,info,'border-wars-phone');
    await button(page,'Aid Pale Host').tap();
    expect((await read(page)).battle.border).toMatchObject({side:'rimewall',opponent:'thornhold',land:'wood'});
    await button(page,'Withdraw').tap();
    const {campaign}=await read(page);
    expect(campaign.rivals).toMatchObject({round:1,battle:null,owners:{wood:'thornhold'}});
    expect(campaign.rivals.log).toHaveLength(1);
    expect(campaign.diplomacy.rimewall.standing).toBe(before.diplomacy.rimewall.standing+10);
    expect(campaign.diplomacy.thornhold.standing).toBe(before.diplomacy.thornhold.standing-15);
    expect(campaign.army).toEqual(before.army);
    await page.reload();
    await ready(page);
    await openWars(page);
    await expect(button(page,'Aid Briar Guard')).toHaveCount(0);
    await expect(page.locator('.border-records')).toContainText('Crown intervened');
    expect((await read(page)).campaign.rivals).toEqual(campaign.rivals);
  });
});

test('selecting the contested camp lets Crown reverse the outcome without keeping volunteers',async({page},info)=>{
  test.setTimeout(85000);
  await page.clock.install();
  await page.setViewportSize({width:1440,height:960});
  await firstCastle(page);
  await page.evaluate(()=>{
    const s=window.feudalismDiagnostics().campaign;
    Object.assign(s,{level:6,wins:10,owned:['home','outpost','keep'],
      legends:['crescentsaber','wildscepter'],officers:['outpost','highpass','jadeforest','keep'],
      oaths:{outpost:5,highpass:5,jadeforest:5,keep:5},
      army:['spearman','archer','holyMage','shadowKnight',...Array(8).fill('guard')],
      armyOrigins:['elite-outpost','elite-highpass','elite-jadeforest','elite-keep',...Array(8).fill('sunspire')],
      armyXp:Array(12).fill(3)});
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
  });
  await page.reload();await ready(page);
  await openWars(page);
  await button(page,'Advance turn').click();
  await button(page,'Show battle').click();
  await page.clock.runFor(100);
  await shot(page,info,'border-camp');
  await button(page,'Overview').click();
  await page.clock.runFor(100);
  await shot(page,info,'border-map');
  const p=await page.evaluate(async()=>{
    const {LANDS}=await import('./rivalries.js');
    const {camera}=window.feudalismDiagnostics();
    const {x,y}=LANDS.wood;
    const r=document.querySelector('#game').getBoundingClientRect();
    const k=Math.min(r.width/1200,r.height/640)*camera.zoom;
    return [r.left+r.width/2+(x-camera.x)*k,r.top+r.height/2+(y-45-camera.y)*k];
  });
  await page.mouse.click(...p);
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1600));
  await button(page,'Aid Briar Guard').click();
  await page.clock.runFor(500);
  const {battle}=await read(page);
  expect(battle.allies.filter(u=>u.volunteer)).toHaveLength(3);
  expect(battle.allies.filter(u=>u.elite)).toHaveLength(4);
  await shot(page,info,'elite-army');
  for(let i=0;i<45&&(await read(page)).battle;i++)await page.clock.runFor(1000);
  const {report,campaign}=await read(page);
  expect(report.won).toBe(true);
  expect(campaign.rivals.owners.wood).toBe('thornhold');
  expect(campaign.diplomacy.thornhold.standing).toBe(30);
  expect(campaign.army.length+report.losses).toBe(12);
  expect(report.gold).toBe(85);
  await shot(page,info,'intervention');
});

test('an envoy opens an alternative to fighting and settlement saves the defending camp',async({page},info)=>{
  await page.setViewportSize({width:1400,height:1040});
  await firstCastle(page);
  await button(page,'Advance turn').click();
  await expect(button(page,'Mediate · 55 gold')).toBeDisabled();
  await button(page,'Treaties').click();
  await page.locator('[data-faction=rimewall] [data-proposal=envoy]').click();
  await button(page,'Border wars').click();
  await shot(page,info,'peace-conference');
  await button(page,'Mediate · 55 gold').click();
  const {campaign}=await read(page);
  expect(campaign.gold).toBe(60);
  expect(campaign.rivals.battle).toBeNull();
  expect(campaign.rivals.owners.wood).toBe('thornhold');
  expect(campaign.war.turn).toBe(2);
  expect(campaign.wins).toBe(0);
  expect(campaign.rivals.log.at(-1)).toContain('brokered peace');
  await page.reload();
  await ready(page);
  expect((await read(page)).campaign.rivals).toEqual(campaign.rivals);
});
