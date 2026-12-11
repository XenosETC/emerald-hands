const {test,expect}=require('@playwright/test');
async function start(page,size={width:390,height:844}) {
  await page.setViewportSize(size);
  await page.route('https://api.coingecko.com/**',r=>r.fulfill({json:{prices:Array.from({length:96},()=>[0,20])}}));
  await page.goto('/pepecoin-run.html');await page.getByRole('button',{name:'Start Run',exact:true}).click();
}
async function enter(page,x) {
  await page.evaluate(x=>{state.distance=x-player.x;buildCourse();hazards.length=0;statues.length=0;crowns.length=0;rushStatues.length=0;player.y=terrainAt(x)-player.radius;player.vy=0;player.grounded=true;},x);
}
test('a transient world-image failure recovers without restarting the run',async({page},info)=>{
  let requests=0;
  await page.route('**/worlds-v1/time-space-v1.webp',r=>++requests===1?r.abort():r.continue());
  await start(page);await enter(page,109201);await expect.poll(()=>page.evaluate(()=>worldTour.snapshot().shown)).toBe(7);
  await expect.poll(()=>requests).toBe(1);await enter(page,117601);
  await expect.poll(()=>page.evaluate(()=>worldTour.snapshot().shown),{timeout:7500}).toBe(8);
  expect(requests).toBe(2);expect(await page.evaluate(()=>state.mode)).toBe('running');
  await page.screenshot({path:info.outputPath('recovered-time-space.png')});
});

test('permanent image failure stays readable, limits retries and freezes backoff on pause',async({page},info)=>{
  let requests=0;await page.route('**/worlds-v1/time-space-v1.webp',r=>{requests++;return r.abort();});
  await start(page);await enter(page,109201);await expect.poll(()=>page.evaluate(()=>worldTour.snapshot().shown)).toBe(7);
  await enter(page,117601);await expect(page.locator('#routeDetail')).toContainText('Scenery arriving');
  await page.evaluate(()=>window.EmeraldArcade.setPaused(true));const pausedRequests=requests;
  await page.waitForTimeout(2300);expect(requests).toBe(pausedRequests);
  await page.evaluate(()=>window.EmeraldArcade.setPaused(false));
  await expect(page.locator('#routeDetail')).toContainText('Scenery unavailable',{timeout:9000});
  expect(requests).toBe(3);await expect(page.locator('#routeDetail')).toContainText('showing Singularity Throne');
  await page.waitForTimeout(600);expect(requests).toBe(3);expect(await page.evaluate(()=>state.mode)).toBe('running');
  await page.getByRole('button',{name:/Jump/}).click();await expect.poll(()=>page.evaluate(()=>player.grounded)).toBe(false);
  await page.screenshot({path:info.outputPath('failed-art-road.png')});
});

for(const size of [{width:320,height:568},{width:844,height:390},{width:1440,height:900}]) {
  test(`world discovery and current-region gallery fit at ${size.width}x${size.height}`,async({page},info)=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await start(page,size);await enter(page,117601);
    await expect.poll(()=>page.evaluate(()=>worldTour.snapshot().shown)).toBe(8);
    await expect(page.locator('#routeTitle')).toContainText('GRAND TOUR 9/12');await expect(page.locator('#routeDetail')).toContainText('Next: Dimension Weave');
    await page.getByRole('button',{name:'Game info',exact:true}).click();await page.locator('#worldTourGallery summary').click();
    await expect(page.locator('#worldTourPosition')).toContainText('Current region: Time & Space · 9 of 12');
    const current=page.locator('#worldTourGallery figure[aria-current="location"]');await expect(current).toHaveCount(1);await expect(current).toContainText('Tour +6,720m');await current.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('world-discovery-gallery.png')});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
    await page.getByRole('button',{name:'Done',exact:true}).click();await expect.poll(()=>page.evaluate(()=>window.EmeraldArcade.isPaused())).toBe(false);
    await page.evaluate(()=>crash({}));await page.getByRole('button',{name:'Retry Same Road'}).click();
    await page.getByRole('button',{name:'Game info',exact:true}).click();await expect(page.locator('#worldTourPosition')).toContainText('Ahead: 12 worlds');await expect(page.locator('#worldTourGallery figure[aria-current="location"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
