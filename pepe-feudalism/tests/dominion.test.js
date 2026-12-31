import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave,validSave,settle,canMarch,recruit} from '../campaign.js';
import {acceptQuest,claimQuest,hydrateAdventure} from '../adventure.js';
import {changePost,garrisonIncome} from '../dominion.js';
import {FORTS} from '../forts.js';
import {resolveBattle} from '../battle-outcome.js';
import {createBattle,stepBattle} from '../combat.js';
import {configureEncounter} from '../encounters.js';
import {route} from '../world.js';
import {siegeDrill,drillDefaults,drillReport} from '../siege-drills.js';
import {scout} from '../scouting.js';
import {NODES} from '../world-data.js';

const campaign=()=>hydrateAdventure(newCampaign());
function win(s,id){
 const b=createBattle(s,id);
 b.destination=id;
 configureEncounter(b,id);
 return resolveBattle(s,b,true);
}

test('four independent road rewards, Ashfang crossing requirement, conquest and contracts survive reload',()=>{
 const s=campaign();
 assert.equal(canMarch(s,'keep'),false);
 for(const [id,fort] of Object.entries(FORTS)){
  assert.ok(route(...fort.road,s).length>2);
  assert.ok(canMarch(s,id));
  const r=win(s,id);
  assert.equal(r.gold,fort.gold);
  assert.match(r.conquest,/captured/);
  assert.equal(!!r.unified,id==='keep');
  assert.deepEqual(route(...fort.road,s),fort.road);
  assert.equal(canMarch(s,id),false);
  assert.equal(settle(s,id,true,[]),false);
  assert.ok(validSave(s));
 }
 const saved=hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
 assert.deepEqual(saved.owned,s.owned);
 assert.equal(acceptQuest(saved,'rimewall','snowcastle'),true);
 assert.equal(claimQuest(saved,'rimewall','snowcastle'),true);
 assert.equal(claimQuest(saved,'rimewall','snowcastle'),false);
 assert.equal(acceptQuest(saved,'thornhold','mossford'),true);
 assert.equal(saved.quests.thornhold,'ready');
 assert.equal(migrateSave({...saved,owned:['home','keep','rimewall']}),null);
});

test('stationing preserves one soldier and their veterancy, with no duplication or over-cap recall',()=>{
 const s=campaign();
 s.owned.push('rimewall');s.armyOrigins[0]='pearlport';s.armyXp[0]=2;
 assert.equal(changePost(s,'keep','station',true,0),false);
 assert.equal(changePost(s,'rimewall','station',false,0),false);
 assert.equal(changePost(s,'rimewall','station',true,-1),false);
 assert.ok(changePost(s,'rimewall','station',true,0));
 assert.equal(changePost(s,'rimewall','station',true,0),false);
 assert.equal(s.army.length,2);
 assert.deepEqual(s.garrison.rimewall,{origin:'pearlport',type:'spearman',xp:2,role:'support'});
 const save=hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
 save.gold=2500;
 while(save.army.length<36)assert.ok(recruit(save,'spearman'));
 assert.equal(changePost(save,'rimewall','recall',true),false);
 assert.ok(changePost(save,'rimewall','tribute',true)===false);
 save.army.pop();save.armyXp.pop();save.armyOrigins.pop();
 assert.ok(changePost(save,'rimewall','recall',true));
 assert.equal(changePost(save,'rimewall','recall',true),false);
 assert.equal(save.armyOrigins.at(-1),'pearlport');
 assert.equal(save.armyXp.at(-1),2);
 assert.ok(validSave(save));
});

test('stationed support reaches reserves, tribute replaces support and only pays for victories',()=>{
 const s=campaign();
 s.owned.push('rimewall');
 s.gold=1200;s.armyXp[0]=3;
 while(s.army.length<15)assert.ok(recruit(s,'archer'));
 const before=createBattle(s,'hunt').reserves[0].range;
 assert.ok(changePost(s,'rimewall','station',true,0));
 assert.equal(createBattle(s,'hunt').reserves[0].range,before+35);
 assert.equal(garrisonIncome(s),0);
 assert.ok(changePost(s,'rimewall','tax',true));
 assert.equal(createBattle(s,'hunt').reserves[0].range,before);
 assert.equal(garrisonIncome(s),20);
 const b=createBattle(s,'hunt');b.destination='hunt';
 assert.equal(resolveBattle(s,b,false).tribute,undefined);
 const reward=win(s,'hunt');
 assert.equal(reward.tribute,20);
 assert.equal(reward.gold,105);
});

test('bad posts disappear safely on load, and old saves start with empty posts',()=>{
 const s=campaign();
 assert.deepEqual(s.garrison,{});
 s.owned.push('outpost','rimewall','thornhold');
 s.garrison={outpost:{type:'unknown',xp:1,origin:'port'},keep:{type:'guard',xp:1,origin:'home'},
  rimewall:{type:'archer',origin:'port',xp:-1},thornhold:{type:'guard',origin:'bogus',xp:3}};
 assert.deepEqual(hydrateAdventure(migrateSave(s)).garrison,{});
});

test('garrisons match their scouting reports, train locally and include different elite units',()=>{
 const s=campaign();
 for(const [id,elite,n]of [['rimewall','holyKnight',13],['thornhold','frogGuardian',12]]){
  const b=createBattle(s,id);configureEncounter(b,id);
  const report=scout(s,NODES.find(node=>node.id===id));
  assert.equal(report.enemies.reduce((sum,u)=>sum+u.count,0),n);
  assert.equal(report.enemies.find(u=>u.type===elite).count,1);
  assert.ok(b.enemyReserves.every(u=>u.regiment===(id==='rimewall'?'winter':'jade')));
  s.location=id;s.gold=500;
  assert.ok(recruit(s,elite));
 }
});

test('siege drills use real officers, respect rematches and never grant campaign rewards',()=>{
 assert.equal(siegeDrill({...drillDefaults,officer:'outpost'}),null);
 assert.equal(siegeDrill({...drillDefaults,site:'hunt'}),null);
 for(const site of Object.keys(FORTS)){
  const s=campaign(),original=structuredClone(s);
  const b=siegeDrill({...drillDefaults,site});
  assert.equal(b.mantle.rank,3);
  assert.equal(b.hero.hero,true);
  assert.equal(b.ultimate.charge,0);
  while(!b.result&&b.time<110)stepBattle(b,1/60);
  assert.ok(b.result);
  assert.ok(b.breach);
  assert.ok(b.officer.casts>0);
  assert.match(drillReport(b),/Campaign unchanged/);
  assert.equal(resolveBattle(s,b,true),null);
  assert.deepEqual(s,original);
 }
});
