import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {stepBattle} from '../combat.js';
import {defenseHint,defenseReport} from '../defense.js';
import {frontBattle} from '../war-battles.js';
import {resolveBattle} from '../battle-outcome.js';
import {sendRelief} from '../relief.js';
import {siegeDrill,drillDefaults} from '../siege-drills.js';
import {HOUSE_NAMES} from '../rivalries.js';

function invasion(ally,site='outpost',pact='alliance'){
  const army=Array(13).fill('guard');
  return hydrateAdventure({...newCampaign(),owned:['home',site],army,
    armyXp:army.map(()=>0),armyOrigins:army.map(()=>'home'),
    war:{threat:{site,total:3,left:3,strength:1}},
    diplomacy:ally?{[ally]:{pact,turns:1,standing:55}}:{}});
}
function clearWave(b){
  for(const u of b.units)if(u.team===1)u.hp=0;
  stepBattle(b,1/60);
  const hint=defenseHint(b);
  for(let i=0;i<140&&b.defense.next!=null;i++)stepBattle(b,1/60);
  return hint;
}
const helpers=b=>b.units.filter(u=>u.volunteer);

test('the four allies send distinct regional volunteers exactly once in wave two',()=>{
  for(const [ally,types] of Object.entries({
    outpost:['spearman','archer'],thornhold:['frogGuardian','holyMage'],
    rimewall:['holyKnight','archer'],keep:['shadowKnight','shadowMage']
  })){
    const s=invasion(ally,ally==='outpost'?'thornhold':'outpost');
    const b=frontBattle(s,'defend');
    assert.equal(helpers(b).length,0);
    assert.match(clearWave(b),/Allies on the way/);
    assert.equal(b.defense.wave,2);
    sendRelief(b);
    const squad=helpers(b);
    assert.deepEqual(squad.map(u=>u.type),types);
    assert.deepEqual(squad.map(u=>u.volunteer),[1,3]);
    assert.ok(squad.every(u=>u.x>=220&&u.y>=300),'relief must clear the castle and HUD');
    assert.ok(squad.every(u=>u.team===0&&u.origin===ally&&u.regiment&&u.hp>0));
    assert.ok(b.effects.some(e=>e.reinforcement&&e.text.includes(HOUSE_NAMES[ally])));
    clearWave(b);
    assert.equal(b.defense.wave,3);
    assert.equal(helpers(b).length,2);
    assert.equal(new Set(b.units.map(u=>u.id)).size,b.units.length);
    assert.ok(defenseReport(b).includes(HOUSE_NAMES[ally]));
  }
});

test('no extra troops for neutral relations, a truce, the attacking faction or a borrowed army',()=>{
  for(const s of [invasion(null),invasion('keep','outpost','truce'),invasion('outpost')]){
    const b=frontBattle(s,'defend');
    assert.match(clearWave(b),/Regroup/);
    assert.equal(helpers(b).length,0);
    assert.doesNotMatch(defenseReport(b),/volunteers/);
  }
  const drill=siegeDrill({...drillDefaults,mode:'defend'});
  drill.defense.relief='keep';
  clearWave(drill);
  assert.equal(helpers(drill).length,0);
});

test('relief leaves reserves, veteran credit and the campaign loss count to Crown’s own troops',()=>{
  const s=invasion('keep');
  const b=frontBattle(s,'defend');
  clearWave(b);
  assert.equal(b.reserves.length,1);
  b.units.find(u=>u.team===0&&!u.hero&&!u.volunteer).hp=0;
  stepBattle(b,1/60);
  assert.equal(b.reserves.length,0);
  helpers(b)[0].hp=0;
  clearWave(b);
  clearWave(b);
  assert.equal(b.result,'victory');
  const report=resolveBattle(s,b,true);
  assert.equal(report.survivors,12);
  assert.equal(report.losses,1);
  assert.equal(report.promotions,12);
  assert.equal(s.army.length,12);
  assert.ok(s.army.every(t=>t==='guard'));
  assert.match(report.defense,/Ashfang Loyalists sent 2 volunteers/);
  assert.equal(s.diplomacy.keep.pact,null);
});
