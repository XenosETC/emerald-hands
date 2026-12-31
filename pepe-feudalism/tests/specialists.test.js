import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {stepBattle} from '../combat.js';
import {resolveBattle} from '../battle-outcome.js';
import {drillDefaults,drillRoster,siegeDrill} from '../siege-drills.js';
import {ELITES} from '../elite-regiments.js';

test('old siege setups keep their ordinary roster and reject unknown specialists',()=>{
 const regular=drillRoster('snowcastle');
 assert.deepEqual(drillRoster('snowcastle',drillDefaults.specialists),regular);
 assert.deepEqual(regular.borrowed,[]);
 assert.equal(regular.army.length,12);
 assert.equal(regular.armyOrigins.filter(id=>id==='snowcastle').length,11);
 for(const specialists of [null,'toString','none',[],['keep']])
  assert.equal(siegeDrill({...drillDefaults,specialists}),null);
});

test('each specialist preview exactly matches its three borrowed elite soldiers',()=>{
 for(const [id,elite] of Object.entries(ELITES)){
  const roster=drillRoster('home',id);
  const b=siegeDrill({...drillDefaults,specialists:id,origin:'home',officer:null});
  assert.deepEqual(roster.borrowed,[{id,count:3}]);
  assert.deepEqual(b.practice.player.army,roster.army);
  assert.deepEqual(b.practice.player.armyOrigins,roster.armyOrigins);
  const line=b.units.filter(u=>u.team===0&&!u.hero);
  assert.equal(line.length,12);
  assert.equal(line.filter(u=>u.elite===id&&u.type===elite.base&&u.origin===elite.origin).length,3);
  assert.equal(line.filter(u=>u.origin==='home').length,8);
  assert.ok(line.some(u=>u.type==='holyMage'&&u.origin==='sunspire'));
  assert.ok(!b.officer);
 }
});

test('specialists contribute favored troops and keep commander rematch rules',()=>{
 const setup={...drillDefaults,origin:'home',specialists:'highpass'};
 const b=siegeDrill(setup);
 stepBattle(b,1/60);
 assert.equal(b.officer.favored,3);
 assert.equal(siegeDrill({...setup,officer:'outpost'}),null);
 assert.equal(siegeDrill({...setup,officer:'outpost',mode:'defend'}).officer.id,'outpost');
});

test('all four regiments fight together in both siege roles without touching the campaign',()=>{
 const s=hydrateAdventure(newCampaign());
 const before=structuredClone(s);
 for(const mode of ['attack','defend','veteran']){
  const b=siegeDrill({...drillDefaults,specialists:'mixed',mode});
  assert.deepEqual(b.units.filter(u=>u.elite).map(u=>u.elite).sort(),Object.keys(ELITES).sort());
  assert.equal(b.practice.player.army.length,12);
  assert.deepEqual(b.practice.player.oaths,{});
  while(!b.result&&b.time<110)stepBattle(b,1/60);
  assert.ok(b.result);
  assert.ok(b.officer.casts>0);
  assert.equal(resolveBattle(s,b,b.result==='victory'),null);
  assert.deepEqual(s,before);
 }
});
