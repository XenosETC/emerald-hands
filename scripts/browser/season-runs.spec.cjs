const {test,expect} = require('@playwright/test');

test.use({hasTouch:true,reducedMotion:'reduce',viewport:{width:390,height:844}});
async function freeze(page, when) {
  await page.clock.install({time:new Date(Date.parse(when)-60000)});
  await page.clock.pauseAt(new Date(when));
}
async function completed(page) {
  return page.evaluate(()=>window.ArcadeSeasons.snapshot().goals.filter(goal=>goal.done).map(goal=>goal.mode));
}

test('a Key Rush finish after UTC midnight and a surviving Expert flight earn Sunforge progress',async ({page})=>{
  await freeze(page,'2026-12-31T23:59:57Z');
  await page.addInitScript(()=>localStorage.setItem('shard-rush-keys-v1','24'));
  await page.goto('/shard-rush.html?mode=keys');
  expect(await completed(page)).toEqual([]);
  await page.locator('#overlayStartButton').tap();
  await page.clock.runFor(4500);
  expect(await page.evaluate(()=>ArcadeSeasons.snapshot().id)).toBe('2027-01');
  expect(await completed(page)).toEqual([]);
  // Steer into eight centers and let the last wave pass. A new personal best isn't required.
  const result = await page.evaluate(()=>{
    for(let i=0;i<3600 && state.running;i++) {
      const row = keyRush.rounds[state.keyResults.length];
      keys.clear();
      if (row && row.wave < 3 && Math.abs(row.x-state.collectorX)>5) {
        keys.add(row.x>state.collectorX?'d':'a');
      }
      update(1/120);
    }
    return {points:state.score,centered:state.perfectCatches,best:keyRush.best(localStorage)};
  });
  expect(result.best).toBe(24);
  expect(result.points).toBeLessThan(24);
  expect(result.centered).toBeGreaterThanOrEqual(7);
  expect(await completed(page)).toEqual(['keys']);

  await page.goto('/emerald-galactic-heroes.html?mode=expert');
  await page.locator('#overlayStartButton').tap();
  const fly = gates => page.evaluate(limit=>{
    for (let i=0; i<2400 && state.running && state.rift.outcomes.length<limit; i++) {
      const gate = course()[state.rift.outcomes.length];
      keys.clear();
      if (gate && Math.abs(gate.x-state.hero.x)>6) keys.add(gate.x>state.hero.x?'d':'a');
      update(.02);
    }
    draw();
  },gates);
  await fly(5);
  await page.locator('#finishFlight').tap();
  expect(await completed(page)).toEqual(['keys']);
  await page.locator('#overlayStartButton').tap();
  await fly(13);
  await expect(page.locator('#overlayTitle')).toHaveText('Expert cleared');
  expect(await completed(page)).toEqual(['keys','expert']);
  expect(await page.evaluate(()=>ArcadeSeasons.snapshot().unlocked)).toEqual({bloom:0,forge:2,aurora:0});
});

test('Echo Grove credits perfect rounds only on the final answer',async ({page})=>{
  test.setTimeout(60000);
  await freeze(page,'2027-01-25T12:00:00Z');
  await page.goto('/etc-pets.html?challenge=echo');
  for(let round=0;round<5;round++){
    await page.locator('#echoAction').tap();
    const notes = [];
    await page.clock.runFor(560);
    for(let i=0;i<round+3;i++){
      notes.push(await page.locator('[data-lit="note"]').getAttribute('data-note'));
      await page.clock.runFor(850-round*50);
    }
    expect(await completed(page)).toEqual([]);
    for(const note of notes) await page.keyboard.press(round<3?note:String(Number(note)%4+1));
  }
  await expect(page.locator('#echoScore')).toContainText('12 / 25');
  expect(await completed(page)).toEqual(['echo']);
});

test('Aurora Drift counts a perfect route only at the end of the full Sprint, then both Relay turns',async ({page})=>{
  test.setTimeout(100000);
  await freeze(page,'2027-02-15T12:00:00Z');
  await page.route('https://api.coingecko.com/**',r=>r.abort());
  await page.route('https://fonts.googleapis.com/**',r=>r.abort());
  await page.route('**/pepe-temple-run/character.js*',r=>r.abort());
  await page.goto('/pepecoin-run.html?challenge=sprint');
  await page.locator('#startSprint').tap();
  await page.evaluate(()=>{
    for(let i=0;i<600 && !state.sprint.handoff;i++){
      const route=state.sprint.active;
      const target=route.points.find(p=>p.status==='pending');
      if(target && target.x-route.distance<142 && route.y===478) jump();
      update(1/60);
    }
  });
  expect(await completed(page)).toEqual([]);
  await page.evaluate(()=>{
    for(let i=0;i<2300 && state.sprint;i++) update(1/60);
  });
  expect(await completed(page)).toEqual(['sprint']);
  await page.goto('/pepe-temple-run/index.html?challenge=relay');
  await page.clock.runFor(240);
  await page.locator('#start').tap();
  // Ignore jumps and slides. Turn only when the running game displays the prompt.
  await page.evaluate(()=>{
    const guide = document.querySelector('#relayTrack');
    const watcher = new MutationObserver(()=>{
      if (guide.hasAttribute('data-urgent') && guide.querySelector('#relayMove').textContent.startsWith('Turn ')) {
        document.querySelector('[data-action][data-cue]')?.click();
      }
    });
    watcher.observe(guide,{attributes:true,attributeFilter:['data-cue']});
  });
  await page.clock.runFor(42000);
  await expect(page.locator('#relayReport')).toBeVisible();
  expect(await completed(page)).toEqual(['sprint','relay']);
});

test('a flawless trial qualifies even with no gauntlet best',async ({page})=>{
  test.setTimeout(80000);
  await freeze(page,'2027-02-15T12:00:00Z');
  await page.goto('/pepe-tower-defense.html?challenge=gauntlet');
  await page.locator('[data-trial="20"]').tap();
  await page.locator('#speedButton').tap();
  await page.locator('#waveButton').tap();
  await page.locator('#bossCounter').tap();
  expect(await completed(page)).toEqual([]);
  await page.clock.runFor(23500);
  await expect(page.locator('#trialOutcome')).toContainText('Trial cleared');
  expect(await page.evaluate(()=>ArcadeChallenges.snapshot().gauntlets)).toEqual({});
  expect(await completed(page)).toEqual(['gauntlet']);
});
