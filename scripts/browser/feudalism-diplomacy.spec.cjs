const {test,expect}=require('@playwright/test');
const campaign=page=>page.evaluate(()=>window.feudalismDiagnostics().campaign);
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const offer=(page,site,action)=>page.locator('[data-faction="'+site+'"] [data-proposal="'+action+'"]');

async function seed(page,forts){
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await page.evaluate(forts=>{
    const state=window.feudalismDiagnostics().campaign;
    Object.assign(state,{gold:300,owned:['home',...forts],claims:forts});
    delete state.diplomacy;
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(state));
  },forts);
  await page.reload();await ready(page);
}

test('an envoy, truce and alliance use real gold, survive reload and can be repudiated',async({page},info)=>{
  await page.setViewportSize({width:1440,height:960});
  await seed(page,['outpost']);
  await button(page,'War council').click();
  await button(page,'Treaties').click();
  await expect(page.locator('.treaty-grid article')).toHaveCount(4);
  await offer(page,'outpost','truce').click();
  await offer(page,'outpost','envoy').click();
  await expect(offer(page,'thornhold','envoy')).toBeDisabled();
  await expect(offer(page,'outpost','alliance')).toBeDisabled();
  expect((await campaign(page)).gold).toBe(235);
  await button(page,'Fronts').click();
  await button(page,'Advance turn').click();
  await button(page,'Treaties').click();
  await offer(page,'outpost','envoy').click();
  await offer(page,'outpost','alliance').click();
  await expect(page.locator('#description')).toContainText('Allied with Iron Herons');
  await page.screenshot({path:info.outputPath('treaties.png')});
  await page.reload();await ready(page);
  const s=await campaign(page);
  expect(s.gold).toBe(145);
  expect(s.diplomacy.outpost).toMatchObject({pact:'alliance',turns:8,standing:40});
  expect(s.diplomacy.thornhold.standing).toBe(-15);
  await button(page,'War council').click();
  await button(page,'Treaties').click();
  await expect(offer(page,'rimewall','envoy')).toBeDisabled();
  await offer(page,'outpost','break').click();
  const after=await campaign(page);
  expect(after.gold).toBe(s.gold);
  expect(after.diplomacy.outpost).toMatchObject({pact:null,turns:0,standing:10});
});

test.describe('Treaties on touch',()=>{
  test.use({hasTouch:true,viewport:{width:320,height:680}});
  test('covering all held forts blocks invasions through the final treaty turn',async({page},info)=>{
    const forts=['outpost','thornhold'];
    await seed(page,forts);
    await button(page,'War council').tap();
    await button(page,'Treaties').tap();
    for(const site of forts)await offer(page,site,'truce').tap();
    expect((await campaign(page)).gold).toBe(220);
    expect(await page.locator('#scroll-panel,.treaty-grid article').evaluateAll(nodes=>
      nodes.length===5&&nodes.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
    await page.screenshot({path:info.outputPath('treaties-phone.png')});
    await button(page,'Fronts').tap();
    for(let i=1;i<=4;i++){
      await button(page,'Advance turn').tap();
      const s=await campaign(page);
      expect(s.war.turn).toBe(i);
      expect(s.war.threat).toBeNull();
      for(const site of forts)expect(s.diplomacy[site].turns).toBe(4-i);
    }
    for(let i=0;i<2&&!(await campaign(page)).war.threat;i++)await button(page,'Advance turn').tap();
    const site=(await campaign(page)).war.threat?.site;
    expect(forts).toContain(site);
    await button(page,'Treaties').tap();
    await expect(offer(page,site,'truce')).toBeDisabled();
    await expect(offer(page,site,'truce')).toContainText('Resolve the invasion');
  });
});

test('a real treaty sends two allied volunteers to the second gate wave',async({page},info)=>{
 test.setTimeout(65000);
 await page.clock.install();
 await seed(page,['outpost']);
 await button(page,'War council').click();
 await button(page,'Treaties').click();
 await offer(page,'thornhold','truce').click();
 await offer(page,'thornhold','envoy').click();
 await button(page,'Fronts').click();
 await button(page,'Advance turn').click();
 await button(page,'Treaties').click();
 await offer(page,'thornhold','envoy').click();
 await offer(page,'thornhold','alliance').click();
 await expect(page.locator('[data-faction=thornhold] .council-receipt')).toContainText('alliance');
 await button(page,'Fronts').click();
 await button(page,'Advance turn').click();
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1700));
 await button(page,'Defend Reedwatch').click();
 const allies=()=>page.evaluate(()=>window.feudalismDiagnostics().battle?.allies.filter(u=>u.volunteer));
 expect(await allies()).toHaveLength(0);
 const ram=await page.evaluate(()=>{
   const {battle}=window.feudalismDiagnostics();
   const {x,y}=battle.defense.ram,r=document.querySelector('#game').getBoundingClientRect();
   const k=Math.min(r.width/1200,r.height/640);
   return {x:r.left+r.width/2+(x-600)*k,y:r.top+r.height/2+(y-378)*k,ally:battle.defense.relief};
 });
 expect(ram.ally).toBe('thornhold');
 await page.mouse.click(ram.x,ram.y);
 for(let i=0;i<65;i++){
   const squad=await allies();
   if(!squad||squad.length)break;
   if(i===7||i===20)await page.keyboard.press('q');
   if(i===10)await page.keyboard.press('e');
   await page.clock.runFor(600);
 }
 expect((await allies()).map(u=>u.origin)).toEqual(['thornhold','thornhold']);
 await page.screenshot({path:info.outputPath('relief.png')});
 await button(page,'Withdraw').click();
 expect((await campaign(page)).armyOrigins).not.toContain('thornhold');
 expect((await campaign(page)).diplomacy.thornhold.turns).toBe(6);
});
