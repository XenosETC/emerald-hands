import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {createBattle,stepBattle} from '../combat.js';
import {resolveBattle} from '../battle-outcome.js';
import {advanceWar} from '../warfare.js';
import {addVolunteers} from '../relief.js';
import {configureSiege} from '../siege.js';
import {issueOrder} from '../formation.js';
import {
 MERCENARIES,hydrateMercenaries,mercenaryProgress,hireMercenary,
 fieldMercenary,trainMercenary,musterMercenary,stepMercenary,settleMercenary
} from '../mercenaries.js';

const game=(patch={})=>hydrateAdventure({...newCampaign(),gold:500,...patch});
const reload=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
const fight=s=>{
 const b=createBattle(s,'hunt');
 b.destination='hunt';
 const u=musterMercenary(b,s);
 return {b,u};
};
const signed=(id,renown=0)=>{
 const s=game();
 assert.ok(hireMercenary(s,id,'company',true));
 s.mercenaries.contracts[id].renown=renown;
 const {b,u}=fight(s);
 return {b,s,u,enemies:b.units.filter(t=>t.team===1)};
};
const hit=(b,u,t,n)=>{t.hp=Math.max(0,t.hp-n);};

test('old saves start with no mercenary and invalid contracts cannot deploy or grant mastery',()=>{
 const s=game();
 assert.equal(s.mercenaries.active,null);
 assert.equal(fight(s).u,null);
 s.mercenaries={active:'brann',contracts:{
  brann:{left:7,renown:-8,focus:'focus'},vesper:{left:.5,renown:2,focus:'other'},
  orchid:{left:2,renown:1,focus:'focus'},nyx:{left:3,renown:6},other:{left:4}
 }};
 const normalized=hydrateMercenaries(s);
 assert.equal(normalized.active,null);
 assert.equal(normalized.contracts.other,undefined);
 assert.deepEqual(normalized.contracts.brann,{left:0,renown:0,focus:'steel'});
 assert.deepEqual(normalized.contracts.vesper,{left:0,renown:2,focus:'steel'});
 assert.equal(normalized.contracts.orchid.focus,'steel');
 assert.equal(normalized.contracts.nyx.renown,0);
 assert.deepEqual(reload(s).mercenaries,normalized);
});

test('contracts require a settlement, sufficient payment and room for the full term',()=>{
 const s=game({gold:44});
 for(const id of ['unknown','constructor','__proto__',null,['brann']]){
  assert.equal(hireMercenary(s,id,'single',true),false);
  assert.equal(fieldMercenary(s,id,true),false);
 }
 assert.equal(hireMercenary(s,'brann','other',true),false);
 assert.equal(hireMercenary(s,'brann','single',true),false);
 s.gold=500;
 assert.equal(hireMercenary(s,'brann','single',false),false);
 assert.ok(hireMercenary(s,'brann','company',true));
 assert.equal(s.gold,380);
 assert.equal(s.mercenaries.active,'brann');
 assert.ok(hireMercenary(s,'brann','single',true));
 assert.equal(s.gold,335);
 assert.equal(hireMercenary(s,'brann','company',true),false);
 assert.equal(s.gold,335);
 assert.equal(s.mercenaries.contracts.brann.left,4);
});

test('barter spends only inventory and cannot overfill a contract or silently swap a fighter',()=>{
 const s=game({gold:0});
 Object.assign(s.economy.stock,{stone:3,timber:4});
 assert.equal(hireMercenary(s,'brann','barter',true),false);
 assert.equal(s.economy.stock.stone,3);
 s.economy.stock.stone=20;
 assert.ok(hireMercenary(s,'brann','barter',true));
 assert.ok(hireMercenary(s,'vesper','barter',true));
 assert.equal(s.gold,0);
 assert.equal(s.economy.stock.stone,16);
 assert.equal(s.economy.stock.timber,0);
 assert.equal(s.mercenaries.active,'brann');
 assert.equal(fieldMercenary(s,'vesper',false),false);
 assert.ok(fieldMercenary(s,'vesper',true));
 assert.equal(fight(s).u.mercenary,'vesper');
 assert.ok(fieldMercenary(s,'vesper',true));
 assert.equal(fight(s).u,null);
 s.mercenaries.contracts.brann.left=6;
 assert.equal(hireMercenary(s,'brann','barter',true),false);
 assert.equal(s.economy.stock.stone,16);
 assert.deepEqual(reload(s).mercenaries,s.mercenaries);
});

test('a fielded mercenary moves, casts and fights automatically without taking a regular or ally slot',()=>{
 const s=game({army:Array(36).fill('guard'),armyOrigins:Array(36).fill('home'),armyXp:Array(36).fill(1)});
 hireMercenary(s,'vesper','single',true);
 const {b,u}=fight(s);
 assert.equal(musterMercenary(b,s),null);
 const start=u.x;
 addVolunteers(b,'outpost',['spearman','archer'],[1,3]);
 assert.equal(b.reserves.length,24);
 assert.deepEqual(b.units.filter(t=>t.volunteer).map(t=>t.volunteer).sort(),[1,2,3]);
 for(let i=0;i<1200&&!b.result;i++)stepBattle(b,1/60);
 assert.equal(b.result,'victory');
 assert.ok(u.x>start);
 assert.ok(b.mercenary.casts>0);
 assert.equal(b.hero.x,300);
 const report=resolveBattle(s,b,true);
 assert.match(report.mercenary,/Vesper Hawkeye.*Contract ended/);
 assert.equal(s.mercenaries.active,null);
 assert.equal(s.mercenaries.contracts.vesper.renown,1);
 assert.equal(s.army.length+report.losses,36);
 assert.ok(s.army.every(type=>type==='guard'));
 assert.equal(report.roll.reduce((sum,row)=>sum+row.survived+row.lost,0),36);
});

test('practice, idle turns and a stale outcome spend nothing. Withdrawing spends once',()=>{
 const s=game({owned:['home','outpost']});
 assert.ok(hireMercenary(s,'brann','company',true));
 const {b}=fight(s);
 const drill=createBattle(s,'hunt');
 drill.practice={siege:true};
 assert.equal(musterMercenary(drill,s),null);
 assert.equal(resolveBattle(s,drill,true),null);
 advanceWar(s);
 assert.equal(s.war.turn,1);
 assert.equal(settleMercenary(s,b,true),'');
 const {b:next,u}=fight(s);
 u.hp=0;
 const report=resolveBattle(s,next,false);
 assert.match(report.mercenary,/2 battles left/);
 assert.equal(report.losses,0);
 assert.equal(settleMercenary(s,next,false),'');
 assert.deepEqual(reload(s).mercenaries.contracts.brann,{left:2,renown:0,focus:'steel'});
});

test('two wins unlock retraining. Mastery persists when the contract expires and is renewed',()=>{
 let s=game();
 assert.equal(trainMercenary(s,'orchid','focus',true),false);
 for(let i=1;i<=5;i++){
  assert.ok(hireMercenary(s,'orchid','single',true));
  const report=resolveBattle(s,fight(s).b,true);
  if(i===2){
   assert.match(report.mercenary,/Rank II unlocked/);
   assert.equal(trainMercenary(s,'orchid','focus',false),false);
   assert.equal(trainMercenary(s,'orchid','rogue',true),false);
   const steel=mercenaryProgress(s,'orchid');
   assert.ok(trainMercenary(s,'orchid','focus',true));
   const focus=mercenaryProgress(s,'orchid');
   assert.equal(focus.hp,steel.hp-35);
   assert.equal(focus.damage,steel.damage-4);
   assert.equal(focus.period,4.5);
  }
  if(i===5)assert.match(report.mercenary,/Rank III mastery unlocked/);
  s=reload(s);
  assert.equal(s.mercenaries.active,null);
 }
 hireMercenary(s,'orchid','company',true);
 const {b}=fight(s);
 assert.equal(b.mercenary.rank,3);
 assert.equal(b.mercenary.period,4.5);
});

test('Brann damages siege structures twice, respects retreat and does not stun a boss',()=>{
 const {s}=signed('brann');
 const b=createBattle(s,'outpost');
 configureSiege(b,'outpost');
 const u=musterMercenary(b,s);
 u.x=820;
 issueOrder(b,'retreat');
 stepMercenary(b,4,hit);
 assert.equal(b.mercenary.casts,0);
 issueOrder(b,'attack');
 stepMercenary(b,3,hit);
 assert.equal(b.siege.gate.max-b.siege.gate.hp,2*MERCENARIES.brann.power);
 assert.equal(b.siege.gate.stagger,undefined);
 b.siege.gate.hp=0;
 stepBattle(b,1/60);
 assert.ok(b.units.includes(u));
 const targets=b.units.filter(t=>t.team===1);
 Object.assign(targets[0],{x:u.x+5,y:u.y,captain:'Boss'});
 Object.assign(targets[1],{x:u.x+10,y:u.y});
 stepMercenary(b,6,hit);
 assert.equal(targets[0].stagger,undefined);
 assert.equal(targets[1].stagger,1);
});

test('Vesper targets three enemies by reach, respects cooldowns and stops when fallen',()=>{
 const {b,u,enemies}=signed('vesper',5);
 enemies.forEach((t,i)=>Object.assign(t,{x:u.x+160,y:u.y,range:i*65,hp:100}));
 stepMercenary(b,3,hit);
 assert.deepEqual(enemies.map(t=>t.hp),[100,100,68,52,52]);
 stepMercenary(b,1,hit);
 u.hp=0;
 stepMercenary(b,6,hit);
 assert.equal(b.mercenary.casts,1);
});

test('Orchid holds her cast for wounds and restores mana at mastery without reviving fallen troops',()=>{
 const {b}=signed('orchid',5);
 stepMercenary(b,3,hit);
 assert.equal(b.mercenary.casts,0);
 const troops=b.units.filter(u=>!u.team&&!u.hero&&!u.volunteer);
 troops.forEach((t,i)=>Object.assign(t,{x:170,y:420,hp:i*3}));
 b.hero.hp-=5;b.hero.mp-=20;
 stepMercenary(b,.1,hit);
 assert.equal(b.hero.hp,b.hero.max);
 assert.equal(b.hero.mp,b.hero.maxMp-2);
 assert.deepEqual(troops.map(t=>t.hp),[0,39,42]);
});

test('Nyx marks the strongest enemy and detonates once, healing only for damage dealt',()=>{
 const {b,u,enemies}=signed('nyx',5);
 const [a,c]=enemies;
 Object.assign(a,{x:u.x+50,y:u.y,hp:80});
 Object.assign(c,{x:a.x+20,y:a.y,hp:115});
 b.hero.hp-=30;
 stepMercenary(b,3,hit);
 assert.equal(b.mercenary.brand.target,c.id);
 assert.equal(c.hp,115);
 c.hp=12;
 b.time+=1;
 stepMercenary(b,1,hit);
 assert.equal(c.hp,0);
 assert.equal(a.hp,55);
 assert.equal(b.hero.hp,b.hero.max-24);
 stepMercenary(b,.1,hit);
 assert.equal(a.hp,55);
});
