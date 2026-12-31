const {test,expect}=require('@playwright/test');

const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(root,name)=>root.getByRole('button',{name,exact:true});
const card=(page,id)=>page.locator('article[data-oath="'+id+'"]');
const shot=(page,info,name)=>page.screenshot({path:info.outputPath(name+'.png')});

async function openOaths(page){
 await button(page,'War council').click();
 await button(page,'Oaths').click();
 await expect(page.locator('.oath-card')).toHaveCount(4);
}

async function seed(page,patch={}){
 await page.goto('/pepe-feudalism/index.html');await ready(page);
 await page.evaluate(patch=>{
  const s=window.feudalismDiagnostics().campaign;
  Object.assign(s,{gold:1000,level:6,wins:10,owned:['home','outpost'],legends:['crescentsaber'],
   officer:'outpost',officers:['outpost','highpass'],oaths:{highpass:4},
   army:Array(9).fill('guard'),armyOrigins:Array(9).fill('outpost'),armyXp:Array(9).fill(3)},patch);
  localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
 },patch);
 await page.reload();await ready(page);
 await openOaths(page);
}

test('a claimed regiment follows Crown into another officer’s oath and survives reload',async({page},info)=>{
 test.setTimeout(70000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1440,height:1000});
 await page.clock.install();
 await seed(page);
 const pyre=card(page,'outpost'),ylva=card(page,'highpass');
 await button(pyre,'Accept oath').click();
 await button(ylva,'Claim Glacier Longbows').click();
 await expect(ylva).toHaveAttribute('data-stage','5');
 const recruit=ylva.getByRole('button',{name:/^Recruit Glacier Longbows/});
 const cost=Number((await recruit.textContent()).match(/(\d+) gold/)[1]);
 expect(cost).toBeGreaterThan(0);
 await recruit.click();
 await shot(page,info,'oath-regiments');
 await page.reload();await ready(page);
 const {campaign:s}=await read(page);
 expect(s.gold).toBe(1000-cost);
 expect(s.oaths).toMatchObject({outpost:1,highpass:5});
 expect(s.armyOrigins.filter(o=>o==='elite-highpass')).toHaveLength(1);
 await openOaths(page);
 await button(pyre,'Track Briar Forest').click();
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1500));
 await button(page,'Travel to Briar Forest').click();
 for(let i=0;i<10&&(await read(page)).travel;i++)await page.clock.runFor(1000);
 await button(page,'Enter forest encounter').click();
 await page.clock.runFor(700);
 const {battle}=await read(page);
 expect(battle.officer.id).toBe('outpost');
 expect(battle.allies).toContainEqual(expect.objectContaining({type:'archer',origin:'elite-highpass'}));
 await shot(page,info,'elite-archer');
 for(let i=0;i<24&&(await read(page)).battle;i++)await page.clock.runFor(1000);
 expect((await read(page)).report.won).toBe(true);
 await expect(page.locator('#battle-report')).toContainText('The Broken Pike');
 await page.clock.resume();await page.reload();await ready(page);
 const after=(await read(page)).campaign;
 expect(after.oaths).toMatchObject({outpost:2,highpass:5});
 expect(after.armyOrigins).toContain('elite-highpass');
 expect(errors).toEqual([]);
});

test.describe('oaths on touch',()=>{
 test.use({hasTouch:true,viewport:{width:320,height:680}});
 test('all oath cards fit and a reserve commander can be assigned from a chapter',async({page},info)=>{
  await seed(page,{oaths:{},officers:['outpost','highpass','jadeforest','keep'],
   owned:['home','outpost','keep'],legends:['crescentsaber','wildscepter']});
  const ashfang=card(page,'keep');
  await button(ashfang,'Accept oath').tap();
  await button(ashfang,'Assign Lord Ashfang').tap();
  await expect(button(ashfang,'Track Ashveil Grove')).toBeEnabled();
  for(const width of [700,390,320]){
   await page.setViewportSize({width,height:680});
   const fits=await page.locator('#scroll-panel, .oath-card, .oath-card button').evaluateAll(nodes=>
    nodes.every(el=>el.scrollWidth<=el.clientWidth+1));
   expect(fits).toBe(true);
  }
  await button(ashfang,'Track Ashveil Grove').scrollIntoViewIfNeeded();
  await shot(page,info,'oaths-phone');
  await page.reload();await ready(page);
  expect((await read(page)).campaign).toMatchObject({officer:'keep',oaths:{keep:1}});
 });
});

test('fresh campaigns can rehearse with every oath regiment on a narrow screen',async({page},info)=>{
 await page.setViewportSize({width:320,height:690});
 await page.goto('/pepe-feudalism/index.html');await ready(page);
 const before=(await read(page)).campaign;
 await page.getByRole('button',{name:'War council',exact:true}).click();
 await page.getByRole('button',{name:'Siege drills',exact:true}).click();
 await page.getByLabel('Battle',{exact:true}).selectOption('defend');
 await page.getByLabel('Specialists',{exact:true}).selectOption('mixed');
 const preview=page.locator('.drill-panel article');
 for(const name of ['Heron Phalanx','Glacier Longbows','Orchid Keepers','Ashen Vanguard'])
   await expect(preview).toContainText(name);
 expect(await page.locator('#scroll-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 await page.setViewportSize({width:1440,height:1040});
 await shot(page,info,'mixed-drill');
 await page.getByRole('button',{name:'Start siege drill'}).click();
 expect((await read(page)).battle.allies.filter(u=>u.elite)).toHaveLength(4);
 await page.getByRole('button',{name:'End practice'}).click();
 expect((await read(page)).campaign).toEqual(before);
});
