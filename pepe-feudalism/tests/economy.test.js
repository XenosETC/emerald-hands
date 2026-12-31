import test from 'node:test';
import assert from 'node:assert/strict';
import {
 CAPACITY,ESCORT,LOAD,hydrateEconomy,season,tradeGood,marketQuote,canSpendGoods,spendGoods,
 production,queueBuilding,buildingPlan,buildingRank,castleDefense,dispatchCaravan,recallCaravan,caravanQuote,tickEconomy
} from '../economy.js';
import {hydrateDiplomacy} from '../diplomacy.js';

function realm(sites=['outpost'],patch={}){
 const s={gold:500,war:{turn:0},claims:sites,owned:['home',...sites],...patch};
 hydrateDiplomacy(s);
 hydrateEconomy(s);
 return s;
}
const stocked=()=>realm(['outpost','thornhold','rimewall','keep'],
 {economy:{stock:{grain:12,timber:12,iron:12,stone:12}}});
const tick=s=>{s.war.turn++;return tickEconomy(s);};
const reload=s=>realm(s.claims,JSON.parse(JSON.stringify(s)));
const home={from:'outpost',to:'home'};

test('production follows ownership, seasonal demand and sack recovery while staying within storage limits',()=>{
 const s=realm(['outpost','thornhold']);
 assert.equal(season(s).demand,'timber');
 assert.equal(marketQuote(s,'timber').sell,8);
 s.incursions={sacked:{outpost:3}};
 assert.equal(production(s,'outpost'),1);
 tick(s);
 assert.deepEqual(s.economy.stock,{grain:1,timber:2,iron:0,stone:0});
 s.incursions.sacked={};
 s.owned=['home','outpost'];
 tick(s);tick(s);
 assert.equal(season(s).demand,'stone');
 assert.equal(marketQuote(s,'timber').sell,6);
 assert.equal(marketQuote(s,'stone').sell,10);
 for(let i=0;i<50;i++)tick(s);
 assert.equal(s.economy.stock.grain,CAPACITY);
 assert.equal(s.economy.stock.timber,2);
 assert.equal(s.gold,500);
 assert.deepEqual(reload(s).economy,s.economy);
});

test('one castle can import missing goods and export surplus without same-turn arbitrage',()=>{
 const s=realm();
 for(let i=0;i<13;i++)assert.equal(tradeGood(s,'iron','buy',true),true);
 const before=structuredClone(s);
 for(const [id,action,inTown] of [['iron','buy',false],['grain','sell',true],['iron','dump',true],
  ['__proto__','buy',true],[['iron'],'buy',true]]){
  assert.equal(tradeGood(s,id,action,inTown),false);
  assert.deepEqual(s,before);
 }
 for(let i=0;i<13;i++)assert.equal(tradeGood(s,'iron','sell',true),true);
 assert.ok(s.gold<500);
 s.gold=1;
 assert.equal(tradeGood(s,'stone','buy',true),false);
 s.gold=500;s.economy.stock.grain=CAPACITY;
 assert.equal(tradeGood(s,'grain','buy',true),false);
 assert.equal(tradeGood(realm([]),'timber','buy',true),false);
});

test('supplies for contracts, defenses and projects are debited atomically',()=>{
 const s=stocked(),before=structuredClone(s);
 for(const cost of [null,{},[],{iron:0},{iron:-1},{grain:2,timber:13},{iron:1.1},{grain:1,wood:1}]){
  assert.equal(canSpendGoods(s,cost),false);
  assert.equal(spendGoods(s,cost),false);
  assert.deepEqual(s,before);
 }
 assert.equal(spendGoods(s,{iron:5,timber:2}),true);
 assert.equal(s.economy.stock.iron,7);
 assert.equal(s.economy.stock.timber,10);
});

test('each castle builds independently, occupation pauses construction and capture restores its own gate',()=>{
 let s=stocked();
 assert.equal(queueBuilding(s,'outpost','ramparts',true),true);
 assert.equal(s.gold,450);
 assert.equal(s.economy.stock.stone,9);
 assert.equal(queueBuilding(s,'thornhold','works',true),true);
 assert.equal(queueBuilding(s,'outpost','market',true),false);
 tick(s);
 s.owned=s.owned.filter(id=>id!=='outpost');
 assert.match(tick(s),/completed Works/);
 assert.equal(production(s,'thornhold'),3);
 s=reload(s);
 assert.equal(s.economy.castles.outpost.project.left,1);
 assert.equal(castleDefense(s,'outpost'),0);
 s.owned.push('outpost');
 assert.match(tick(s),/Ramparts 1/);
 assert.equal(castleDefense(s,'outpost'),60);
 assert.equal(castleDefense(s,'thornhold'),0);
 assert.equal(buildingPlan(s,'outpost','ramparts').turns,3);
 assert.equal(queueBuilding(s,'outpost','ramparts',true),true);
 tick(s);tick(s);tick(s);
 assert.equal(castleDefense(s,'outpost'),120);
 assert.equal(queueBuilding(s,'outpost','ramparts',true),false);
 s.owned=s.owned.filter(id=>id!=='outpost');
 assert.equal(buildingRank(s,'outpost','ramparts'),0);
 s=reload(s);
 s.owned.push('outpost');
 assert.equal(castleDefense(s,'outpost'),120);
});

test('stale construction and invalid orders never strand gold or supplies',()=>{
 for(const s of [realm(),stocked()]){
  if(s.economy.stock.grain)s.gold=1;
  const before=structuredClone(s);
  for(const [site,kind,town] of [['outpost','works',true],['outpost','works',false],['keep','market',true],
   ['home','ramparts',true],['__proto__','toString',true],[['outpost'],'works',true]]){
   assert.equal(queueBuilding(s,site,kind,town),false);
   assert.deepEqual(s,before);
  }
 }
});

test('a first castle can trade directly with Crownhaven and a saved delivery settles exactly once',()=>{
 let s=realm();
 assert.equal(dispatchCaravan(s,home,true),false);
 tick(s);tick(s);
 assert.equal(dispatchCaravan(s,home,true),true);
 assert.equal(s.economy.stock.grain,4-LOAD);
 assert.equal(s.economy.caravans[0].left,2);
 const quote=caravanQuote(s,s.economy.caravans[0]);
 tick(s);s=reload(s);
 assert.equal(s.economy.caravans[0].left,1);
 assert.equal(s.gold,500);
 assert.match(tick(s),/Crownhaven received 3 grain/);
 assert.equal(s.economy.caravans.length,0);
 s=reload(s);tick(s);
 assert.equal(s.gold,500+quote.gross);
});

test('arrivals reward preferred destinations, seasonal demand, active markets, and treaty ties',()=>{
 const s=stocked(),route={from:'rimewall',to:'outpost'};
 s.economy.castles.outpost.market=2;
 s.economy.castles.rimewall.market=1;
 s.diplomacy.outpost={standing:60,pact:'alliance',turns:5};
 const quote=caravanQuote(s,route);
 assert.equal(quote.premium,3);
 assert.equal(quote.demand,3);
 assert.equal(quote.markets,6);
 assert.equal(quote.ally,2);
 assert.equal(dispatchCaravan(s,route,true),true);
 tick(s);tick(s);tick(s);
 assert.equal(s.gold,500+quote.gross);
 assert.equal(s.diplomacy.outpost.standing,63);
});

test('a running caravan reacts to raids, hostile houses and revolts while escorts protect every crate',()=>{
 for(const escort of [false,true]){
  const s=stocked(),route={from:'rimewall',to:'outpost',escort};
  dispatchCaravan(s,route,true);
  const quote=caravanQuote(s,route);
  s.war.threat={site:'rimewall'};
  assert.equal(caravanQuote(s,route).projected,escort?quote.gross:0);
  tick(s);
  assert.equal(s.economy.caravans[0].cargo,escort?3:2);
  s.war.threat=null;
  s.rebellion={site:'outpost'};
  tick(s);
  assert.equal(s.economy.caravans[0].cargo,escort?3:1);
  s.rebellion=null;
  s.incursions={threat:{site:'rimewall'}};
  assert.match(caravanQuote(s,route).risk,/Invasion/);
  tick(s);
  assert.equal(s.gold,escort?500-ESCORT+quote.gross:500);
  assert.equal(s.economy.caravans.length,0);
  s.incursions={};s.diplomacy.outpost.standing=-20;
  assert.match(caravanQuote(s,route).risk,/Hostile/);
  s.diplomacy.outpost.pact='truce';
  assert.equal(caravanQuote(s,route).risk,'');
 }
});

test('route limits, recall, closed roads and overflowing stores cannot duplicate cargo',()=>{
 const s=stocked();
 const before=structuredClone(s);
 for(const order of [null,{}, {from:'keep',to:'keep'},{from:'home',to:'keep'},{...home,escort:'true'}, {...home,to:'__proto__'}]){
  assert.equal(dispatchCaravan(s,order,true),false);
  assert.deepEqual(s,before);
 }
 assert.equal(dispatchCaravan(s,home,false),false);
 assert.equal(dispatchCaravan(s,{...home,escort:true},true),true);
 assert.equal(dispatchCaravan(s,{...home,to:'keep'},true),false);
 assert.equal(dispatchCaravan(s,{from:'keep',to:'thornhold'},true),true);
 assert.equal(dispatchCaravan(s,{from:'rimewall',to:'thornhold'},true),false);
 const id=s.economy.caravans[0].id;
 assert.equal(recallCaravan(s,id,false),false);
 s.economy.stock.grain=CAPACITY-1;
 assert.equal(recallCaravan(s,id,true),true);
 assert.equal(recallCaravan(s,id,true),false);
 assert.match(s.journal,/overflow/);
 assert.equal(s.economy.stock.grain,CAPACITY);
 s.owned=s.owned.filter(id=>id!=='thornhold');
 assert.match(tick(s),/Road closed/);
 assert.equal(s.economy.stock.iron,14);
 assert.equal(s.gold,500-ESCORT);
 assert.equal(s.economy.caravans.length,0);
});

test('malformed or duplicate orders, projects and goods are rejected on load',()=>{
 const c={...home,id:15,escort:false,cargo:3,left:2,total:2,good:'grain'};
 const s=realm(['outpost'],{economy:{
  castles:{outpost:{works:4,ramparts:2,market:'2',project:{kind:'ramparts',left:1}},keep:{market:2}},
  stock:{grain:-1,iron:0.5,timber:'3',stone:25},
  caravans:[{},null,{...c,from:'keep'},{...c,good:'iron'},{...c,left:0},{...c,cargo:5},{...c,total:1},c,c,{...c,id:17}],
  log:['ok',{},false,'bad'.repeat(200)]}});
 assert.deepEqual(s.economy.log,['ok']);
 assert.deepEqual(s.economy.stock,{grain:0,timber:0,stone:0,iron:0});
 assert.deepEqual(s.economy.castles.outpost,{works:0,ramparts:2,market:0,project:null});
 assert.equal(s.economy.castles.keep.market,0);
 assert.deepEqual(s.economy.caravans,[c]);
 assert.equal(s.economy.serial,15);
 assert.deepEqual(reload(s).economy,s.economy);
});
