const {test,expect}=require('@playwright/test');

for(const viewport of [{width:320,height:568},{width:844,height:390}]){
  test(`Hands earned upgrades, expiring production and reload at ${viewport.width}px`,async({page},info)=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.setViewportSize(viewport);await page.clock.install();await page.goto('/emerald-hands.html');
    const tap=page.locator('#shardButton');
    for(let i=0;i<15;i++)await tap.click();
    const open=()=>page.locator('.strategy-screen-tools').getByRole('button',{name:'Upgrades',exact:true}).click();
    const close=()=>page.locator('[data-strategy-close]').click();
    await open();await page.locator('#buy-click').click();await close();
    for(let i=0;i<29;i++)await tap.click();
    await open();await page.locator('#buy-infra').click();
    const held=await page.evaluate(()=>state.shards);
    await page.clock.runFor(1000);expect(await page.evaluate(()=>state.shards)).toBe(held);
    await close();
    // Existing event timers isolate the final half-second without changing
    // the earned infrastructure or its authored production/multiplier values.
    const baseline=await page.evaluate(()=>{
      eventCooldown=999;flushTimer=.5;flushBoost=2;
      return {shards:state.shards,rate:steadyProduction(),time:lastTick};
    });
    await page.clock.runFor(1000);
    const result=await page.evaluate(()=>({shards:state.shards,time:lastTick,flush:flushTimer}));
    const seconds=(result.time-baseline.time)/1000;
    expect(result.shards-baseline.shards).toBeCloseTo(baseline.rate*(seconds+Math.min(.5,seconds)),6);
    expect(result.flush).toBe(0);
    await page.screenshot({path:info.outputPath('earned-production.png')});
    const banked=await page.evaluate(()=>{EmeraldArcade.setPaused(true);saveState();return state.shards;});
    await page.reload();
    expect(await page.evaluate(()=>[state.levels.click,state.levels.infra])).toEqual([1,1]);
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('emerald-hands-v1')).shards)).toBeCloseTo(banked,6);
    expect(await page.evaluate(()=>state.shards)).toBeGreaterThanOrEqual(banked);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
    expect(errors).toEqual([]);
  });
}
