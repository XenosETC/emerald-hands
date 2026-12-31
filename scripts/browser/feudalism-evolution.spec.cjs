const {test,expect}=require('@playwright/test');
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});

// Seed the prior battles, then earn each threshold in the running campaign.
for(const [wins,rank,name] of [[1,2,'Embercrest Maul'],[4,3,'Caldera Maul']]){
  test('Briar victory evolves and saves '+name,async({page},info)=>{
    test.setTimeout(50000);
    await page.clock.install();
    await page.goto('/pepe-feudalism/index.html');await ready(page);
    await page.evaluate(wins=>{
      const s=window.feudalismDiagnostics().campaign;
      Object.assign(s,{classId:'vanguard',classLook:true,branch:2,level:6,wins:10,location:'hunt',
        legends:['forgehammer'],relics:['forgehammer'],weaponWins:{forgehammer:wins},
        army:Array(9).fill('guard'),armyXp:Array(9).fill(3),armyOrigins:Array(9).fill('home')});
      localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
    },wins);
    await page.reload();await ready(page);
    expect((await read(page)).crownArt.weaponRank).toBe(rank-1);
    await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now())+1800));
    await button(page,'Current destination').click();
    await button(page,'Enter forest encounter').click();
    for(let i=0;i<24&&(await read(page)).battle;i++)await page.clock.runFor(1000);
    const {report}=await read(page);
    expect(report).toMatchObject({won:true,evolution:{id:'forgehammer',wins:wins+1,name,rank,upgraded:true}});
    await expect(page.locator('.evolution-result')).toContainText('Weapon evolved! '+name);
    await page.screenshot({path:info.outputPath('rank-up-'+rank+'.png')});
    await page.clock.resume();await page.reload();await ready(page);
    expect((await read(page)).crownArt.weaponRank).toBe(rank);
    await page.locator('#inventory-toggle').click();
    await expect(page.locator('.relic-summary')).toContainText(name);
    await button(page,'Legendary gear').click();
    await expect(page.locator('[data-relic=forgehammer]')).toHaveAttribute('data-weapon-rank',String(rank));
    await expect(page.locator('.weapon-evolution').first()).toContainText(rank===3?'Fully evolved':'2 / 5 battles won');
    await page.screenshot({path:info.outputPath('weapon-'+rank+'.png')});
  });
}
