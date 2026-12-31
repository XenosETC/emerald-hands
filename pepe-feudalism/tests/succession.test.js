import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {hydrateDiplomacy,negotiate} from '../diplomacy.js';
import {HOUSE_NAMES,hydrateRivals,tickRivals} from '../rivalries.js';
import {
 HOUSES,SUCCESSION,backHeir,hydrateSuccession,reigningLeader,reigningName,
 successionBonus,successionForecast,successionWarning,tickSuccession
} from '../succession.js';

function prepare(s){
 hydrateDiplomacy(s);
 hydrateRivals(s);
 hydrateSuccession(s);
 return s;
}
const game=(patch={})=>prepare({...newCampaign(),gold:200,claims:['outpost'],war:{turn:0},...patch});
const vote=(site='outpost')=>game({succession:{contest:{site,left:3}}});
const reload=s=>prepare(JSON.parse(JSON.stringify(s)));
function step(s){
 s.war.turn++;
 tickRivals(s);
 return tickSuccession(s);
}

test('each rival house has a founder and two distinct named claimants',()=>{
 const s=game({claims:[]});
 assert.deepEqual(Object.keys(HOUSES),Object.keys(HOUSE_NAMES));
 const roster=Object.values(HOUSES).flatMap(h=>Object.values(h));
 assert.equal(new Set(roster.map(m=>m.name)).size,12);
 for(const [site,house] of Object.entries(HOUSES)){
  assert.equal(reigningLeader(s,site),house.founder);
  assert.equal(reigningName(s,site),house.founder.name);
  assert.deepEqual(successionBonus(s,site),{veterans:false,envoy:0});
 }
 for(let i=0;i<15;i++)assert.equal(step(s),'');
 assert.equal(s.succession.contest,null);
 assert.equal(successionWarning(s),'');
});

test('the second border result opens a three-turn vote in the weakest founding house',()=>{
 const s=game();
 for(let i=0;i<7;i++)assert.equal(step(s),'');
 assert.match(step(s),/step down/);
 const {site}=s.succession.contest;
 assert.equal(s.rivals.power[site],Math.min(...Object.values(s.rivals.power)));
 assert.equal(s.succession.contest.left,3);
 assert.equal(s.succession.log.length,1);
 const saved=reload(s);
 assert.deepEqual(saved.succession,s.succession);
 step(saved);step(saved);
 assert.match(successionWarning(saved),/Final turn/);
 const winner=successionForecast(saved).winner;
 assert.match(step(saved),/succeeds/);
 assert.equal(reigningName(saved,site),HOUSES[site][winner].name);
 assert.equal(saved.succession.contest,null);
 assert.equal(saved.gold,200);
 assert.equal(saved.succession.log.length,2);
 assert.deepEqual(reload(saved).succession,saved.succession);
});

test('merchant votes react to an ordinary envoy and the majority can change without backing',()=>{
 const s=vote();
 assert.equal(successionForecast(s).winner,'marshal');
 assert.ok(negotiate(s,'outpost','envoy',true));
 assert.equal(successionForecast(s).winner,'envoy');
 assert.equal(successionForecast(s).envoy,2);
 s.rivals.owners.fen='keep';
 assert.equal(successionForecast(s).winner,'marshal');
 s.rivals.power.outpost=8;
 assert.equal(successionForecast(s).winner,'envoy');
 for(let i=0;i<3;i++)step(s);
 assert.equal(reigningLeader(s,'outpost'),HOUSES.outpost.envoy);
 assert.equal(s.diplomacy.outpost.standing,25);
 assert.equal(s.gold,175);
 assert.deepEqual(successionBonus(s,'outpost'),{veterans:false,envoy:10});
});

test('paid sponsorship overrides a unanimous vote once and survives reload without changing a live column',()=>{
 const s=vote();
 s.rivals.power.outpost=6;
 s.diplomacy.outpost.standing=20;
 s.war.threat={site:'outpost',strength:1,total:5,left:3};
 assert.equal(successionForecast(s).envoy,3);
 assert.ok(backHeir(s,'outpost','marshal',true));
 assert.equal(s.gold,200-SUCCESSION.cost);
 assert.equal(successionForecast(s).winner,'marshal');
 const after=reload(s);
 assert.equal(backHeir(after,'outpost','envoy',true),false);
 assert.equal(reigningName(after,'outpost'),HOUSES.outpost.founder.name);
 for(let i=0;i<3;i++)step(after);
 assert.equal(reigningLeader(after,'outpost'),HOUSES.outpost.marshal);
 assert.equal(after.diplomacy.outpost.standing,55);
 assert.deepEqual(after.war.threat,s.war.threat);
 assert.deepEqual(successionBonus(after,'outpost'),{veterans:true,envoy:0});
 assert.equal(backHeir(after,'outpost','marshal',true),false);
 assert.equal(after.gold,165);
});

test('a treaty sways the guilds, survives accession and limits standing to 100',()=>{
 const s=vote('keep');
 Object.assign(s.diplomacy.keep,{standing:-15,pact:'truce',turns:4});
 assert.equal(successionForecast(s).winner,'envoy');
 assert.ok(backHeir(s,'keep','envoy',true));
 s.diplomacy.keep.standing=94;
 for(let i=0;i<3;i++)step(s);
 assert.equal(s.diplomacy.keep.standing,100);
 assert.equal(s.diplomacy.keep.pact,'truce');
 assert.equal(reigningLeader(s,'keep'),HOUSES.keep.envoy);
});

test('old saves, malformed offices and stale orders cannot force a payment or replay accession',()=>{
 const s=game({rivals:{round:20},succession:{round:19,contest:{site:'outpost',left:0},
  reigns:{outpost:'marshal',keep:'emperor',home:'envoy'},log:['event',null,'x'.repeat(300)]}});
 assert.deepEqual(s.succession,{round:20,contest:null,reigns:{outpost:'marshal'},log:['event']});
 assert.equal(tickSuccession(s),'');
 assert.equal(reigningLeader(s,'constructor'),null);
 assert.equal(reigningName(s,'home'),'');
 const c=vote();
 const before=structuredClone(c);
 for(const args of [['outpost','marshal'],['keep','marshal',true],['outpost','founder',true],
     ['outpost',['envoy'],true],['outpost','__proto__',true]])assert.equal(backHeir(c,...args),false);
 assert.deepEqual(c,before);
 for(const gold of [34,NaN,Infinity]){
  c.gold=gold;
  assert.equal(backHeir(c,'outpost','marshal',true),false);
 }
 assert.equal(c.succession.contest.backed,null);
});

test('one election per house with no replay across a long campaign and a pause during the finale',()=>{
 let s=game();
 const voted=[];
 for(let i=0;i<100;i++){
  const text=step(s);
  if(text.includes('step down')){
   const {site}=s.succession.contest;
   voted.push(site);
   assert.ok(backHeir(s,site,'envoy',true));
  }
  const saved=reload(s);
  assert.deepEqual(saved.succession,s.succession);
  s=saved;
 }
 assert.equal(voted.length,4);
 assert.deepEqual(new Set(voted),new Set(Object.keys(HOUSES)));
 assert.equal(s.succession.log.length,12);
 const final=vote();
 final.throne={stage:1};
 for(let i=0;i<20;i++)step(final);
 final.throne.stage=2;
 for(let i=0;i<20;i++)step(final);
 assert.equal(Object.keys(final.succession.reigns).length,1);
 assert.equal(final.succession.contest,null);
 final.throne.stage=3;
 for(let i=0;i<11;i++)step(final);
 assert.equal(Object.keys(final.succession.reigns).length,2);
});

test('legacy campaigns can advance directly without pre-hydrating the court or diplomacy',()=>{
 const s=newCampaign();
 assert.equal(tickSuccession(s),'');
 s.owned.push('outpost');
 for(let i=0;i<11;i++){
  tickRivals(s);
  tickSuccession(s);
 }
 const changed=Object.keys(s.succession.reigns);
 assert.equal(changed.length,1);
 assert.ok(Number.isInteger(s.diplomacy[changed[0]].standing));
});
