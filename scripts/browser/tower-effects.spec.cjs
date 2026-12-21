const { test, expect } = require('@playwright/test');

test('combat accents follow simulation time, orders and reduced motion', async ({page}) => {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/pepe-tower-defense.html');
  const checks = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 300;
    // Keep readback on a single backend so repeated frames don't switch
    // rasterizers and differ by subpixel antialiasing.
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    const effects = window.EmeraldBattleFX.create();
    const enemy = Object.freeze({x:150, y:150, hp:30, radius:15});
    const tower = Object.freeze({x:0, y:120, type:'pepe', color:'#39ff9a'});
    const render = () => {
      ctx.clearRect(0, 0, 300, 300);
      effects.draw(ctx);
      return canvas.toDataURL();
    };
    const blank = render();
    const impact = (type, order) => {
      effects.clear();
      effects.hit({...tower, type}, enemy, order);
      effects.step(.07);
      return render();
    };
    const styles = ['pepe','archer','ballista','hero','mage','alchemist','shard','relic'];
    const images = new Set(styles.map(type => impact(type, null)));
    const focus = impact('pepe', 'focus');
    const ambush = impact('pepe', 'ambush');
    const paused = render();
    effects.step(.05);
    const continued = render();
    effects.clear();
    const cleared = render();
    effects.entrance({...enemy, kind:'tyrant'});
    const boss = render();
    effects.defeat(enemy, 'focus');
    const defeated = render();
    effects.step(2);
    window.checkBattleMotion = () => {
      effects.hit(tower, enemy, 'ambush');
      effects.entrance(enemy);
      effects.defeat(enemy);
      return effects.reducedMotion && render() === blank;
    };
    return {
      distinct: images.size === styles.length && !images.has(blank),
      orders: focus !== ambush && !images.has(focus) && !images.has(ambush),
      paused: paused === ambush,
      continued: continued !== paused && continued !== blank,
      lifecycle: cleared === blank && boss !== blank && defeated !== boss && render() === blank,
      transformRestored: ctx.getTransform().isIdentity && ctx.globalAlpha === 1,
    };
  });
  expect(checks).toEqual({distinct:true, orders:true, paused:true, continued:true, lifecycle:true, transformRestored:true});
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect.poll(() => page.evaluate(() => window.checkBattleMotion())).toBe(true);
});

test('boss cues follow real counter phases, including on a reduced-motion phone', async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/pepe-tower-defense.html');
  const result = await page.evaluate(() => {
    const sim = window.EmeraldTowerBosses;
    const effects = window.EmeraldBattleFX.create();
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d', {willReadFrequently:true});
    const cues = [];
    const drawText = ctx.fillText.bind(ctx);
    ctx.fillText = (label, x, y, width) => {
      const m = ctx.getTransform();
      const center = m.e + x * m.a, half = width * m.a / 2;
      if (center < half || center + half > canvas.width || m.f < 42 || m.f > canvas.height - 42)
        throw Error('Cue clipped at the portal or relic');
      cues.push(label);
      drawText(label, x, y, width);
    };
    function render(phase, x = 0, y = 100, clockOnly = false) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const enemy = Object.freeze({x, y, size:156, bossPhase:Object.freeze({...phase})});
      effects.boss(ctx, enemy);
      if (!clockOnly) effects.signal(ctx, enemy);
      return canvas.toDataURL();
    }
    const sovereign = sim.create('sovereign');
    const entering = render(sovereign, 0, 100, true);
    sim.step(sovereign, 1.25, 'focus');
    const clock = render(sovereign, 0, 100, true);
    const start = render({...sovereign, progress:0});
    const locked = render(sovereign);
    sim.step(sovereign, 2.25);
    render(sovereign);
    sim.step(sovereign, 3.5);
    render(sovereign, 1260, 574);
    sim.step(sovereign, 3);
    render(sovereign); // Recovery has no counter prompt.
    const tyrant = sim.create('tyrant');
    sim.step(tyrant, 4, 'ambush');
    render(tyrant);
    const warboss = sim.create('warboss', .6);
    sim.step(warboss, 4);
    const rush = render(warboss);
    sim.step(warboss, 1);
    return {cues, clockVisible:entering !== clock, lockVisible:start !== locked, calm:rush === render(warboss)};
  });
  expect(result).toEqual({
    cues:['FOCUS', 'FOCUS', 'AMBUSH', 'PARTIAL', 'EXPOSED', 'RUSH', 'RUSH'],
    clockVisible:true, lockVisible:true, calm:true,
  });
});
