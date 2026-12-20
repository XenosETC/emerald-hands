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
