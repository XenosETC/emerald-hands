import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {advanceWar} from '../warfare.js';
import {resolveBattle} from '../battle-outcome.js';
import {stepBattle} from '../combat.js';
import {INCURSIONS,incursionBattle,incursionWarning,prepareIncursion,currentIncursion,canPrepare,nextIncursion} from '../incursions.js';
const sites=['outpost','rimewall','thornhold','keep'];
const host=(id='tide',patch={})=>({id,site:'outpost',rank:1,left:3,total:3,...patch});
const line=['guard','holyKnight','guard','shadowKnight','holyMage','archer'];
const kingdom=(patch={})=>hydrateAdventure({...newCampaign(),level:8,wins:14,upgrade:3,gold:500,
 armors:['basalt'],armor:'basalt',shields:['holy'],shield:'holy',attributes:{STR:5,VIT:5,DEX:4},
 owned:['home',...sites],army:[...line,...line,...line],armyXp:Array(18).fill(3),armyOrigins:Array(18).fill('home'),
 throne:{stage:3,seals:sites,wonTurn:0},...patch});
const reload=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));

test('only crowned saves face foreign hosts and every siege has a unique target',()=>{
 const old=kingdom({throne:{stage:2,seals:sites},incursions:{threat:host(),victories:8,trophies:['brass']}});
 for(let i=0;i<5;i++)advanceWar(old);
 assert.equal(old.incursions.threat,null);
 assert.deepEqual(old.incursions.trophies,[]);
 assert.equal(incursionBattle(old),null);
 const s=kingdom({kingdom:{beacons:3}});
 for(let i=0;i<3;i++){
  advanceWar(s);
  assert.equal(s.incursions.threat,null);
 }
 assert.match(advanceWar(s),/Redwake Corsairs/);
 assert.equal(s.incursions.threat.left,6);
 assert.notEqual(s.incursions.threat.site,s.war.threat.site);
 assert.deepEqual(reload(s).incursions,s.incursions);
 const homeThreat=structuredClone(s.war.threat);
 const b=incursionBattle(s);
 assert.equal(b.defense.veteran,false);
 assert.deepEqual(s.war.threat,homeThreat);
 const report=resolveBattle(s,b,true);
 assert.match(report.incursion,/spyglass/);
 assert.equal(s.war.threat.left,homeThreat.left-1);
 assert.equal(s.war.repelled,0);
 assert.equal(s.incursions.nextTurn,s.war.turn+4);
});

test('hostile saves cannot forge a countermeasure, contest a lost fort or duplicate a trophy',()=>{
 const fake=patch=>kingdom({incursions:{threat:host('tide',patch)}}).incursions.threat;
 for(const invalid of [{site:'home'},{id:'constructor'},{order:'prototype'},{rank:-1},{left:0},{total:20},{left:4}])
  assert.equal(fake(invalid),null);
 const s=kingdom({owned:['home','keep'],claims:sites,incursions:{threat:host(),victories:2,
  trophies:['frost','frost','proto'],sacked:{constructor:1,keep:3,outpost:55},log:[42,'x'.repeat(1000)]}});
 assert.equal(s.incursions.threat,null);
 assert.deepEqual(s.incursions.trophies,['frost']);
 assert.deepEqual(s.incursions.sacked,{keep:3});
 assert.deepEqual(s.incursions.log,[]);
 const clash=kingdom({incursions:{threat:host()},war:{threat:{site:'outpost',left:2,total:3,strength:2}}});
 assert.equal(clash.incursions.threat,null);
});

test('a countermeasure spends once, persists and invalidates stale battle snapshots',()=>{
 const s=kingdom({incursions:{threat:host()},economy:{stock:{timber:3,stone:2}},throne:{stage:3,seals:sites,law:'bastion'}});
 const before=incursionBattle(s);
 assert.equal(before.defense.max,340);
 assert.equal(canPrepare(s,'stakes',false),false);
 assert.equal(prepareIncursion(s,'toString',true),false);
 assert.equal(prepareIncursion(s,'sabotage',true),false);
 assert.equal(prepareIncursion(s,'stakes',true),true);
 assert.equal(s.economy.stock.timber+s.economy.stock.stone,0);
 assert.equal(prepareIncursion(s,'evacuate',true),false);
 assert.equal(s.gold,500);
 assert.equal(currentIncursion(s,before),false);
 assert.equal(resolveBattle(s,before,true),null);
 const loaded=reload(s);
 const b=incursionBattle(loaded);
 assert.equal(b.defense.gate,560);
 assert.equal(currentIncursion(loaded,{...b,practice:true}),false);
 assert.ok(resolveBattle(loaded,b,true));
 assert.equal(resolveBattle(loaded,b,true),null);
 assert.equal(loaded.incursions.victories,1);
});

test('sabotage cuts each wave and evacuation buys two turns without erasing the standing cost',()=>{
 const s=kingdom({incursions:{threat:host('brass')},economy:{stock:{grain:3,iron:2}}});
 const fresh=incursionBattle(s);
 assert.equal(fresh.defense.ram.hp,420);
 assert.ok(prepareIncursion(s,'sabotage',true));
 const weakened=incursionBattle(reload(s));
 assert.equal(weakened.defense.ram.hp,340);
 assert.equal(fresh.units.length-weakened.units.length,2);
 assert.equal(s.economy.stock.grain+s.economy.stock.iron,0);
 const r=kingdom({incursions:{threat:host('tide',{left:1})},gold:54});
 assert.match(incursionWarning(r),/Last turn/);
 assert.equal(prepareIncursion(r,'evacuate',true),false);
 r.gold=55;
 assert.ok(prepareIncursion(r,'evacuate',true));
 assert.equal(r.gold,0);
 assert.deepEqual(reload(r).incursions.threat,{...host('tide',{total:5,left:3}),order:'evacuate'});
 r.gold=140;
 for(let i=0;i<3;i++)advanceWar(r);
 assert.equal(r.gold,140);
 assert.equal(r.diplomacy.outpost.standing,-10);
 assert.deepEqual(r.incursions.sacked,{});
 assert.equal(r.incursions.losses,1);
});

test('loss and deadline each cost three harvests across reloads and keep the fort and garrison',()=>{
 for(const respond of [true,false]){
  let s=kingdom({incursions:{threat:host('tide',{left:1})},
   garrison:{outpost:{type:'guard',xp:1,origin:'home',role:'support'}},
   diplomacy:{outpost:{pact:'alliance',turns:8,standing:70}}});
  if(respond)assert.match(resolveBattle(s,incursionBattle(s),false).incursion,/sacked/);
  else assert.match(advanceWar(s),/sacked/);
  assert.equal(s.gold,435);
  assert.equal(s.diplomacy.outpost.standing,60);
  const harvests=[s.economy.stock.grain];
  for(let i=0;i<4;i++){
   const before=s.economy.stock.grain;
   s=reload(s);
   advanceWar(s);
   harvests.push(s.economy.stock.grain-before);
  }
  assert.deepEqual(harvests,respond?[1,1,1,2,2]:[2,1,1,1,2]);
  assert.deepEqual(s.incursions.sacked,{});
  assert.ok(s.owned.includes('outpost'));
  assert.equal(s.garrison.outpost.type,'guard');
  assert.equal(s.incursions.losses,1);
  assert.equal(s.incursions.threat.id,'frost');
 }
});

test('each foreign host brings its named captain, distinct escort and three beatable rams',()=>{
 for(const [id,spec] of Object.entries(INCURSIONS)){
  const s=kingdom({incursions:{threat:host(id,{rank:3})}});
  const b=incursionBattle(s);
  assert.equal(b.defense.veteran,true);
  assert.equal(b.defense.reinforced,true);
  if(id==='tide')assert.equal(b.defense.ram.speed,92.5);
  if(id==='frost')assert.ok(b.units.some(u=>u.team===1&&u.type==='holyMage'));
  if(id==='brass')assert.equal(b.defense.ram.damage,125);
  let captain;
  for(let i=0;i<60*80&&!b.result;i++){
   if(b.defense.ram?.hp>0){b.targetId=b.defense.ram.id;b.attack=true;}
   stepBattle(b,1/60,{' ':true});
   captain??=b.units.find(u=>u.captain)?.captain;
  }
  assert.equal(captain,spec.captain);
  assert.equal(b.result,'victory');
  assert.equal(b.defense.ramsLost,3);
  assert.equal(b.incursion.wave,3);
  const report=resolveBattle(s,b,true);
  assert.ok(report.incursion.includes(spec.trophy));
  assert.deepEqual(reload(s).incursions.trophies,[id]);
  assert.equal(s.war.turn,1);
  assert.equal(s.diplomacy.outpost.standing,10);
 }
});

test('all three trophies persist and enhance later defenses as difficulty climbs',()=>{
 const c={victories:3,losses:0,trophies:['tide','brass','frost'],nextTurn:1};
 const s=kingdom({incursions:c});
 assert.deepEqual(nextIncursion(s.incursions),{id:'tide',rank:2});
 assert.deepEqual(nextIncursion({...c,victories:6,losses:1}),{id:'frost',rank:3});
 assert.equal(nextIncursion({...c,victories:99}).rank,3);
 advanceWar(s);
 assert.equal(s.incursions.threat.total,4);
 const b=incursionBattle(reload(s));
 assert.equal(b.defense.max,320);
 assert.equal(b.defense.tower.power,20);
 assert.equal(b.defense.veteran,true);
 assert.equal(b.defense.reinforced,false);
 assert.doesNotMatch(resolveBattle(s,b,true).incursion,/spyglass/);
 assert.equal(s.incursions.trophies.length,3);
});
