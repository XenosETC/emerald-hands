const {test,expect}=require('@playwright/test');
const key='emerald-pepe-paradox-campaign-v1';
const get=page=>page.evaluate(()=>window.__pepesParadoxDebug.getState());
async function seed(page,value){await page.addInitScript(({key,value})=>localStorage.setItem(key,JSON.stringify({version:1,current:'1-1',completed:[],claimed:{},shards:0,owned:[],inProgress:null,...value})),{key,value});}

test('selecting the current map stage resumes its live position and collected items',async({page})=>{
  await seed(page,{current:'2-2',completed:['1-1','1-2','1-3','1-4','1-5','2-1'],inProgress:{id:'2-2',slot:3,x:2800,shards:[0,1,2],relics:[0],frogs:[],tauntDone:true}});
  await page.goto('/pepes-paradox.html');await page.locator('#startButton').click();
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(170);await page.keyboard.up('ArrowRight');
  await page.locator('#journeyMapButton').click();const before=await get(page);
  await page.locator('[data-stage="2-2"]').click();
  const after=await get(page);expect(Math.abs(after.x-before.x)).toBeLessThan(5);expect(after.shards).toBe(before.shards);expect(after.relics).toBe(before.relics);
});

test('purchasing camp gear preserves keyboard focus on the equipped item',async({page})=>{
  await seed(page,{current:'1-5',completed:['1-1','1-2','1-3','1-4'],shards:24});await page.goto('/pepes-paradox.html');await page.locator('#startButton').click();
  const buy=page.locator('[data-upgrade="dash"]');await buy.focus();await page.keyboard.press('Enter');
  await expect(page.locator('[data-upgrade="dash"]')).toHaveText('Equipped');
  await expect(page.locator('[data-upgrade="dash"]')).toBeFocused();
  await page.keyboard.press('Enter');await expect(page.locator('.journey-purse')).toContainText('16 journey shards');
  await expect(page.locator('#journeyPurchaseStatus')).toContainText('Winged Travel Boots equipped');
});

test('surge warning, Echo protection and pause agree with the actual hazard',async({page})=>{
  await page.addInitScript(()=>{
    const fillText=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
      if(typeof text==='string'&&/^(BLIGHT|SURGE INCOMING)/.test(text))window.lastSurgeCanvasCaption=text;
      return fillText.call(this,text,...args);
    };
  });
  await page.clock.install();await seed(page,{current:'1-4',completed:['1-1','1-2','1-3'],inProgress:{id:'1-4',slot:2,x:1900,shards:[],relics:[],frogs:[],tauntDone:true}});
  await page.goto('/pepes-paradox.html');await page.locator('#startButton').click();
  await page.clock.runFor(3100);await expect(page.locator('#journeyEncounter')).toHaveAttribute('data-phase','warning');
  await expect(page.locator('#journeyEncounter')).toContainText('Use Realm now');
  expect(await page.evaluate(()=>window.lastSurgeCanvasCaption)).toContain('SURGE INCOMING');
  await page.keyboard.press('q');await page.clock.runFor(1050);
  await expect(page.locator('#journeyEncounter')).toHaveAttribute('data-phase','active');
  expect(await page.evaluate(()=>window.lastSurgeCanvasCaption)).toContain('BLIGHT SURGE');
  await expect(page.locator('#journeyEncounter')).toContainText('Echo realm protects');expect((await get(page)).hits).toBe(0);
  await page.evaluate(()=>window.EmeraldArcade.setPaused(true));const before=(await get(page)).platformTime;await page.clock.runFor(2000);expect((await get(page)).platformTime).toBe(before);
  await page.evaluate(()=>window.EmeraldArcade.setPaused(false));await page.keyboard.press('q');await page.clock.runFor(100);expect((await get(page)).hits).toBe(1);
});

for(const viewport of [{width:320,height:568},{width:844,height:390},{width:1440,height:900}])test(`journey guidance and stage map resume fit at ${viewport.width}x${viewport.height}`,async({page},info)=>{
  await page.setViewportSize(viewport);await page.clock.install();await seed(page,{current:'1-4',completed:['1-1','1-2','1-3'],inProgress:{id:'1-4',slot:2,x:1800,shards:[],relics:[],frogs:[],tauntDone:false}});
  await page.goto('/pepes-paradox.html');await page.locator('#startButton').click();await page.clock.runFor(3100);
  const guidance=await page.locator('#journeyEncounter').boundingBox();expect(guidance.x).toBeGreaterThanOrEqual(0);expect(guidance.x+guidance.width).toBeLessThanOrEqual(viewport.width);expect(guidance.y+guidance.height).toBeLessThanOrEqual(viewport.height);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
  await page.screenshot({path:info.outputPath('surge-warning.png')});await page.locator('#journeyMapButton').click();await expect(page.locator('[data-stage="1-4"]')).toHaveAttribute('aria-current','step');
  await page.locator('[data-stage="1-4"]').click();await expect(page.locator('#journeyMap')).not.toBeVisible();expect((await get(page)).x).toBe(1800);
});

test('the complete marsh finale still plays through signal, gate and camp with native held controls',async({page},info)=>{
  test.setTimeout(90000);const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await seed(page,{current:'2-4',completed:['1-1','1-2','1-3','1-4','1-5','2-1','2-2','2-3']});await page.goto('/pepes-paradox.html');await page.locator('#startButton').click();
  const jump=await page.locator('[data-paradox-control="jump"]').boundingBox();await page.mouse.move(jump.x+jump.width/2,jump.y+jump.height/2);await page.mouse.down();await page.keyboard.down('ArrowRight');
  await expect.poll(async()=>(await get(page)).mode,{timeout:40000}).toBe('cutscene');for(let i=0;i<3;i++)await page.keyboard.press('Enter');
  await expect.poll(async()=>(await get(page)).mode,{timeout:40000}).toBe('won');await page.mouse.up();await page.keyboard.up('ArrowRight');await page.locator('#startButton').click();await expect(page.locator('#journeyBase')).toBeVisible();
  await page.screenshot({path:info.outputPath('lantern-refuge.png')});expect((await get(page)).completed).toContain('2-4');expect(errors).toEqual([]);
});
