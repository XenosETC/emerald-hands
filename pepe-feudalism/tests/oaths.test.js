import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {createBattle,stepBattle,collectObjective} from '../combat.js';
import {configureEncounter} from '../encounters.js';
import {OFFICERS,hydrateOfficers,appointOfficer,advanceOfficer} from '../officers.js';
import {
 OATHS,OATH_READY,hydrateOaths,acceptOath,advanceOaths,claimOath,eliteUnlocked,oathObjective
} from '../oaths.js';

function company(id){
 const s=hydrateOfficers({...newCampaign(),gold:1200,level:6,wins:10,
  legends:Object.values(OFFICERS).map(o=>o.relic),army:[...Array(9).fill('guard'),...Array(3).fill('archer')],
  armyXp:Array(12).fill(3),armyOrigins:Array(12).fill('cinderford')});
 assert.ok(appointOfficer(s,id,true));
 return hydrateOaths(s);
}
const reload=s=>hydrateOaths(hydrateOfficers(JSON.parse(JSON.stringify(s))));

function win(s){
 const b=createBattle(s,'hunt');
 b.destination=oathObjective(s).target;
 configureEncounter(b,b.destination);
 for(let n=0;n<60*90&&!b.result;n++){
  if(b.mission?.type==='rescue'){
   b.target=b.mission.captives.find(u=>!u.freed)??null;
   collectObjective(b);
  }
  stepBattle(b,1/60,{' ':true});
 }
 assert.equal(b.result,'victory',b.destination);
 assert.ok(advanceOfficer(s,b));
 return b;
}

for(const id of Object.keys(OATHS))test(id+' can earn the regiment through three replayable encounters without a war',()=>{
 let s=company(id);
 assert.ok(acceptOath(s,id,true));
 for(let n=1;n<=3;n++){
  const battle=win(s);
  assert.match(advanceOaths(s,battle),new RegExp(n+'/3'));
  assert.equal(s.oaths[id],n+1);
  assert.ok(!eliteUnlocked(s,id));
  s=reload(s);
 }
 assert.equal(oathObjective(s),null);
 assert.equal(s.oaths[id],OATH_READY);
 assert.equal(claimOath(s,id),false);
 const gold=s.gold;
 assert.ok(claimOath(s,id,true));
 assert.equal(claimOath(s,id,true),false);
 assert.equal(acceptOath(s,id,true),false);
 assert.equal(s.gold,gold);
 assert.ok(appointOfficer(s,id,true));
 assert.equal(s.officer,null);
 assert.ok(eliteUnlocked(reload(s),id));
});

test('old saves unlock nothing, malformed stages and uncommissioned claims are ignored',()=>{
 const s=company('outpost');
 delete s.oaths;
 assert.deepEqual(reload(s).oaths,{});
 assert.equal(acceptOath(s,'keep',true),false);
 assert.equal(acceptOath(s,'outpost'),false);
 for(const stage of ['5',Infinity,-1,6,1.5,{},false]){
  s.oaths={outpost:stage,keep:5,toString:3};
  assert.deepEqual(reload(s).oaths,{});
 }
 assert.equal(acceptOath(s,'__proto__',true),false);
 assert.equal(claimOath(s,'keep',true),false);
});

test('practice, casualties of war, wrong destinations and reserve officers grant no chapter',()=>{
 const s=company('outpost');
 assert.ok(appointOfficer(s,'highpass',true));
 assert.ok(acceptOath(s,'outpost',true));
 assert.ok(acceptOath(s,'highpass',true));
 const b={officer:{id:'outpost'},destination:'hunt'};
 assert.equal(advanceOaths(s,b),'');
 assert.ok(appointOfficer(s,'outpost',true));
 for(const invalid of [{practice:{}},{result:'defeat'},{border:{}},{fieldEvent:{}},
  {officer:null},{destination:'ruins'},{commander:{id:'outpost'}}]){
  assert.equal(advanceOaths(s,{...b,...invalid}),'');
 }
 assert.equal(claimOath(s,'outpost',true),false);
 assert.equal(acceptOath(s,'outpost',true),false);
 assert.match(advanceOaths(s,b),/1\/3/);
 assert.deepEqual(s.oaths,{outpost:2,highpass:1});
});

test('spell, deployment, origin and survival conditions apply to the fighters on the field',()=>{
 const archer={team:0,type:'archer',hp:30,origin:'cinderford'};
 for(const [id,stage,extra] of [
  ['highpass',1,{}],['keep',3,{}],
  ['highpass',3,{reserves:[archer]}],
  ['jadeforest',1,{units:[archer,{...archer,hp:0}]}],
  ['jadeforest',1,{units:[{...archer,hero:true}]}],
  ['keep',2,{units:[{...archer,origin:'home'},{...archer,team:1}]}]
 ]){
  const s=company(id);
  s.oaths[id]=stage;
  const b={destination:oathObjective(s).target,officer:{id,casts:0},units:[],...extra};
  assert.match(advanceOaths(s,b),/pending/);
  assert.equal(s.oaths[id],stage);
 }
});

test('wars can substitute for a specific chapter and only advance that chapter',()=>{
 for(const [id,stage,action] of [
  ['outpost',3,{defense:{}}],['highpass',2,{interception:true}],
  ['jadeforest',3,{defense:{}}],['keep',2,{breach:{}}]
 ]){
  const s=company(id);
  s.oaths[id]=stage;
  const b={destination:'rimewall',officer:{id},...action};
  assert.ok(advanceOaths(s,b));
  assert.equal(advanceOaths(s,b),'');
  assert.equal(s.oaths[id],stage+1);
 }
});
