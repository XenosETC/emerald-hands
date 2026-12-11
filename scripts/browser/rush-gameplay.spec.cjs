const {test,expect}=require('@playwright/test');

async function seedGhost(page){
  await page.addInitScript(()=>{
    const day=new Date().toISOString().slice(0,10);
    localStorage.setItem('shard-rush-daily-v1',JSON.stringify({version:1,records:[{day,score:6000,attempts:1}]}));
    localStorage.setItem('shard-rush-ghost-v1',JSON.stringify({version:1,courseVersion:1,day,score:6000,samples:Array.from({length:1201},(_,i)=>[640,i*5])}));
  });
}
for(const size of [{width:320,height:568},{width:844,height:390},{width:1440,height:900}]){
  test(`daily live cues remain on screen and freeze on pause at ${size.width}px`,async({page},info)=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize(size);await page.clock.install();await seedGhost(page);
    await page.goto('/shard-rush.html?mode=daily');await page.locator('#overlayStartButton').click();await page.clock.runFor(1200);
    await expect(page.locator('#liveCombo')).toBeVisible();await expect(page.locator('#liveGhostPace')).toBeVisible();
    expect(await page.evaluate(()=>document.querySelector('#liveGhostPace').textContent===document.querySelector('#ghostPace').textContent)).toBe(true);
    const cue=await page.locator('#rushLiveCue').boundingBox();expect(cue.x).toBeGreaterThanOrEqual(0);expect(cue.y+cue.height).toBeLessThanOrEqual(size.height);
    const stage=await page.locator('.rush-stage').boundingBox();expect(cue.y).toBeGreaterThanOrEqual(stage.y+stage.height);
    const hub=await page.locator('.rush-topbar a[href="index.html"]').boundingBox();
    const infoButton=await page.getByRole('button',{name:'Game info',exact:true}).boundingBox();
    const menu=await page.getByRole('button',{name:'Menu',exact:true}).boundingBox();
    expect(Math.abs(menu.y-hub.y)).toBeLessThanOrEqual(2);expect(Math.abs(menu.y-infoButton.y)).toBeLessThanOrEqual(2);
    await expect(page.locator('#startButton')).toBeHidden();expect(stage.height).toBeGreaterThanOrEqual(size.width===320?330:size.width===844?200:550);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
    await page.screenshot({path:info.outputPath('live-daily-cues.png')});
    await page.locator('#ghostToggle').click();await page.clock.runFor(20);await expect(page.locator('#liveGhostPace')).toContainText('Hidden');
    await page.evaluate(()=>EmeraldArcade.setPaused(true));const before=await page.evaluate(()=>JSON.stringify([state.dailyTick,state.collectorX,state.score,document.querySelector('#liveGhostPace').textContent]));await page.clock.runFor(1500);
    expect(await page.evaluate(()=>JSON.stringify([state.dailyTick,state.collectorX,state.score,document.querySelector('#liveGhostPace').textContent]))).toBe(before);
    await page.evaluate(()=>EmeraldArcade.setPaused(false));await page.clock.runFor(20);expect(errors).toEqual([]);
  });
}

test('native full daily run keeps its fixed course, records once, and retries fresh',async({page},info)=>{
  test.setTimeout(90000);await page.setViewportSize({width:390,height:844});await page.clock.install();await seedGhost(page);
  await page.goto('/shard-rush.html?mode=daily');await page.locator('#overlayStartButton').click();const course=await page.evaluate(()=>JSON.stringify(state.course));
  await page.keyboard.down('ArrowLeft');await page.clock.runFor(600);await page.keyboard.up('ArrowLeft');
  expect(await page.evaluate(()=>state.collectorX)).toBeLessThan(640);
  await page.keyboard.down('ArrowRight');await page.clock.runFor(600);await page.keyboard.up('ArrowRight');
  const rect=await page.locator('#rushCanvas').boundingBox();await page.mouse.move(rect.x+rect.width*.4,rect.y+rect.height*.8);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.7,rect.y+rect.height*.8);await page.clock.runFor(500);await page.mouse.up();
  await page.clock.runFor(58500);await expect(page.locator('#rushOverlay')).toBeVisible();
  expect(await page.evaluate(()=>state.running)).toBe(false);expect(await page.evaluate(()=>state.dailyTick)).toBe(7200);
  expect(await page.evaluate(()=>state.cleanCatches+state.missedCatches+state.hazardsHit)).toBeGreaterThan(0);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('shard-rush-daily-v1')).records[0].attempts)).toBe(2);
  await expect(page.locator('#rushLiveCue')).toBeHidden();await page.screenshot({path:info.outputPath('completed-daily-run.png')});
  await page.locator('#overlayStartButton').click();expect(await page.evaluate(()=>JSON.stringify(state.course))).toBe(course);
  expect(await page.evaluate(()=>state.score)).toBe(0);await expect(page.locator('#liveCombo')).toContainText('Combo x1');
});

test('classic live guidance follows native reward and hazard feedback without changing point values',async({page})=>{
  await page.goto('/shard-rush.html');await page.locator('#overlayStartButton').click();
  await expect(page.locator('#liveGhostPace')).toBeHidden();
  // Isolate contact feedback using the real collector/collision update, not an alternate scoring implementation.
  await page.evaluate(()=>{drops.length=0;state.spawnTimer=999;drops.push({type:'candle',x:state.collectorX,y:632,size:62,speed:0,spin:0});});
  await expect.poll(()=>page.evaluate(()=>state.score)).toBe(520);await expect(page.locator('#liveCombo')).toContainText('Combo x2');
  await page.evaluate(()=>drops.push({type:'fud',x:state.collectorX,y:632,size:70,speed:0,spin:0}));
  await expect.poll(()=>page.evaluate(()=>state.hazardsHit)).toBe(1);expect(await page.evaluate(()=>state.score)).toBe(0);await expect(page.locator('#liveCombo')).toContainText('Combo x1');
});
