const { test, expect } = require('@playwright/test');

test('the shipped vault and all seven drops are complete, tightly framed and isolated', async ({ page }) => {
  await page.goto('/shard-rush.html');
  const art = await page.evaluate(async () => {
    await Promise.all([sprites.decode(), background.decode()]);
    const sheet = document.createElement('canvas');
    sheet.width = sprites.naturalWidth;
    sheet.height = sprites.naturalHeight;
    const pen = sheet.getContext('2d', {willReadFrequently:true});
    pen.drawImage(sprites, 0, 0);
    const pixels = pen.getImageData(0, 0, sheet.width, sheet.height).data;
    const counts = Object.fromEntries(Object.keys(spriteMap).map(type=>[type,0]));
    let cropped = 0, stray = 0;
    for (let i=3; i<pixels.length; i+=4) {
      if (pixels[i] < 64) continue;
      const x = (i>>2) % sheet.width, y = Math.floor((i>>2) / sheet.width);
      let owners = 0;
      for (const type in spriteMap) {
        const [left,top,w,h] = spriteMap[type];
        if (x<left || y<top || x>=left+w || y>=top+h) continue;
        if (x===left || y===top || x===left+w-1 || y===top+h-1) cropped++;
        counts[type]++;
        owners++;
      }
      if (owners !== 1) stray++;
    }
    const coverage = Object.keys(counts).map(type=>{
      const [,,w,h] = spriteMap[type];
      return counts[type]/(w*h);
    });
    const guide = [...document.querySelectorAll('.rush-drop-guide [data-drop]')];
    return {cropped, stray, count:coverage.length, min:Math.min(...coverage),
      guide:guide.map(icon=>icon.dataset.drop).sort(),
      images:guide.every(icon=>getComputedStyle(icon,'::before').backgroundImage.includes('sprite-sheet.png'))};
  });
  expect(art).toMatchObject({cropped:0, stray:0, count:8, images:true,
    guide:['bot','candle','combo','deadlp','fud','liquidity','shard']});
  expect(art.min).toBeGreaterThan(.25);
});

test('portrait drag and landscape rotation preserve the course and keep the HUD off the collector', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/shard-rush.html?mode=daily');
  await page.locator('#overlayStartButton').click();
  const pad = page.locator('#keyPad');
  await expect(pad).toBeVisible();
  const rect = await pad.boundingBox();
  await page.mouse.move(rect.x+rect.width*.8,rect.y+rect.height*.5);
  await page.mouse.down();
  await expect.poll(()=>page.evaluate(()=>state.collectorX)).toBeGreaterThan(900);
  await page.mouse.up();
  const before = await page.evaluate(()=>{
    EmeraldArcade.setPaused(true);
    return [state.collectorX,state.dailyTick,JSON.stringify(state.course)];
  });
  for (const [width,height] of [[568,320],[844,390],[320,568],[390,844]]) {
    await page.setViewportSize({width,height});
    await expect.poll(()=>page.evaluate(()=>{
      const field = canvas.getBoundingClientRect();
      const hud = document.querySelector('.rush-hud').getBoundingClientRect();
      const pad = keyPad.getBoundingClientRect();
      return (hud.right<=field.left || hud.bottom<=field.top) &&
        (pad.width===0 || pad.top>=field.bottom-1) &&
        field.height>=Math.min(140,innerHeight*.42) &&
        ctx.getImageData(state.collectorX,640*canvas.height/720,1,1).data[3]===255;
    })).toBe(true);
  }
  expect(await page.evaluate(()=>[state.collectorX,state.dailyTick,JSON.stringify(state.course)])).toEqual(before);
});

for (const width of [390, 1440]) {
  test(`unavailable Shard Rush art keeps real collision objects visible at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.install();
    await page.route('**/assets/shard-rush/*.png*', route => route.abort());
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/shard-rush.html');
    await expect(page.locator('body')).toHaveClass(/rush-art-unavailable/);
    const sample = page.locator('.rush-samples [data-drop="shard"]');
    await expect(sample).toBeVisible();
    expect(await sample.evaluate(node => getComputedStyle(node,'::before').content)).toBe('"+120"');
    await page.locator('#overlayStartButton').click();
    await page.evaluate(() => {
      drops.length = 0;
      state.spawnTimer = 999;
      drops.push({ type: 'shard', x: 350, y: 250, size: 62, speed: 0, spin: 0 });
      drops.push({ type: 'fud', x: 900, y: 250, size: 70, speed: 0, spin: 0 });
      draw();
    });
    const colors = await page.evaluate(() => [
      [350, 250 * canvas.height / 720 - 15], [900, 250 * canvas.height / 720 + 20],
      [state.collectorX - 40, 640 * canvas.height / 720],
    ].map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data)));
    expect(colors).toEqual([[18, 70, 45, 255], [77, 21, 29, 255], [21, 62, 48, 255]]);
    await page.screenshot({ path: info.outputPath('fallback-playfield.png') });
    // Move the actual reward into contact with the native collector, then a hazard.
    await page.evaluate(() => { drops[0].x = state.collectorX; drops[0].y = 632; });
    await page.clock.runFor(50);
    expect(await page.evaluate(() => state.score)).toBe(120);
    await page.evaluate(() => { drops[0].x = state.collectorX; drops[0].y = 632; });
    await page.clock.runFor(50);
    expect(await page.evaluate(() => state.hazardsHit)).toBe(1);
    expect(await page.evaluate(() => state.score)).toBe(0);
    expect(errors).toEqual([]);
  });
}
