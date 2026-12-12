const {test,expect}=require('@playwright/test');
const key='emerald-pepe-paradox-campaign-v1';
const read=page=>page.evaluate(()=>window.__pepesParadoxDebug.getState());

for(const viewport of [{width:320,height:568},{width:844,height:390}]){
  test(`backtracking to an already-lit lantern resumes on that island at ${viewport.width}px`,async({page},info)=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.setViewportSize(viewport);await page.clock.install();
    await page.addInitScript(({key})=>{
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({version:1,current:'1-2',completed:['1-1'],claimed:{},shards:0,owned:[],
        inProgress:{id:'1-2',slot:1,x:1000,shards:[0,1],relics:[],frogs:[],tauntDone:false}}));
    },{key});
    await page.goto('/pepes-paradox.html');await page.locator('#startButton').click();
    await page.keyboard.down('ArrowLeft');await page.locator('#paradoxCanvas').press('Space');
    await page.clock.runFor(1600);await page.keyboard.up('ArrowLeft');await page.clock.runFor(300);
    const before=await read(page);
    expect(before.grounded).toBe(true);expect(before.x).toBeLessThan(780);expect(before.checkpoint.y).toBe(456);
    await page.screenshot({path:info.outputPath('backtracked-lantern.png')});
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).inProgress,key);
    expect(saved.slot).toBe(0);
    expect(saved.x).toBeLessThan(780);
    await page.reload();await page.locator('#startButton').click();
    const resumed=await read(page);
    expect(Math.abs(resumed.x-saved.x)).toBeLessThan(2);expect(resumed.y).toBe(456);
    expect(resumed.shards).toBe(before.shards);expect(resumed.falls).toBe(0);
    await page.screenshot({path:info.outputPath('resumed-lantern.png')});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
    expect(errors).toEqual([]);
  });
}
