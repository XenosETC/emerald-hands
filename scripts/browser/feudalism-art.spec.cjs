const {test,expect}=require('@playwright/test');

const towns = {
  home:'capital',mossford:'village',pearlport:'port',sunspire:'castle',
  frostford:'winterVillage',snowcastle:'winterCastle',cinderford:'frontier',keep:'corrupted'
};
const ready = async page => {
  await page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
};
test.use({hasTouch:true, viewport:{width:390,height:844}});

test('Every painted town has a working phone entrance and a working caption',async({page},info)=>{
  test.setTimeout(90000);
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const [id,theme] of Object.entries(towns)){
    await page.evaluate(location=>{
      const state=window.feudalismDiagnostics().campaign;
      localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify({...state,location,owned:['home','outpost','keep']}));
    },id);
    await page.reload();
    await ready(page);
    const state=await page.evaluate(()=>window.feudalismDiagnostics());
    expect(state.settlementScene).toBe(theme);
    expect(await page.evaluate(()=>performance.getEntriesByType('resource')
      .filter(e=>e.name.includes('/assets/town-')).map(e=>e.name.split('/').pop()))).toEqual(['town-'+theme+'-v3.webp']);
    const game=page.locator('#game'),box=await game.boundingBox();
    await game.screenshot({path:info.outputPath(theme+'.png')});
    const tap = async (name,dx,dy) => {
      const p=state.buildingTargets.find(n=>n.id===name);
      await page.touchscreen.tap(box.x+(p.x+dx)*box.width/1200,box.y+(p.y+dy)*box.height/640);
    };
    await tap('forge',0,0);
    await page.waitForFunction(()=>window.feudalismDiagnostics().scroll==='forge');
    await page.locator('#close-scroll').tap();
    await tap('gate',-72,72);
    await page.waitForFunction(()=>!window.feudalismDiagnostics().townMode);
    await expect(page.locator('#destinations option')).toHaveCount(18);
  }
  expect(errors).toEqual([]);
});

test('Map picker previews a distant castle without departing or obscuring the controls',async({page})=>{
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  await page.locator('#map-toggle').tap();
  for (const [width,height] of [[390,844],[844,390],[568,320],[1366,768]]) {
    await page.setViewportSize({width,height});
    await page.locator('#destinations').selectOption('snowcastle');
    const tools=await page.locator('#map-tools').boundingBox();
    const list=await page.locator('#destinations').boundingBox();
    expect(tools.y+tools.height <= list.y+1 || tools.x+tools.width <= list.x+1).toBeTruthy();
    await page.getByRole('button',{name:'Inspect',exact:true}).tap();
    await expect(page.locator('#panel-title')).toContainText('Wintercrown Castle');
    await page.locator('#close-scroll').tap();
    const d=await page.evaluate(()=>window.feudalismDiagnostics());
    expect(d.travel).toBeNull();
    expect(d.campaign.location).toBe('home');
  }
});

test('All eleven forge icons occupy the card without clipping',async({page})=>{
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  await page.getByRole('button',{name:'Forge',exact:true}).tap();
  for (const [label,count] of [['Weapons',5],['Armor',3],['Shields',3]]) {
    await page.locator('.gear-tabs').getByText(label,{exact:true}).tap();
    const icons=await page.locator('.gear-item>canvas').evaluateAll(images=>images.map(c=>{
      const {width:w,height:h}=c;
      const {data}=c.getContext('2d').getImageData(0,0,w,h);
      let painted=0,edge=0;
      for(let i=0;i<w*h;i++) if(data[4*i+3]>40){
        painted++;
        if(i<w||i>=w*h-w||i%w===0||i%w===w-1) edge++;
      }
      return {painted,edge};
    }));
    expect(icons).toHaveLength(count);
    for(const icon of icons){
      expect(icon.edge).toBe(0);
      expect(icon.painted).toBeGreaterThan(320);
    }
  }
});

test('Crown can model all class kits in all four poses without changing the campaign',async({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/pepe-feudalism/index.html');
  await ready(page);
  const read=()=>page.evaluate(()=>window.feudalismDiagnostics().campaign);
  const before=await read();
  await page.locator('#character-toggle').tap();
  await page.getByRole('button',{name:'Preview classes'}).tap();
  const canvas=page.locator('.path-hero[data-loaded]');
  await expect(canvas).toBeVisible();
  for(const tab of await page.locator('.path-tabs button').all()){
    await tab.tap();
    for(const pose of await page.locator('.pose-tabs button').all()){
      await pose.tap();
      const bounds=await canvas.evaluate(c=>{
        const {width:w,height:h}=c,{data}=c.getContext('2d').getImageData(0,0,w,h);
        let painted=0,edge=0;
        for(let i=0;i<w*h;i++) if(data[4*i+3]>64){
          painted++;
          if(i<w||i>=w*h-w||i%w===0||i%w===w-1)edge++;
        }
        return {painted,edge};
      });
      expect(bounds.painted).toBeGreaterThan(15000);
      expect(bounds.edge).toBe(0);
    }
    for(const skill of await page.locator('.path-skills button').all()){
      await skill.tap();
      await expect(skill).toHaveAttribute('aria-pressed','true');
    }
  }
  await page.locator('#close-scroll').tap();
  expect(await read()).toEqual(before);
  expect(errors).toEqual([]);
});

test('Troops attack independently while Crown accepts keyboard and mouse commands',async({page},info)=>{
  await page.clock.install();
  await page.addInitScript(()=>localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify({
    version:1,gold:140,level:1,wins:0,upgrade:0,weapon:'sword',weapons:['sword'],
    army:['spearman','spearman','archer'],armyXp:[0,0,0],owned:['home'],location:'hunt',journal:'Test battle'
  })));
  await page.goto('/pepe-feudalism/index.html');
  await page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
  await page.getByRole('button',{name:'Current destination',exact:true}).tap();
  await page.getByRole('button',{name:'Enter forest encounter',exact:true}).tap();
  const read=()=>page.evaluate(()=>window.feudalismDiagnostics().battle);
  const initial=await read();
  expect(initial.order).toBe('attack');
  await page.clock.runFor(750);
  const moving=await read();
  expect(moving.allies[0].x).toBeGreaterThan(initial.allies[0].x+15);
  expect(moving.hero.x).toBe(initial.hero.x);
  expect(moving.hero.swing).toBe(0);
  await expect(page.locator('#vitals')).toBeVisible();
  await page.screenshot({path:info.outputPath('phone-battle.png')});
  await page.setViewportSize({width:1280,height:800});
  const box=await page.locator('#game').boundingBox(),scale=Math.min(box.width/1200,box.height/640);
  const target=moving.targets[0];
  await page.mouse.click(box.x+box.width/2+(target.x-600)*scale,box.y+box.height/2+(target.y-370)*scale);
  expect((await read()).targetId).toBe(target.id);
  await page.keyboard.down('a');
  await page.clock.runFor(200);
  await page.keyboard.up('a');
  const manual=await read();
  expect(manual.hero.x).toBeLessThan(initial.hero.x);
  expect(manual.attack).toBe(false);
  expect(manual.targetId).toBeNull();
  for(const [index,order] of ['follow','hold','attack','retreat'].entries()){
    await page.keyboard.press(String(index+1));
    expect((await read()).order).toBe(order);
  }
  await page.keyboard.press('q');
  await page.keyboard.press('e');
  expect((await read()).hero.mp).toBeLessThan(60);
  await page.keyboard.press('p');
  const paused=await read();
  await page.clock.runFor(500);
  expect((await read()).hero.mp).toBe(paused.hero.mp);
  await page.keyboard.press('p');
  await page.clock.runFor(500);
  expect((await read()).hero.mp).toBeGreaterThan(paused.hero.mp);
});
