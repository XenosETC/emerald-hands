const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const card=(page,id)=>page.locator('[data-officer="'+id+'"]');

async function seed(page,patch){
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await page.evaluate(patch=>{
    const player=window.feudalismDiagnostics().campaign;
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify({...player,...patch}));
  },patch);
  await page.reload();await ready(page);
}

async function council(page){
  await button(page,'War council').click();
  await button(page,'Commanders').click();
  await expect(page.locator('.officer-card')).toHaveCount(4);
}

test('War council hires one permanent officer at a time and switching is free',async({page},info)=>{
  await page.setViewportSize({width:1440,height:960});
  await seed(page,{gold:250,owned:['home','outpost'],legends:['crescentsaber']});
  await council(page);
  await expect(card(page,'jadeforest').getByRole('button')).toBeDisabled();
  await expect(card(page,'keep').getByRole('button')).toBeDisabled();
  await card(page,'outpost').getByRole('button').click();
  expect((await read(page)).campaign).toMatchObject({officer:'outpost',gold:150});
  await card(page,'highpass').getByRole('button').click();
  expect((await read(page)).campaign).toMatchObject({officer:'highpass',gold:40});
  await card(page,'outpost').getByRole('button').click();
  await expect(card(page,'outpost')).toHaveAttribute('data-serving','true');
  await expect(card(page,'outpost').getByRole('button')).toBeFocused();
  await expect(card(page,'jadeforest').locator('.officer-match')).toContainText('Emerald Crown × 3');
  await page.screenshot({path:info.outputPath('officers.png')});
  await page.reload();await ready(page);
  expect((await read(page)).campaign).toMatchObject({officers:['outpost','highpass'],officer:'outpost',gold:40});
});

test('allied Cinder Rain casts automatically and earns a rank in the campaign',async({page},info)=>{
  test.setTimeout(50000);
  await page.clock.install();
  await seed(page,{owned:['home','outpost'],officers:['outpost'],officer:'outpost',officerWins:{outpost:1},
    army:Array(9).fill('guard'),armyXp:Array(9).fill(3),armyOrigins:Array(9).fill('outpost'),location:'hunt'});
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1800));
  await button(page,'Current destination').click();
  await button(page,'Enter forest encounter').click();
  await page.clock.runFor(2650);
  const {battle}=await read(page);
  expect(battle.officer).toMatchObject({id:'outpost',rank:1,casts:1,favored:9});
  expect(battle.attack).toBe(false);
  await page.screenshot({path:info.outputPath('cinder-rain.png')});
  for(let i=0;i<24&&(await read(page)).battle;i++)await page.clock.runFor(1000);
  expect((await read(page)).report.won).toBe(true);
  await expect(page.locator('#battle-report')).toContainText('Cinder Rain');
  await page.clock.resume();await page.reload();await ready(page);
  expect((await read(page)).campaign.officerWins.outpost).toBe(2);
});

test.describe('touch recruitment',()=>{
  test.use({hasTouch:true,viewport:{width:320,height:640}});
  test('phone officer and regiment cards fit and remain reachable',async({page},info)=>{
    await seed(page,{gold:600,owned:['home','outpost','keep'],legends:['crescentsaber','wildscepter']});
    await council(page);
    await card(page,'keep').getByRole('button').tap();
    await expect(card(page,'keep')).toHaveAttribute('data-serving','true');
    await page.locator('.officer-roster summary').tap();
    await expect(page.locator('.officer-regiment')).toHaveCount(7);
    await expect(page.locator('.officer-regiment[data-favored=true]')).toHaveCount(2);
    await expect(page.locator('.officer-regiment[data-favored=true]').first()).toContainText('Favored by Lord Ashfang');
    await page.locator('.officer-regiment').last().scrollIntoViewIfNeeded();
    for(const selector of ['.officer-card','.officer-regiment']){
      const overflow=await page.locator(selector).evaluateAll(els=>els.some(el=>{
        const {left,right}=el.getBoundingClientRect();
        return left<0||right>innerWidth||el.scrollWidth>el.clientWidth+1;
      }));
      expect(overflow).toBe(false);
    }
    await page.screenshot({path:info.outputPath('officer-phone.png')});
  });
});
