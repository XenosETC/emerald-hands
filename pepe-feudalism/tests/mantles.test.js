import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {chooseClass} from '../classes.js';
import {resolveBattle} from '../battle-outcome.js';
import {createBattle,stepBattle} from '../combat.js';
import {heroStats} from '../hero-stats.js';
import {activeMantle,toggleLegend,triggerMantle,trialSet} from '../legendary.js';
import {mantleProgress} from '../legendary-armor.js';

const load=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
function settle(state,destination,won=true,practice=false){
  const b=createBattle(state,destination==='outpost'?'outpost':'hunt');
  b.destination=destination;
  if(practice)b.practice={};
  return resolveBattle(state,b,won);
}

for(const [path,source,armor,first,last] of [
  ['vanguard','outpost','vanguardMantle','Cinder Mantle','Caldera Mantle'],
  ['tideblade','highpass','tidebladeMantle','Moonwake Mantle','Tempest Mantle'],
  ['warden','jadeforest','wardenMantle','Wildroot Mantle','Worldtree Mantle']
]){
  test(path+' armor unlocks with its commander relic and evolves without its weapon',()=>{
    let s=load({...newCampaign(),classId:path,armor:'leather',armors:['leather']});
    assert.equal(toggleLegend(s,armor),false);
    assert.equal(activeMantle(s),null);
    assert.deepEqual(settle(s,source).mantleLoot,[first]);
    assert.equal(toggleLegend(s,armor),true);
    assert.equal(activeMantle(s).name,first);
    assert.equal(createBattle(s,'hunt').hero.armorReduction,2);
    assert.equal(settle(s,'hunt',true,true),null);
    assert.equal(settle(s,'hunt',false).armorEvolution,undefined);
    assert.deepEqual(s.mantleWins,{});
    for(let wins=1;wins<=6;wins++){
      const rank=wins<2?1:wins<5?2:3;
      const report=settle(s,'hunt');
      s=load(s);
      assert.equal(report.armorEvolution.rank,rank);
      assert.equal(report.armorEvolution.upgraded,wins===2||wins===5);
      assert.equal(activeMantle(s).rank,rank);
      assert.equal(s.mantleWins[armor],Math.min(wins,5));
      assert.equal(mantleProgress(s,armor).upcoming?.rank,rank<3?rank+1:undefined);
      assert.equal(s.armor,'leather');
      assert.deepEqual(s.weaponWins,{});
    }
    assert.equal(activeMantle(s).name,last);
    const full=heroStats(s);
    assert.equal(full.armorReduction,3);
    assert.equal(toggleLegend(s,armor),true);
    const base=heroStats(s);
    assert.equal(base.armorReduction,1);
    if(path==='warden')assert.equal(full.wisdom,base.wisdom+2);
    if(path==='vanguard')assert.equal(full.max,base.max+30);
    if(path==='tideblade')assert.equal(full.speed,base.speed+12);
    assert.equal(settle(s,'hunt').armorEvolution,undefined);
  });
}

test('a prior conquest restores its armor and dormant selections stay separate from active perks',()=>{
  const s=load({...newCampaign(),classId:'vanguard',owned:['home','outpost'],
    mantles:['vanguardMantle','vanguardMantle','wardenMantle','constructor'],
    mantleWins:{vanguardMantle:65,wardenMantle:5,other:4}});
  assert.deepEqual(s.mantles,['vanguardMantle']);
  assert.deepEqual(s.mantleWins,{vanguardMantle:5});
  chooseClass(s,'warden');
  assert.equal(activeMantle(s),null);
  assert.equal(toggleLegend(s,'vanguardMantle'),false);
  assert.equal(toggleLegend(s,'wardenMantle'),false);
  assert.equal(mantleProgress(s,'__proto__'),null);
  chooseClass(s,'vanguard');
  assert.equal(activeMantle(s).rank,3);
  for(const value of ['5',true,-3,2.3,[5]]){
    const sanitized=load({...s,mantleWins:{vanguardMantle:value}});
    assert.equal(activeMantle(sanitized).rank,1);
  }
});

function trial(path,rank=3){
  return createBattle({...newCampaign(),...trialSet(path,rank),army:[]},'hunt');
}

test('a real hit triggers Forge Ward once and a fresh battle resets the perk',()=>{
  const b=trial('vanguard');
  const foe=b.units.find(u=>u.team===1);
  Object.assign(foe,{x:b.hero.x+32,y:b.hero.y,damage:18});
  b.hero.hp=b.hero.max/2+1;
  assert.equal(triggerMantle(b),false);
  stepBattle(b,1/60);
  assert.equal(b.mantleUsed,true);
  assert.equal(b.hero.bastion.hp,65);
  assert.equal(triggerMantle(b),false);
  const fresh=trial('vanguard');
  fresh.hero.hp=1;
  assert.equal(triggerMantle(fresh),true);
});

test('Second Wind readies only Z and X, never revives or grants excess mana',()=>{
  for(const rank of [1,2,3]){
    const b=trial('tideblade',rank);
    Object.assign(b,{z:5,x:8,v:9,q:4,e:3});
    b.hero.hp=0;
    assert.equal(triggerMantle(b),false);
    b.hero.hp=b.hero.max/2;
    b.hero.mp=b.hero.maxMp-5;
    assert.equal(triggerMantle(b),rank===3);
    assert.equal(b.hero.mp,b.hero.maxMp-(rank===3?0:5));
    assert.deepEqual([b.z,b.x,b.v,b.q,b.e],rank===3?[0,0,9,4,3]:[5,8,9,4,3]);
  }
});

test('Lifebloom heals only living allies in range and leaves structures untouched',()=>{
  const b=trial('warden');
  b.hero.hp=30;
  const allies=[{}, {x:b.hero.x+251}, {hp:0}, {structure:true}, {team:1}].map(diff=>({
    x:b.hero.x+250,y:b.hero.y,hp:15,max:45,team:0,...diff
  }));
  b.units.push(...allies);
  assert.ok(triggerMantle(b));
  assert.equal(b.hero.hp,70);
  assert.deepEqual(allies.map(u=>u.hp),[45,15,0,15,15]);
  assert.equal(triggerMantle(b),false);
});
