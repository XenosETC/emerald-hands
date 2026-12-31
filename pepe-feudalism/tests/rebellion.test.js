import {appointGovernor} from '../governors.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {hydrateAdventure} from '../adventure.js';
import {newCampaign,migrateSave,validSave} from '../campaign.js';
import {changePost} from '../dominion.js';
import {activeCapital} from '../capitals.js';
import {OFFICER_SEATS,loyaltyFor} from '../officers.js';
import {stepBattle} from '../combat.js';
import {
 hydrateRebellion,tickRebellion,rebelWarning,rebelDuty,rebelBattle,resolveRebellion,
 reconcileRebel,currentRebel,REBEL_HOSTS
} from '../rebellion.js';

const kingdom=(patch={})=>hydrateRebellion(hydrateAdventure({
 ...newCampaign(),owned:['home','outpost','thornhold','rimewall','keep'],
 officers:['outpost'],officerLoyalty:{outpost:{score:10}},gold:200,...patch
}));
const reload=s=>hydrateRebellion(hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s)))));
const tick=s=>{s.war.turn++;return tickRebellion(s);};

test('an unpaid grievance and reserve disloyalty can raise only one host, with three full turns to respond',()=>{
 const s=kingdom({officers:['outpost','highpass'],legends:['crescentsaber'],
  rebelGrudge:{id:'highpass',site:'thornhold'}});
 assert.match(tick(s),/Ylva Frostveil/);
 assert.deepEqual(s.rebellion,{id:'highpass',site:'thornhold',left:3,cause:'desertion'});
 assert.equal(s.rebelGrudge,null);
 assert.equal(rebelDuty(s,'outpost'),'');
 assert.match(rebelDuty(s,'highpass'),/revolt/);
 const loaded=reload(s);
 assert.deepEqual(loaded.rebellion,s.rebellion);
 assert.match(tick(loaded),/2 turns/);
 assert.match(tick(loaded),/1 turn/);
 assert.ok(loaded.owned.includes('thornhold'));
 assert.match(tick(loaded),/seized/);
 assert.equal(loaded.rebellion.left,0);
 assert.equal(loaded.war.losses,1);
 assert.equal(loaded.owned.includes('thornhold'),false);
 assert.equal(tick(loaded),'');
 assert.equal(loaded.war.losses,1);
 assert.match(rebelWarning(loaded),/controls/);
});

test('duties, disgrace, pardons, stable loyalty and active invasions protect against conflicting orders',()=>{
 for(const patch of [{officer:'outpost'},{governors:{outpost:{id:'outpost',edict:'walls'}}},
  {intrigue:{disgrace:{outpost:1}}},{rebelPardons:{outpost:true}},
  {officerLoyalty:{outpost:{score:11}}},{owned:['home']},
  {owned:['home','outpost'],war:{threat:{site:'outpost',left:2,total:3,strength:1}}}]){
  const s=kingdom(patch);
  assert.equal(tick(s),'');
  assert.equal(s.rebellion,null);
 }
 const s=kingdom();
 s.expeditions=[{id:'outpost'}];
 assert.equal(tick(s),'');
 s.expeditions=[];
 assert.match(tick(s),/Pyre/);
});

test('occupying a capital suspends its bonus and holds its garrison until the city is liberated',()=>{
 const s=kingdom({capital:'outpost',officers:['outpost','highpass'],legends:['crescentsaber'],
  governors:{outpost:{id:'highpass',edict:'embassy'}}});
 assert.ok(changePost(s,'outpost','station',true,0));
 for(let i=0;i<4;i++)tick(s);
 assert.equal(activeCapital(s),null);
 assert.equal(s.governors.outpost,undefined);
 assert.equal(changePost(s,'outpost','recall',true),false);
 assert.ok(s.claims.includes('outpost'));
 assert.ok(validSave(s));
 const occupied=reload(s);
 assert.equal(occupied.rebellion.left,0);
 occupied.owned.push('outpost');
 assert.match(tick(occupied),/Garrison freed/);
 assert.ok(changePost(occupied,'outpost','recall',true));
 assert.ok(activeCapital(occupied));
 assert.equal(occupied.rebellion,null);
 assert.equal(loyaltyFor(occupied,'outpost').score,35);
 assert.equal(tick(occupied),'');
});

test('amnesty and local favors are settlement-only, cost more in occupation and never charge twice',()=>{
 const s=kingdom();
 tick(s);
 assert.equal(reconcileRebel(s,'gold'),false);
 assert.equal(reconcileRebel(s,'standing',true),false);
 assert.equal(reconcileRebel(s,'forged',true),false);
 assert.equal(s.gold,200);
 assert.ok(reconcileRebel(s,'gold',true));
 assert.equal(s.gold,130);
 assert.equal(loyaltyFor(s,'outpost').score,55);
 assert.equal(reconcileRebel(s,'gold',true),false);
 const lost=kingdom({gold:129,diplomacy:{outpost:{standing:45}}});
 for(let i=0;i<4;i++)tick(lost);
 assert.equal(reconcileRebel(lost,'gold',true),false);
 assert.ok(reconcileRebel(lost,'standing',true));
 assert.equal(lost.gold,129);
 assert.equal(lost.diplomacy.outpost.standing,0);
 assert.equal(loyaltyFor(lost,'outpost').score,45);
 assert.ok(lost.owned.includes('outpost'));
 assert.equal(rebelWarning(lost),'');
});

test('each rebel leads a distinct live column with their spell phases and reinforcements',()=>{
 const lines=new Set();
 for(const id of Object.keys(REBEL_HOSTS)){
  const s=kingdom({officers:[id],legends:['wildscepter','crescentsaber'],officerLoyalty:{[id]:{score:4}},
   army:Array(12).fill('guard'),armyXp:Array(12).fill(3),armyOrigins:Array(12).fill('outpost'),upgrade:3,level:8});
  tick(s);
  const b=rebelBattle(s);
  assert.equal(b.site,'hunt');
  assert.equal(b.destination,OFFICER_SEATS[id]);
  assert.equal(b.commander.id,id);
  assert.equal(b.order,'attack');
  const enemies=b.units.filter(u=>u.team===1);
  lines.add(enemies.map(u=>u.type).join(' '));
  assert.equal(enemies.length,8);
  assert.ok(currentRebel(s,b));
  for(let i=0;i<6000&&!b.result;i++)stepBattle(b,1/60,{' ':true});
  assert.equal(b.result,'victory',id);
  assert.equal(b.commander.stage,id==='keep'?3:2);
  assert.ok(b.commander.summoned>0);
  assert.match(resolveRebellion(s,b,true),/surrendered/);
  assert.equal(resolveRebellion(s,b,true),'');
  assert.equal(s.rebellion,null);
 }
 assert.equal(lines.size,4);
});

test('withdrawal does not end a revolt. Stale engagements cannot resurrect a lost or liberated fort',()=>{
 const s=kingdom({gold:0});
 tick(s);
 const first=rebelBattle(s);
 assert.match(resolveRebellion(s,first,false),/continues/);
 assert.equal(resolveRebellion(s,first,true),'');
 const stale=rebelBattle(s);
 for(let i=0;i<3;i++)tick(s);
 assert.equal(resolveRebellion(s,stale,true),'');
 const battle=rebelBattle(s);
 assert.equal(battle.units.filter(u=>u.team===1).length,10);
 assert.equal(resolveRebellion(s,{...battle,practice:true},true),'');
 assert.match(resolveRebellion(s,battle,true),/reclaimed/);
 assert.equal(s.owned.filter(id=>id==='outpost').length,1);
 assert.equal(s.rebellion,null);
 assert.equal(s.gold,0);
});

test('malformed saves cannot invent a rebel, capture a city or duplicate the serving commander',()=>{
 const base={id:'outpost',site:'outpost',left:3,cause:'loyalty'};
 for(const patch of [{left:4},{left:0},{left:1.5},{cause:'bogus'},{id:'constructor'},{id:'highpass'},{site:'home'}]){
  const s=kingdom({rebellion:{...base,...patch}});
  assert.equal(s.rebellion,null);
  assert.equal(rebelBattle(s),null);
  assert.ok(s.owned.includes('outpost'));
 }
 const s=kingdom({officer:'outpost',rebellion:base,rebelGrudge:{id:'outpost',site:'outpost'},rebelLog:[42,'x'.repeat(400)]});
 assert.equal(s.rebellion,null);
 assert.equal(s.rebelGrudge,null);
 assert.deepEqual(s.rebelLog,[]);
});

test('appointing a former governor during a civil war disperses their supporters before reload',()=>{
 const s=kingdom({officers:['outpost','highpass'],legends:['crescentsaber'],
  rebellion:{id:'outpost',site:'outpost',cause:'loyalty',left:2},
  rebelGrudge:{id:'highpass',site:'thornhold'}});
 assert.ok(s.rebelGrudge);
 assert.equal(appointGovernor(s,'keep','highpass',true),true);
 assert.equal(s.rebelGrudge,null);
 const next=reload(s);
 assert.deepEqual(next.rebellion,s.rebellion);
 assert.equal(next.rebelGrudge,s.rebelGrudge);
 assert.equal(next.governors.keep.id,'highpass');
});
