const {test,expect}=require('@playwright/test');

const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);

test('Highpass commander can be dodged and awards a persistent Tideblade legendary',async({page},info)=>{
  test.setTimeout(70000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.clock.install();
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  // Seed only the initial save. Subsequent reloads exercise the real campaign writer.
  await page.evaluate(()=>{
    const state=window.feudalismDiagnostics().campaign;
    Object.assign(state,{
      wins:8,level:5,classId:'tideblade',branch:1,classLook:true,
      location:'highpass',owned:['home','outpost'],
      army:Array(12).fill('guard'),armyXp:Array(12).fill(3),armyOrigins:Array(12).fill('home')
    });
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(state));
  });
  await page.reload();
  await ready(page);
  // A pre-legendary save backfills the maul for captured Reedwatch.
  expect((await read(page)).campaign).toMatchObject({location:'highpass',classId:'tideblade',legends:['forgehammer']});

  await button(page,'Current destination').click();
  await expect(page.locator('#panel-title')).toHaveText('Highpass Shrine');
  const intel=page.locator('#panel-body > *').filter({hasText:'Whiteout'});
  await expect(intel.getByText('Ylva Frostveil',{exact:true})).toBeVisible();
  await expect(intel).toBeInViewport();
  await expect(intel).toContainText('Legendary rewards · Moonwake Saber');
  await page.screenshot({path:info.outputPath('highpass-intel.png')});

  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+2000));
  await button(page,'Explore the ruins').click();
  await page.clock.runFor(1750);
  const opening=(await read(page)).battle;
  expect(opening.loadout.id).toBe('tideblade');
  expect(opening.allies).toHaveLength(12);
  expect(opening.allies.every(u=>u.type==='guard'&&u.xp===3)).toBe(true);
  expect(opening.targets.find(u=>u.id===opening.commander.caster).captain).toBe('Ylva Frostveil');
  expect(opening.commander.cast.name).toBe('Ice Fangs');
  const mark=opening.commander.cast.zones[1];
  expect(mark).toMatchObject({x:opening.hero.x,y:opening.hero.y});
  await page.screenshot({path:info.outputPath('highpass-warning.png')});

  await page.keyboard.down('s');
  await page.clock.runFor(800);
  await page.keyboard.up('s');
  const moved=(await read(page)).battle;
  expect(moved.hero.y).toBeGreaterThan(mark.y+mark.r);
  expect(moved.commander.cast.zones).toEqual(opening.commander.cast.zones);
  await page.clock.runFor(830);
  const after=(await read(page)).battle;
  expect(after.commander.cast).toBeNull();
  expect(after.commander.feedback.text).toBe('Dodged');
  expect(after.hero).toMatchObject({hp:opening.hero.hp,mp:opening.hero.mp});
  await page.screenshot({path:info.outputPath('highpass-dodge.png')});

  // The army must finish the encounter on its own while Crown holds position.
  for(let i=0;i<28&&(await read(page)).battle;i++)await page.clock.runFor(1000);
  const result=await read(page);
  expect(result.report).toMatchObject({won:true,legendLoot:['crescentsaber']});
  expect(result.campaign).toMatchObject({legends:['forgehammer','crescentsaber'],relics:[]});
  const report=page.locator('#battle-report');
  await expect(report).toBeVisible();
  await expect(report).toContainText('Legendary · Moonwake Saber');
  await expect(report).toContainText('1 dodged');
  await page.screenshot({path:info.outputPath('highpass-victory.png')});
  await page.clock.resume();
  await page.reload();
  await ready(page);
  expect((await read(page)).campaign).toMatchObject({classId:'tideblade',legends:['forgehammer','crescentsaber'],relics:[]});
  await button(page,'Current destination').click();
  await expect(intel).toBeVisible();
  await expect(intel).not.toContainText('Legendary rewards');
  expect(errors).toEqual([]);
});
