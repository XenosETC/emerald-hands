const {test,expect}=require('@playwright/test');

for(const size of [{width:320,height:568},{width:844,height:390},{width:1440,height:900}]){
  test(`Space survival, steering and flight abilities at ${size.width}x${size.height}`,async({page},info)=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.setViewportSize(size);await page.clock.install();
    await page.addInitScript(()=>{Math.random=()=>.5;});
    await page.goto('/pepe-space-unchained.html');await page.locator('#startButton').click();
    const canvas=page.locator('#gameCanvas');
    const box=await canvas.boundingBox();
    for(const panel of ['.hud','#missionPill']){
      const r=await page.locator(panel).boundingBox();
      expect(r.x+r.width<=box.x || r.x>=box.x+box.width || r.y+r.height<=box.y || r.y>=box.y+box.height,panel+' covers flight lane').toBe(true);
    }
    expect(box.width).toBeGreaterThanOrEqual(size.width===320?280:350);
    expect(box.height).toBeGreaterThanOrEqual(150);
    if(size.width===320){
      expect((await page.locator('.stage-wrap').boundingBox()).height).toBeGreaterThanOrEqual(240);
      expect((await page.locator('.flight-controls').boundingBox()).height).toBeLessThan(110);
    }
    const point=(x,y)=>({x:box.x+x/1280*box.width,y:box.y+y/720*box.height});
    // Send actual browser touch events through the production pointer handlers.
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(220,280)]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(220,360)]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const position=await page.evaluate(()=>({x:player.x,y:player.y,active:activePointer}));
    expect(position.x).toBeCloseTo(220,0);expect(position.y).toBeCloseTo(360,0);expect(position.active).toBeNull();
    await page.clock.runFor(12000);
    const flight=await page.evaluate(()=>({mode:state.mode,kills:state.kills,score:state.score,shield:player.shield}));
    expect(flight.mode).toBe('playing');expect(flight.kills).toBeGreaterThan(0);expect(flight.score).toBeGreaterThan(100);expect(flight.shield).toBeGreaterThan(0);
    // Deterministic resources isolate each real purchase/cooldown from random drops.
    await page.evaluate(()=>{state.shards=45;player.shield=70;state.spawnClock=999;enemies.length=0;enemyBullets.length=0;shards.length=0;updateHud();});
    await page.locator('#wingmanButton').click();await page.locator('#burstButton').click();await page.locator('#repairButton').click();
    expect(await page.evaluate(()=>[wingmen.length,state.shards,player.shield,state.burstsUsed,state.repairsUsed])).toEqual([1,10,95,1,1]);
    await page.keyboard.press('p');
    const before=await page.evaluate(()=>[state.elapsed,player.fireClock,player.repairClock,player.burstClock,state.supportShots]);
    await page.clock.runFor(2000);expect(await page.evaluate(()=>[state.elapsed,player.fireClock,player.repairClock,player.burstClock,state.supportShots])).toEqual(before);
    await page.keyboard.press('p');await page.clock.runFor(1000);
    expect(await page.evaluate(()=>state.supportShots)).toBeGreaterThan(0);
    await page.screenshot({path:info.outputPath('active-survival-and-wingman.png')});
    for(const selector of ['#burstButton','#repairButton','#finishButton','#wingmanButton']){
      const button=await page.locator(selector).boundingBox();
      expect(button.height).toBeGreaterThanOrEqual(44);expect(button.width).toBeGreaterThanOrEqual(44);
      expect(button.y).toBeGreaterThanOrEqual(0);expect(button.y+button.height).toBeLessThanOrEqual(size.height);
    }
    const hud=await page.locator('.hud').boundingBox(),mission=await page.locator('#missionPill').boundingBox();
    expect(mission.y>=hud.y+hud.height||mission.y+mission.height<=hud.y||mission.x>=hud.x+hud.width||mission.x+mission.width<=hud.x).toBe(true);
    const finish=await page.locator('#finishButton').boundingBox();expect(finish.y).toBeGreaterThanOrEqual(0);expect(finish.y+finish.height).toBeLessThanOrEqual(size.height);
    expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.locator('#finishButton').click();await page.clock.runFor(600);
    await expect(page.locator('#overlayText')).toContainText('Flight finished');await expect(page.locator('#flightReport')).toContainText('1 wingmen');
    await page.locator('#startButton').click();expect(await page.evaluate(()=>[state.shards,wingmen.length,player.shield])).toEqual([0,0,100]);
    expect(errors).toEqual([]);
  });
}
