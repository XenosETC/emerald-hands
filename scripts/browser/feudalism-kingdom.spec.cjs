const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const project=(page,id)=>page.locator('[data-project="'+id+'"] button');

async function seed(page,patch){
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await page.evaluate(patch=>{
    const state=window.feudalismDiagnostics().campaign;
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify({...state,...patch}));
  },patch);
  await page.reload();await ready(page);
}

async function kingdom(page){
  await button(page,'War council').click();
  await button(page,'Kingdom').click();
  await expect(page.locator('[data-project]')).toHaveCount(4);
}

test('the treasury charges one tier at a time and recapture history survives a reload',async({page},info)=>{
  await page.setViewportSize({width:1440,height:950});
  await seed(page,{owned:['home','outpost'],claims:['outpost','rimewall','thornhold'],gold:1120});
  await kingdom(page);
  for(const id of ['barracks','trade','beacons','masonry'])await project(page,id).click();
  await project(page,'masonry').click();
  await project(page,'barracks').click();
  await project(page,'barracks').click();
  await expect(project(page,'barracks')).toBeDisabled();
  await expect(page.locator('.kingdom-summary')).toContainText('+5 gold per victory');
  expect(await page.locator('[data-project] canvas').evaluateAll(images=>images.every(image=>{
    const data=image.getContext('2d').getImageData(0,0,image.width,image.height).data;
    let pixels=0;
    for(let i=3;i<data.length;i+=4)if(data[i]>128)pixels++;
    return pixels>5000&&pixels<38500;
  }))).toBe(true);
  await page.screenshot({path:info.outputPath('kingdom.png')});
  await page.reload();await ready(page);
  const {campaign}=await read(page);
  expect(campaign.gold).toBe(160);
  expect(campaign.kingdom).toEqual({masonry:2,barracks:3,trade:1,beacons:1});
  await kingdom(page);
  await expect(project(page,'trade')).toBeDisabled();
  await expect(project(page,'trade')).toContainText('Need 10 more gold');
});

test('Briar victory pays trade and deployed troops start with their barracks health',async({page})=>{
  test.setTimeout(50000);
  await page.clock.install();
  await seed(page,{owned:['home','outpost'],claims:['outpost'],kingdom:{barracks:1,trade:1},
    army:Array(9).fill('guard'),armyXp:Array(9).fill(3),armyOrigins:Array(9).fill('home'),location:'hunt'});
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1600));
  const {campaign}=await read(page);
  await button(page,'Current destination').click();
  await button(page,'Enter forest encounter').click();
  await page.clock.runFor(100);
  const {battle}=await read(page);
  expect(battle.allies).toHaveLength(9);
  for(const soldier of battle.allies)expect(soldier.hp).toBe(125+45+8);
  for(let i=0;i<22&&(await read(page)).battle;i++)await page.clock.runFor(1000);
  const finished=await read(page);
  expect(finished.report.won).toBe(true);
  expect(finished.campaign.gold).toBe(campaign.gold+85+5);
});

test.describe('kingdom on touch',()=>{
  test.use({hasTouch:true,viewport:{width:320,height:640}});
  test('an older one-fort save unlocks construction without a second capture',async({page},info)=>{
    await seed(page,{gold:270,owned:['home','outpost'],kingdom:undefined,claims:undefined});
    await kingdom(page);
    await project(page,'beacons').tap();
    await expect(project(page,'beacons')).toBeDisabled();
    await expect(project(page,'beacons')).toContainText('Capture 1 more fort');
    expect((await read(page)).campaign.kingdom.beacons).toBe(1);
    for(const width of [700,390,320]){
      await page.setViewportSize({width,height:640});
      expect(await page.locator('#scroll-panel, [data-project]').evaluateAll(nodes=>
        nodes.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
    }
    await project(page,'beacons').scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('kingdom-phone.png')});
  });
});
