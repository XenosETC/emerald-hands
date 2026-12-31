import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {createBattle} from '../combat.js';
import {resolveBattle} from '../battle-outcome.js';
import {advanceWar} from '../warfare.js';
import {gateStrength} from '../fortifications.js';
import {appointGovernor,issueEdict} from '../governors.js';
import {pardon} from '../intrigue.js';
import {appointOfficer} from '../officers.js';
import {envoyGain,negotiate} from '../diplomacy.js';
import {backHeir} from '../succession.js';
import {dispatchGeneral} from '../generals.js';
import {rebelBattle} from '../rebellion.js';
import {swornHouses,throneBlock,musterThrone,proclaimLaw} from '../throne.js';

const sites=['outpost','thornhold','rimewall','keep'];
const game=(patch={})=>hydrateAdventure({...newCampaign(),owned:['home',...sites],officers:['outpost','keep'],
 capital:'keep',gold:500,level:8,wins:14,army:Array(14).fill('guard'),armyXp:Array(14).fill(2),armyOrigins:Array(14).fill('home'),...patch});
const reload=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
const politics=()=>Object.fromEntries(sites.map(site=>[site,{standing:20}]));

test('Crown must secure the Keep, a capital, two endorsements and peace at home',()=>{
 const old=hydrateAdventure(newCampaign());
 assert.equal(musterThrone(old,true),null);
 assert.match(throneBlock(old,true),/Ashfang/);
 const s=game();
 assert.deepEqual(swornHouses(s),['keep']);
 assert.equal(musterThrone(s,true),null);
 assert.ok(appointGovernor(s,'outpost','outpost',true));
 assert.equal(musterThrone(s,false),null);
 assert.deepEqual(musterThrone(s,true).throne.seals,['outpost','keep']);
 s.owned=s.owned.filter(site=>site!=='keep');
 assert.match(throneBlock(s,true),/Retake/);
 s.owned.push('keep');
 s.rebellion={id:'keep',site:'keep',left:2,cause:'loyalty'};
 assert.equal(musterThrone(s,true),null);
});

test('seals grant support only to Crown’s army and never recruit loaned troops into the save',()=>{
 const s=game({diplomacy:politics()});
 const ordinary=createBattle(s,'hunt');
 const b=musterThrone(s,true);
 assert.equal(b.hero.max,ordinary.hero.max);
 assert.equal(b.units.find(u=>!u.hero&&!u.team).max,ordinary.units[1].max+20);
 assert.equal(b.reserves[0].max,ordinary.reserves[0].max+20);
 assert.equal(b.units.filter(u=>u.volunteer).length,2);
 const first=resolveBattle(s,b,true);
 assert.equal(first.survivors,14);
 assert.equal(first.campaignComplete,false);
 assert.equal(s.army.length,14);
 assert.equal(s.throne.stage,1);
 assert.equal(resolveBattle(s,b,true),null);
 for(const site of sites)s.diplomacy[site].standing=-70;
 assert.deepEqual(swornHouses(reload(s)),sites);
 assert.equal(musterThrone(s,true).units.filter(u=>u.volunteer).length,2);
});

test('a withdrawal preserves the last checkpoint and casualties, a final victory awards one lasting law',()=>{
 let s=game({diplomacy:politics()});
 assert.ok(resolveBattle(s,musterThrone(s,true),true));
 const second=musterThrone(s,true);
 second.units.find(u=>u.team===0&&!u.hero).hp=0;
 assert.ok(resolveBattle(s,second,false));
 assert.equal(resolveBattle(s,second,false),null);
 s=reload(s);
 assert.equal(s.army.length,13);
 assert.equal(s.throne.losses,1);
 assert.equal(s.throne.stage,1);
 assert.equal(proclaimLaw(s,'concord',true),false);
 assert.ok(resolveBattle(s,musterThrone(s,true),true));
 const b=musterThrone(s,true);
 assert.equal(b.environment,'throne');
 Object.assign(b.throne,{phase:3,summoned:4});
 Object.assign(b.throne.record,{dodges:2,interrupts:1});
 const final=resolveBattle(s,b,true);
 assert.equal(final.campaignComplete,true);
 assert.match(final.spells,/Regent Malach · 2 dodged · 0 blocked · 1 interrupted · 0 hit · Stage 3 · 4 reinforcements/);
 assert.equal(final.legendLoot,undefined);
 assert.equal(s.throne.wonTurn,4);
 assert.equal(musterThrone(s,true),null);
 const alternate=reload(s);
 assert.ok(proclaimLaw(s,'concord',true));
 assert.equal(proclaimLaw(s,'bastion',true),false);
 assert.equal(envoyGain(reload(s),'keep'),30);
 assert.equal(proclaimLaw(alternate,'bastion',false),false);
 assert.equal(proclaimLaw(alternate,'constructor',true),false);
 assert.ok(proclaimLaw(alternate,'bastion',true));
 assert.equal(gateStrength(reload(alternate),'keep'),340);
 assert.match(s.history.at(-1).objective,/Malach/);
});

test('malformed checkpoints, legacy campaigns and unearned laws restore to safe defaults',()=>{
 const t={stage:3,seals:['keep','keep',{},null],law:'bastion',losses:-1,wonTurn:10};
 for(const s of [game({throne:t}),game({throne:{...t,seals:sites,stage:99}}),game({owned:['home'],throne:{...t,seals:sites}})]){
  assert.deepEqual(s.throne,{stage:0,law:null,seals:[],losses:0,wonTurn:0});
  assert.equal(gateStrength(s,'keep'),240);
 }
});

test('real intrigue resolves into either a pardon or armed revolt, with protected duties and non-repeatable rewards',()=>{
 const s=game({officerLoyalty:{outpost:{score:32}}});
 assert.ok(appointGovernor(s,'outpost','outpost',true));
 assert.ok(issueEdict(s,'outpost','levy',true));
 advanceWar(s);advanceWar(s);advanceWar(s);
 const unpardoned=reload(s);
 assert.equal(s.intrigue.disgrace.outpost,2);
 assert.ok(pardon(s,'outpost',true));
 advanceWar(s);advanceWar(s);
 assert.equal(s.rebellion,null);
 advanceWar(unpardoned);advanceWar(unpardoned);
 const r=reload(unpardoned);
 assert.equal(r.rebellion.id,'outpost');
 assert.equal(appointOfficer(r,'outpost',true),false);
 assert.equal(appointGovernor(r,'keep','outpost',true),false);
 assert.equal(dispatchGeneral(r,{id:'outpost',site:'thornhold',mission:'raid',indices:[0,1]},true),false);
 const b=rebelBattle(r);
 assert.equal(new Set([...b.units,...b.reserves].map(u=>u.id)).size,b.units.length+b.reserves.length);
 assert.ok(resolveBattle(r,b,true).rebellion);
 assert.equal(resolveBattle(r,b,true),null);
 assert.equal(r.rebellion,null);
});

test('succession impacts new armies and incoming envoys but never changes an army in transit',()=>{
 for(const heir of ['marshal','envoy']){
  const s=game({war:{last:'outpost'},succession:{contest:{site:'outpost',left:3}}});
  assert.ok(backHeir(s,'outpost',heir,true));
  advanceWar(s);advanceWar(s);advanceWar(s);
  assert.equal(s.succession.reigns.outpost,heir);
  assert.equal(s.war.threat.strength,1);
  if(heir==='envoy'){
   const pre=s.diplomacy.outpost.standing;
   assert.ok(negotiate(s,'outpost','envoy',true));
   assert.equal(s.diplomacy.outpost.standing,pre+30);
  }else{
   s.owned=['home','outpost'];s.war.threat=null;s.war.peace=1;s.war.raids=0;
   advanceWar(s);
   assert.equal(s.war.threat.strength,2);
  }
 }
});
