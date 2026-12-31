const {test,expect}=require('@playwright/test');
const {writeFileSync}=require('node:fs');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});

test('all nine mantles show behind Crown, without crossing his face or the edge of his portrait',async({page},info)=>{
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  const result=await page.evaluate(async()=>{
    const {trialSet,activeLegends,activeMantle}=await import('./legendary.js');
    const {kits,kitShield,kitWeapon}=await import('./class-kit.js');
    const {legendImage,mantleImage,evolutionImage}=await import('./legend-art.js');
    const {drawCrownFrame,crownAppearance,equippedPose}=await import('./crown-equipped.js');
    const {weaponSwing}=await import('./motion.js');
    await Promise.all([kitShield,kitWeapon,legendImage,mantleImage,evolutionImage].map(im=>im.decode()));
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    canvas.width=300;canvas.height=230;
    const sheet=document.createElement('canvas');
    sheet.width=4*canvas.width;sheet.height=9*canvas.height;
    const g=sheet.getContext('2d');
    g.fillStyle='#204537';g.fillRect(0,0,sheet.width,sheet.height);
    const errors=[];
    let row=0;
    for(const path of ['vanguard','tideblade','warden']){
      const appearance=crownAppearance(kits[path]);
      const crown=new Image();
      crown.src=appearance.src;
      await crown.decode();
      for(const rank of [1,2,3]){
        const trial=trialSet(path,rank);
        crown.weaponRank=rank;
        crown.relics=activeLegends(trial);
        for(let i=0;i<4;i++){
          const pose=equippedPose(i,appearance.key);
          const render=mantle=>{
            crown.mantle=mantle;
            ctx.clearRect(0,0,canvas.width,canvas.height);
            ctx.save();
            ctx.translate(i===2?150:130,210);
            drawCrownFrame(ctx,crown,pose,.25,0,weaponSwing('sword',i===2?.75:null));
            ctx.restore();
            return ctx.getImageData(0,0,canvas.width,canvas.height).data;
          };
          const base=render(null),dressed=render(activeMantle(trial));
          let changed=0,edge=0,face=0;
          for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
            const p=(y*canvas.width+x)*4;
            if(dressed[p+3]<140)continue;
            if(!x||!y||x===canvas.width-1||y===canvas.height-1)edge++;
            if(base[p+3]<40){
              changed++;
              if(y<116)face++;
            }
          }
          if(changed<120||edge||face)errors.push({path,rank,i,changed,edge,face});
          g.drawImage(canvas,i*canvas.width,row*canvas.height);
        }
        row++;
      }
    }
    return {errors,png:sheet.toDataURL().split(',')[1]};
  });
  writeFileSync(info.outputPath('mantle-poses.png'),Buffer.from(result.png,'base64'));
  expect(result.errors).toEqual([]);
});

test('a phone can preview rank III and equip its earned mantle without changing the weapon',async({page},info)=>{
  await page.setViewportSize({width:360,height:740});
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await page.evaluate(()=>{
    const s=window.feudalismDiagnostics().campaign;
    Object.assign(s,{legends:['wildscepter'],classId:'warden',mantleWins:{wardenMantle:2}});
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
  });
  await page.reload();await ready(page);
  await page.locator('#inventory-toggle').click();
  await button(page,'Legendary gear').click();
  const row=page.locator('[data-mantle=wardenMantle]');
  await expect(row).toHaveAttribute('data-armor-rank','2');
  await button(page,'Preview Worldtree Mantle').click();
  await expect(row).toContainText('Lifebloom');
  await expect(row).toContainText('2 / 5 battles');
  await button(page,'Equip Verdant Mantle').click();
  await expect(button(page,'Remove Verdant Mantle')).toHaveAttribute('aria-pressed','true');
  await row.scrollIntoViewIfNeeded();
  expect(await row.evaluate(el=>el.getBoundingClientRect().right)).toBeLessThanOrEqual(360);
  await page.screenshot({path:info.outputPath('mantle-phone.png')});
  await page.reload();await ready(page);
  const {campaign,crownArt}=await read(page);
  expect(campaign.mantles).toEqual(['wardenMantle']);
  expect(campaign.relics).toEqual([]);
  expect(crownArt.mantle).toMatchObject({name:'Verdant Mantle',rank:2});
  await page.locator('#inventory-toggle').click();
  await expect(page.locator('.relic-summary').first()).toContainText('Verdant Mantle');
});

test('simultaneous armor and weapon upgrades fit a phone report and loaned ranks stay in training',async({page},info)=>{
  test.setTimeout(60000);
  await page.clock.install();
  await page.setViewportSize({width:360,height:740});
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await page.evaluate(()=>{
    const s=window.feudalismDiagnostics().campaign;
    Object.assign(s,{classId:'vanguard',level:6,wins:10,location:'hunt',classLook:true,
      legends:['forgehammer'],relics:['forgehammer'],weaponWins:{forgehammer:4},
      mantles:['vanguardMantle'],mantleWins:{vanguardMantle:4},
      army:Array(9).fill('guard'),armyXp:Array(9).fill(3),armyOrigins:Array(9).fill('home')});
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
  });
  await page.reload();await ready(page);
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1500));
  await button(page,'Current destination').click();
  await button(page,'Enter forest encounter').click();
  for(let i=0;i<24&&(await read(page)).battle;i++)await page.clock.runFor(1000);
  await expect(page.locator('.mantle-result')).toContainText('Armor evolved! Caldera Mantle');
  await expect(page.locator('.evolution-result')).toContainText('Weapon evolved! Caldera Maul');
  await page.screenshot({path:info.outputPath('mantle-evolution.png')});
  for(const [width,height] of [[320,640],[568,320]]){
    await page.setViewportSize({width,height});
    const box=await page.locator('#battle-report').evaluate(el=>({
      top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,
      overflow:el.scrollWidth-el.clientWidth,scrollable:el.scrollHeight>el.clientHeight
    }));
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(height);
    expect(box.overflow).toBe(0);
    expect(box.scrollable).toBe(true);
    const back=button(page,'Return to Crownhaven');
    await back.scrollIntoViewIfNeeded();
    await expect(back).toBeInViewport({ratio:.95});
  }
  await button(page,'Return to Crownhaven').click();
  await page.clock.resume();
  await page.setViewportSize({width:1440,height:960});
  await button(page,'Enter Crownhaven').click();
  await page.locator('#close-scroll').click();
  await button(page,'Class training').click();
  await button(page,'G · Ultimate').click();
  await page.locator('[data-opponent=keep]').click();
  await button(page,'Rank II').click();
  await expect(page.locator('.path-kit')).toContainText('Embercrest Mantle');
  await page.screenshot({path:info.outputPath('mantle-trial.png')});
  await page.locator('.try-ultimate').click();await ready(page);
  expect((await read(page)).crownArt.mantle.name).toBe('Embercrest Mantle');
  await button(page,'End practice').click();
  expect((await read(page)).crownArt.mantle.name).toBe('Caldera Mantle');
});
