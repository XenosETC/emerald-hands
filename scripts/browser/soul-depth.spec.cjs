const { test, expect } = require('@playwright/test');
test.use({ hasTouch: true });
const get=page=>page.evaluate(()=>window.__soulTest());
async function open(page,size,checkpoint){
  await page.setViewportSize(size);
  await page.clock.install({time:new Date('2026-12-11T12:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-11T12:00:01Z'));
  if(checkpoint)await page.addInitScript(value=>{if(!sessionStorage.getItem('soul-fixture')){localStorage.setItem('pepe-soul-world-v1',JSON.stringify(value));sessionStorage.setItem('soul-fixture','1');}},checkpoint);
  await page.route('**/pepe-soul-world/game.js?*',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+'\nwindow.__soulTest=()=>({player:{...state.player},enemies:state.enemies.map(e=>({...e})),drops:state.drops.map(d=>({...d})),dead:state.dead,world:state.world,zone:state.zone,checkpoint:snapshot(state),journalOpen,paused});'});
  });
  await page.goto('/pepe-soul-world/index.html');await expect(page.locator('#begin')).toBeEnabled({timeout:30000});
  await page.locator('#begin').tap();await page.clock.runFor(150);
}
const lateGuardian={version:2,xp:600,oath:true,training:3,seals:['frozen','crimson','void'],complete:true,world:'frozen',zone:'arena',approachCleared:[1,2,3,5,6,7],x:1750};

for(const size of [{width:320,height:568},{width:844,height:390}]){
  test(`combat HUD keeps guardian and Domain readouts separate at ${size.width}px`,async({page},info)=>{
    await open(page,size,lateGuardian);await page.locator('[data-key="KeyF"]').tap();await page.clock.runFor(1350);
    const boxes=await page.evaluate(()=>Object.fromEntries(['.hud','.quest-strip','#toast','#combat-readout','.domain-cast','.domain-action','.warp-status'].map(selector=>{
      const el=document.querySelector(selector),r=el.getBoundingClientRect();
      return[selector,{x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height,visible:!!r.width&&!!r.height&&getComputedStyle(el).visibility!=='hidden'}];
    })));
    const overlap=(a,b)=>a.visible&&b.visible?Math.max(0,Math.min(a.right,b.right)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)):0;
    console.log('Soul HUD '+size.width+' '+JSON.stringify(boxes));
    for(const selector of ['.hud','.quest-strip','#toast'])expect(overlap(boxes['#combat-readout'],boxes[selector]),selector+' obscures the guardian meter').toBe(0);
    expect(overlap(boxes['#combat-readout'],boxes['.domain-cast']),'guardian meter obscures the cast meter').toBe(0);
    for(const selector of ['.domain-action','.warp-status'])expect(overlap(boxes['.domain-cast'],boxes[selector]),selector+' obscures the cast meter').toBe(0);
    await page.screenshot({path:info.outputPath('guardian-cast-hud.png')});
  });
  test(`same-tick jump/Domain preserves resources and a grounded guardian cast works at ${size.width}px`,async({page},info)=>{
    test.setTimeout(90000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
    // A declared late-game checkpoint exercises the unlocked ultimate; it is not earned-campaign evidence.
    await open(page,size,lateGuardian);
    await page.locator('[data-key="Space"]').tap();
    const jumping=await get(page);expect(jumping.player.vy).toBeLessThan(0);expect(jumping.player.y).toBe(590);
    await page.locator('[data-key="KeyF"]').tap();
    const rejected=await get(page);expect(rejected.player.domain).toBeNull();
    expect(rejected.player.sp).toBe(jumping.player.sp);expect(rejected.player.domainCooldown).toBe(0);
    await expect(page.locator('#toast')).toContainText('Land first');
    await page.clock.runFor(1100);expect((await get(page)).player.vy).toBe(0);
    await page.locator('[data-key="KeyF"]').tap();
    const cast=await get(page);expect(cast.player.domain).not.toBeNull();expect(cast.player.domainCooldown).toBe(30);
    await page.clock.runFor(1350);const pulsed=await get(page);
    expect(pulsed.player.y).toBe(590);expect(pulsed.player.x).toBe(cast.player.x);
    expect(pulsed.enemies[0].hp).toBe(110);expect(pulsed.player.hp).toBe(cast.player.hp);
    await page.screenshot({path:info.outputPath('grounded-guardian-domain.png')});
    await page.clock.runFor(1150);expect((await get(page)).enemies[0].hp).toBe(110);
    // A real Wave and deliberate cuts finish the surviving guardian.
    await page.locator('[data-key="KeyL"]').tap();await page.clock.runFor(350);
    for(let i=0;i<8&&!(await get(page)).enemies[0].dead;i++){
      await page.locator('[data-key="KeyJ"]').tap();await page.clock.runFor(600);
    }
    const victory=await get(page);expect(victory.enemies[0].dead).toBe(true);expect(victory.checkpoint.guardianDefeated).toBe(true);
    const target=()=>get(page);
    await page.keyboard.down('KeyD');
    for(let i=0;i<20&&(await target()).drops.length;i++)await page.clock.runFor(100);
    await page.keyboard.up('KeyD');
    const recovered=await get(page);expect(recovered.checkpoint.bossRewards).toContain('frozen');
    expect(recovered.checkpoint.inventory.frostFang).toBe(1);
    await page.locator('.journal-launch').getByRole('button',{name:'Inventory',exact:true}).tap();
    const snapshot=(await get(page)).checkpoint;
    await page.reload();await expect(page.locator('#begin')).toBeEnabled({timeout:30000});await page.locator('#begin').tap();
    const restored=await get(page);expect(restored.checkpoint.guardianDefeated).toBe(true);
    expect(restored.checkpoint.bossRewards).toContain('frozen');expect(restored.checkpoint.inventory.frostFang).toBe(1);
    expect(restored.checkpoint.fragments).toBe(snapshot.fragments);expect(restored.drops).toHaveLength(0);
    expect(restored.player.domainCooldown).toBeGreaterThan(0);
    expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath('guardian-rewards-reloaded.png')});
  });
}
