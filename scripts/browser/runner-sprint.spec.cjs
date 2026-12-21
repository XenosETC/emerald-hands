const { test, expect } = require('@playwright/test');

test.use({hasTouch:true,reducedMotion:'reduce'});

async function ready(page, query = '') {
  await page.clock.install({time:new Date('2026-12-10T12:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-10T12:01:00Z'));
  await page.route('https://api.coingecko.com/**', r => r.fulfill({json:{prices:Array.from({length:96}, (_,i) => [i,20])}}));
  await page.goto('/pepecoin-run.html' + query);
}

test('Sprint link, touch controls, paused handoffs and early exit fit a phone and rotation', async ({page}, info) => {
  const errors=[];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({width:320,height:568});
  await ready(page,'?challenge=sprint');
  await expect(page.locator('#routeAtlas')).toBeVisible();
  await expect(page.locator('#raceGhost')).toBeDisabled();
  await expect(page.locator('#startSprint')).toBeInViewport({ratio:1});
  expect(await page.evaluate(() => state.sprint)).toBeNull();
  await page.locator('#startSprint').tap();
  await expect(page.locator('#secretName')).toHaveText('1/3 · Stormwire');
  await expect(page.locator('#jumpButton')).toBeInViewport({ratio:1});
  await page.clock.runFor(1330);
  await page.locator('#jumpButton').tap();
  await page.clock.runFor(500);
  await expect(page.locator('#secretGoal')).toHaveText('1 / 15');
  await page.evaluate(() => {
    for (let i=0;i<560 && !state.sprint.handoff;i++) update(1/60);
    draw();
  });
  await expect(page.locator('#sprintHandoff')).toContainText('Next · Moonwell');
  await expect(page.locator('#jumpButton')).toBeDisabled();
  const handoff = await page.evaluate(() => state.sprint.handoff);
  await page.getByRole('button',{name:'Game info',exact:true}).tap();
  await page.clock.runFor(2500);
  expect(await page.evaluate(() => state.sprint.handoff)).toBe(handoff);
  await page.getByRole('button',{name:'Done',exact:true}).tap();
  await page.clock.runFor(2200);
  await expect(page.locator('#jumpButton')).toContainText('Flip');
  await page.locator('#gameCanvas').tap();
  expect(await page.evaluate(() => state.sprint.active.gravity)).toBe(-1);
  await page.setViewportSize({width:568,height:320});
  await page.locator('#stopPractice').tap();
  await expect(page.locator('#sprintTitle')).toHaveText('Sprint stopped');
  await expect(page.locator('#sprintBreakdown li').first()).toContainText('1/5');
  await expect(page.locator('#sprintBreakdown li').nth(1)).toContainText('Unfinished');
  await expect(page.locator('#retrySprint')).toBeInViewport({ratio:1});
  expect(await page.locator('#sprintReport').evaluate(node => node.scrollHeight <= node.clientHeight)).toBe(true);
  expect(await page.evaluate(() => window.ArcadeChallenges.snapshot().sprint)).toBeNull();
  await page.screenshot({path:info.outputPath('sprint-stop.png')});
  await page.locator('#retrySprint').tap();
  await expect(page.locator('#secretGoal')).toHaveText('0 / 15');
  await expect(page.locator('#secretName')).toContainText('Stormwire');
  await page.locator('#stopPractice').tap();
  await page.locator('#sprintAtlas').tap();
  await expect(page.locator('#startSprint')).toBeInViewport({ratio:1});
  await expect(page.locator('#atlasCount')).toHaveText('0 / 24 cleared');
  expect(errors).toEqual([]);
});

test('Perfect Sprint reports all routes, preserves the previous retry and clears the deep link on return', async ({page}, info) => {
  await page.setViewportSize({width:390,height:844});
  await ready(page);
  await page.locator('#openAtlas').tap();
  await page.locator('[data-region="valley"]').tap();
  await page.clock.runFor(400);
  await page.locator('#stopPractice').tap();
  const seed=await page.evaluate(() => currentRoad.seed);
  await page.locator('#openAtlas').tap();
  await page.locator('#findSecrets').tap();
  await page.locator('#startSprint').tap();
  await expect(page).toHaveURL(/challenge=sprint/);
  await page.evaluate(() => {
    for (let i=0;i<2300 && state.sprint;i++) {
      const a=state.sprint.active;
      const target=a.points.find(p=>p.status==='pending');
      if (target && !state.sprint.handoff) {
        const gap = target.x - a.distance;
        if (a.route.id==='stormwire' && gap<142 && a.y===478) jump();
        if (a.route.id==='moonwell' && gap<240 && (target.y<350)===(a.gravity>0)) jump();
        if (a.route.id==='emberfall' && a.y>target.y+15 && a.vy>0) jump();
      }
      update(1/60);
    }
    draw();
  });
  await expect(page.locator('#sprintTotal')).toHaveText('15 / 15 crystals');
  await expect(page.locator('#sprintBreakdown li b')).toHaveText(['5/5','5/5','5/5']);
  await expect(page.locator('#sprintTitle')).toHaveText('Perfect sprint!');
  await expect(page.locator('#sprintBest')).toContainText('15/15');
  await page.screenshot({path:info.outputPath('sprint-perfect.png')});
  await page.locator('#closeSprint').tap();
  await page.locator('#retryRoadButton').tap();
  await expect(page).toHaveURL(/pepecoin-run\.html$/);
  expect(await page.evaluate(() => [currentRoad.seed,currentRoad.attempt])).toEqual([seed,2]);
  await expect(page.locator('#stopPractice')).toHaveText('End practice');
  await expect(page.locator('#dashButton')).toBeVisible();
  await page.locator('#stopPractice').tap();
  await page.reload();
  await page.locator('#openAtlas').tap();
  await expect(page.locator('#sprintRecord')).toContainText('15/15');
  await expect(page.locator('.secret-trails h3')).toContainText('3/3');
  await expect(page.locator('#atlasCount')).toHaveText('0 / 24 cleared');
  const best = await page.evaluate(() => window.ArcadeChallenges.snapshot().ghost);
  expect(best.hits).toEqual(Array(15).fill(1));
  expect(best.path.map(leg => leg.length)).toEqual([121,121,121]);
  expect(Math.min(...best.path[0])).toBeLessThan(350);
  await expect(page.locator('#raceGhost')).not.toBeChecked();
  await page.locator('#raceGhost').check();
  await page.locator('#startSprint').tap();
  await expect(page.locator('#ghostPace')).toContainText('Even');
  await page.clock.runFor(2000);
  await expect(page.locator('#ghostPace')).toHaveText('Best · -1');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.runFor(1300);
  await page.screenshot({path:info.outputPath('racing-ghost.png')});
  await page.evaluate(() => {
    for (let i=0;i<2300 && state.sprint;i++) update(1/60);
    draw();
  });
  await expect(page.locator('#sprintBreakdown li small').first()).toHaveText('-5 vs best');
  expect(await page.evaluate(() => window.ArcadeChallenges.snapshot().ghost)).toEqual(best);
});
