import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FORD,fordVisible,fordOpen,onLand,startExploration,stepExploration,nearbySite,
  walkTo,resolvePatrol,distance
} from '../exploration.js';
import {NODES,route,startTravel,stepTravel} from '../world.js';
import {newCampaign,settle,migrateSave} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {scout} from '../scouting.js';
import {createBattle,stepBattle} from '../combat.js';
import {resolveBattle} from '../battle-outcome.js';
import {configureEncounter} from '../encounters.js';

const campaign=()=>hydrateAdventure({...newCampaign(),location:'home'});
const walkFromHome=()=>startExploration(campaign(),()=>.5);
test('all road stops have a walkable departure within visiting distance',()=>{
  const state=campaign();
  for(const node of NODES){
    state.location=node.id;
    const walk=startExploration(state,()=>.5);
    assert.ok(onLand(node)&&onLand(walk),node.id);
    assert.equal(nearbySite(walk,state).id,node.id);
    assert.equal(walkTo(walk,node,node.id),true);
    let result;
    for(let i=0;i<20&&!result;i++)result=stepExploration(walk,{},.05);
    assert.equal(result?.site,node.id,node.id);
  }
});

test('manual steering cancels a click, normalizes diagonal speed and stops at the coast',()=>{
  const walk=walkFromHome(),origin={...walk};
  assert.ok(walkTo(walk,FORD));
  stepExploration(walk,{w:true,d:true},.1);
  assert.equal(walk.target,null);
  assert.ok(Math.abs(distance(walk,origin)-34)<.001);
  assert.equal(walkTo(walk,{x:0,y:10}),false);
  walk.patrols=[];
  let result;
  for(let i=0;i<60&&!result;i++)result=stepExploration(walk,{s:true},.1);
  assert.equal(result.kind,'coast');
  assert.ok(onLand(walk));
  assert.equal(walk.moving,false);
});

test('patrol positions vary, contact needs movement and evasion protects distance, not time',()=>{
  const walk=walkFromHome(),p=walk.patrols[0];
  const other=startExploration(campaign(),()=>.2).patrols[0];
  assert.notEqual(other.id,p.id);assert.notEqual(other.x,p.x);
  walk.x=p.x;walk.y=p.y;
  assert.equal(stepExploration(walk,{},.01),undefined);
  assert.equal(stepExploration(walk,{d:true},.01).kind,'encounter');
  resolvePatrol(walk,p.index,false);
  assert.equal(walk.patrols.length,7);
  stepExploration(walk,{},.1);assert.equal(walk.grace,260);
  assert.equal(stepExploration(walk,{s:true},.05),undefined);
  assert.equal(walk.grace,243);
  resolvePatrol(walk,p.index,true);
  assert.equal(walk.patrols.length,6);
  assert.ok(!walk.patrols.includes(p));
});

test('the crossing requires a paid contract and a victory, without changing old saves',()=>{
  const state=campaign(),port=NODES.find(n=>n.id==='port');
  state.quests.briar='ready';
  assert.ok(!fordVisible(state));
  assert.equal(nearbySite(FORD,state),undefined);
  state.quests.briar='completed';
  assert.equal(nearbySite(FORD,state),FORD);
  assert.equal(fordOpen(state),false);
  assert.equal(scout(state,port).stops,2);
  state.fordCleared=true;
  const saved=hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(state))));
  assert.ok(fordOpen(saved));
  assert.deepEqual(route('port','home',saved),['port','home']);
  assert.deepEqual(route('home','port'),['home','hunt','port']);
  assert.equal(scout(saved,port).stops,1);
  const travel=startTravel('home','port',saved);
  for(let i=0;i<17;i++)stepTravel(travel,.1);
  assert.equal(travel.y,port.y);
});

test('retreat from a patrol keeps survivors and cannot be farmed for relief gold',()=>{
  const state=campaign();
  settle(state,'hunt',false,['archer'],false);
  assert.equal(state.gold,140);
  assert.deepEqual(state.army,['archer']);
  settle(state,'hunt',false,['archer']);
  assert.equal(state.gold,165);
});

function reachWarning(){
  const b=createBattle(campaign(),'hunt');
  configureEncounter(b,'willow');
  for(let i=0;i<140;i++)stepBattle(b,1/60);
  assert.equal(b.volley.target.x,b.hero.x);
  return b;
}
test('the tower locks its aim, hits once and respects armor',()=>{
  const b=reachWarning();
  b.hero.armorReduction=5;
  for(let i=0;i<115;i++)stepBattle(b,1/60);
  assert.equal(b.hero.hp,b.hero.max-29);
  assert.equal(b.volley.target,null);
  assert.ok(b.effects.some(e=>e.damageNumber&&e.amount===29));
});
test('steering dodges the volley and killing the captain cancels the warning',()=>{
  for(const kill of [false,true]){
    const b=reachWarning();
    if(kill)b.units.find(u=>u.captain).hp=0;
    for(let i=0;i<115;i++)stepBattle(b,1/60,{s:!kill});
    assert.equal(b.hero.hp,b.hero.max);
    if(kill)assert.equal(b.volley,null);
    else assert.ok(b.effects.some(e=>e.text==='DODGED'));
  }
  const patrol=createBattle(campaign(),'hunt');
  configureEncounter(patrol,'raiders');
  assert.equal(patrol.volley,undefined);
});

test('a patrol victory preserves Briar, regional gear and uncommitted reserves',()=>{
  const state=campaign();
  state.quests.briar='active';
  state.army=Array(13).fill('guard');
  state.armyXp=state.army.map(()=>0);
  const b=createBattle(state,'hunt');
  b.destination='scouts';b.fieldEvent={index:1};
  configureEncounter(b,b.destination);
  const report=resolveBattle(state,b,true);
  assert.equal(report.gold,85);
  assert.deepEqual(report.loot,['jade','potion']);
  assert.equal(report.equipment,undefined);
  assert.equal(report.armorLoot,undefined);
  assert.equal(report.weaponLoot,undefined);
  assert.equal(state.quests.briar,'active');
  assert.deepEqual(state.armyXp,[...Array(12).fill(1),0]);
  assert.ok(!fordVisible(state));
});

test('a failed challenge leaves the ford defended and the road locked',()=>{
  const state=campaign();
  state.quests.briar='completed';
  const b=createBattle(state,'hunt');
  b.destination='willow';b.fieldEvent=FORD;
  configureEncounter(b,b.destination);
  const report=resolveBattle(state,b,false);
  assert.equal(report.gold,0);
  assert.ok(!report.roadOpened);
  assert.ok(!fordOpen(state));
  assert.deepEqual(route('home','port',state),['home','hunt','port']);
});
