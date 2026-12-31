import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave,canMarch,settle} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {garrisonIncome,changePost} from '../dominion.js';
import {BANDS,occupied,advanceWar} from '../warfare.js';
import {route} from '../world.js';
import {resolveBattle} from '../battle-outcome.js';
import {frontBattle,musterBand} from '../war-battles.js';
import {siegeDrill,drillDefaults} from '../siege-drills.js';
import {configureSiege} from '../siege.js';
import {createBattle,stepBattle} from '../combat.js';
import {kingdomIncome} from '../kingdom.js';

const save=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
const game=(held=['outpost'],extra={})=>hydrateAdventure({
 ...newCampaign(),owned:['home',...held],...extra
});
function raid(s){
 advanceWar(s);advanceWar(s);
 assert.ok(s.war.threat);
 return s.war.threat;
}
function play(b){
 for(let i=0;i<60*120&&!b.result;i++)stepBattle(b,1/60,{' ':true});
 assert.ok(b.result);
 return b.result==='victory';
}

test('peace, warnings and final decisions only advance during campaign turns',()=>{
 const s=game([]);
 assert.equal(advanceWar(s),'');
 assert.equal(s.war.turn,0);
 settle(s,'outpost',true,s.army);
 assert.equal(advanceWar(s),'');
 assert.match(advanceWar(s),/Iron Herons/);
 const t=s.war.threat;
 assert.equal(t.left,3);
 s.kingdom.beacons=1;
 assert.deepEqual(save(s).war,s.war);
 advanceWar(s);
 advanceWar(s);
 assert.equal(frontBattle(s,'intercept'),null);
 assert.equal(t.left,1);
 assert.match(advanceWar(s),/seized/);
 assert.equal(s.war.threat,null);
 assert.equal(s.war.losses,1);
 assert.ok(occupied(s,'outpost'));
 assert.ok(canMarch(s,'outpost'));
 assert.equal(advanceWar(s),'');
});

test('occupying Reedwatch while Crown still holds Ashfang never invalidates a save',()=>{
 const s=game(['outpost','keep'],{kingdom:{beacons:2,trade:1},officers:['outpost'],officer:'outpost'});
 const t=raid(s);
 assert.equal(t.total,5);
 assert.equal(t.site,'outpost');
 assert.ok(changePost(s,t.site,'station',true,0));
 assert.ok(changePost(s,t.site,'tax',true));
 const prisoner=structuredClone(s.garrison.outpost);
 const b=frontBattle(s,'defend');
 const result=resolveBattle(s,b,false);
 assert.match(result.war,/captive/);
 assert.ok(!s.owned.includes('outpost'));
 assert.equal(s.officerLoyalty.outpost.score,30);
 assert.equal(garrisonIncome(s),0);
 assert.equal(kingdomIncome(s),5);
 assert.equal(changePost(s,t.site,'recall',true),false);
 const occupiedSave=save(s);
 assert.deepEqual(occupiedSave.owned,['home','keep']);
 assert.equal(occupiedSave.officer,'outpost');
 assert.equal(occupiedSave.kingdom.beacons,2);
 assert.ok(route('mossford','outpost',occupiedSave).length>2);
 assert.equal(resolveBattle(s,b,false),null);
 assert.equal(s.war.losses,1);
 const siege=createBattle(occupiedSave,'outpost');
 siege.destination='outpost';
 musterBand(siege,'outpost',true);
 configureSiege(siege);
 assert.equal(siege.siege.garrison[0].captain,'Captain Fen');
 assert.equal(siege.siege.commander??null,null);
 const retaken=resolveBattle(occupiedSave,siege,true);
 assert.match(retaken.conquest,/free/);
 assert.equal(occupiedSave.claims.length,2);
 assert.deepEqual(save(occupiedSave).garrison.outpost,prisoner);
 assert.equal(garrisonIncome(occupiedSave),8);
 assert.equal(kingdomIncome(occupiedSave),10);
 assert.deepEqual(route('mossford','outpost',occupiedSave),['mossford','outpost']);
});

test('field interception is a real faction encounter and advances loyalty without castle drops',()=>{
 for(const id of Object.keys(BANDS)){
  const held=id==='keep'?['outpost','keep']:[id];
  const s=game(held,{army:Array(12).fill('guard'),armyXp:Array(12).fill(3),
   armyOrigins:Array(12).fill('sunspire'),legends:['crescentsaber'],officers:['highpass'],officer:'highpass'});
  if(id==='keep')s.war.last='outpost';
  assert.equal(raid(s).site,id);
  const b=frontBattle(s,'intercept');
  assert.equal(b.units.find(u=>u.team===1).captain,BANDS[id].leader);
  assert.ok(play(b),id);
  const result=resolveBattle(s,b,true);
  assert.match(result.war,/on the march/);
  assert.equal(s.war.repelled,1);
  assert.equal(s.officerLoyalty.highpass.score,55);
  assert.equal(result.campaignComplete,false);
  assert.equal(result.legendLoot,undefined);
  assert.equal(result.conquest,undefined);
  assert.equal(raid(s).strength,2);
 }
});

test('opening a second front prefers an exposed region, then avoids immediate repeats',()=>{
 const s=game(['outpost','thornhold','rimewall']);
 changePost(s,'outpost','station',true,0);
 changePost(s,'thornhold','station',true,0);
 changePost(s,'thornhold','tax',true);
 assert.equal(raid(s).site,'rimewall');
 const b=frontBattle(s,'intercept');
 const result=resolveBattle(s,b,false);
 assert.match(result.war,/Final turn/);
 assert.equal(s.war.threat.left,1);
 assert.equal(frontBattle(s,'intercept'),null);
 resolveBattle(s,frontBattle(s,'defend'),true);
 assert.equal(raid(s).site,'thornhold');
});

test('malformed invasion fields are discarded and practice does not advance a live threat',()=>{
 const s=game(['outpost'],{war:{turn:Infinity,threat:{site:'keep',strength:2,total:4,left:30},log:['abc',42]}});
 assert.equal(s.war.threat,null);
 assert.equal(s.war.turn,0);
 raid(s);
 const before=structuredClone(s);
 for(const mode of ['defend','veteran']){
  const b=siegeDrill({...drillDefaults,mode});
  assert.equal(b.defense.veteran,mode==='veteran');
  assert.equal(resolveBattle(s,b,play(b)),null);
 }
 assert.deepEqual(s,before);
});

test('capturing the last fort while another falls does not announce unification',()=>{
 const s=game(['outpost','thornhold','rimewall']);
 const t=raid(s);
 t.left=1;
 const b=createBattle(s,'keep');
 b.destination='keep';
 const result=resolveBattle(s,b,true);
 assert.ok(result.conquest);
 assert.ok(occupied(s,t.site));
 assert.ok(s.owned.includes('keep'));
 assert.equal(result.unified,false);
});

test('every mix of occupied and held forts leaves a way home and a route to reconquest',()=>{
 const claims=Object.keys(BANDS);
 for(let mask=0;mask<2**claims.length;mask++){
  const held=claims.filter((id,i)=>mask&(1<<i));
  const s=save(game(held,{claims,war:{losses:claims.length-held.length},kingdom:{trade:3}}));
  assert.equal(kingdomIncome(s),14*held.length);
  for(const id of claims){
   assert.ok(route('home',id,s).length>1,id);
   assert.ok(route(id,'home',s).length>1,id);
   assert.equal(canMarch(s,id),!held.includes(id));
   assert.equal(occupied(s,id),!held.includes(id));
  }
 }
});
