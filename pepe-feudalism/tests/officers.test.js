import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,recruit} from '../campaign.js';
import {createBattle,stepBattle} from '../combat.js';
import {hydrateOfficers,appointOfficer,officerAvailable,officerProgress,advanceOfficer,
  initOfficers,stepOfficer,OFFICERS} from '../officers.js';
import {trainRegiment,regimentAt} from '../regional-troops.js';

function campaign(id){
  const s=hydrateOfficers({...newCampaign(),gold:500,legends:[OFFICERS[id].relic]});
  assert.equal(appointOfficer(s,id,true),true);
  return s;
}

function setup(id){
  const s=campaign(id),b=createBattle(s,'hunt');
  return {s,b,allies:b.units.filter(u=>u.team===0),foes:b.units.filter(u=>u.team===1)};
}

function damage(b,o,u,n){u.hp=Math.max(0,u.hp-n);}

test('regiments give all seven armies distinct training and only fort defenders opt in',()=>{
  const troop=(origin,props={})=>({team:0,origin,speed:70,damage:10,range:50,...props});
  for(const [origin,change] of Object.entries({
    home:{armorReduction:1},outpost:{range:66},port:{speed:85},
    rimewall:{range:59},keep:{damage:12},thornhold:{speed:77,damage:11},sunspire:{armorReduction:2,speed:64}
  })){
    const unit=troop(origin);
    trainRegiment(unit);
    trainRegiment(unit);
    assert.deepEqual(unit, {...troop(origin),...change,regiment:regimentAt(origin)});
  }
  const archer=troop('frostford',{range:235,team:1});
  trainRegiment(archer);assert.equal(archer.range,235);
  trainRegiment(archer,true);assert.equal(archer.range,271);
  for(const props of [{hero:true},{structure:true},{captain:'Pyre'}]){
    const u=troop('keep',props);trainRegiment(u);assert.equal(u.damage,10);
  }
});

test('the warband and its reserves keep their specialty without changing campaign stats',()=>{
  const s=campaign('outpost');
  s.army=Array(13).fill('spearman');
  s.armyOrigins=Array(13).fill('thornhold');
  const before=structuredClone(s),b=createBattle(s,'hunt');
  assert.equal(b.units[1].damage,11);
  assert.equal(b.reserves[0].damage,11);
  assert.equal(b.hero.regiment,undefined);
  assert.deepEqual(s,before);
});

test('captured forts train regional elites with their own specialties',()=>{
  const state={...newCampaign(),owned:['home','rimewall','thornhold'],gold:500,location:'rimewall'};
  assert.ok(recruit(state,'holyMage'));assert.ok(recruit(state,'holyKnight'));
  assert.equal(recruit(state,'frogGuardian'),false);
  state.location='thornhold';
  assert.ok(recruit(state,'frogGuardian'));assert.equal(recruit(state,'holyMage'),false);
  const b=createBattle(state,'hunt');
  const [mage,knight,guardian]=b.units.slice(4,7);
  assert.equal(mage.range,281);assert.equal(knight.range,61);
  assert.equal(guardian.damage,17);assert.equal(guardian.speed,62);
});

test('the combat clock grants a favored opening volley while Crown waits for user input',()=>{
  const s=campaign('highpass');
  s.armyOrigins=['rimewall','port','frostford'];
  const b=createBattle(s,'hunt');
  for(let i=0;i<143;i++)stepBattle(b,1/60);
  assert.equal(b.officer.casts,0);
  stepBattle(b,1/60);
  assert.equal(b.officer.casts,1);
  assert.equal(b.attack,false);assert.equal(b.hero.swing,0);
  assert.equal(b.units.filter(u=>u.team===1&&u.stagger>0).length,3);
});

test('castle ownership, recovered relics and legacy contracts open recruitment without granting free hires',()=>{
  const s=hydrateOfficers({...newCampaign(),owned:['home','outpost'],legends:['crescentsaber'],
    quests:{jade:'completed'},officer:'keep',officers:['keep','unknown'],officerWins:{keep:23}});
  for(const id of ['outpost','highpass','jadeforest'])assert.equal(officerAvailable(s,id),true);
  assert.equal(officerAvailable(s,'keep'),false);
  assert.equal(s.officer,null);
  assert.deepEqual(s.officers,[]);
  assert.deepEqual(s.officerWins,{});
  for(const id of ['keep','constructor','__proto__',null,[]])assert.equal(appointOfficer(s,id,true),false);
  assert.equal(appointOfficer(s,'highpass'),false);
  assert.equal(s.gold,140);
});

test('officers charge a single hiring fee, switch for free and retain separate progress on reload',()=>{
  const s=campaign('keep');assert.equal(s.gold,340);
  s.legends.push('forgehammer');
  const b=createBattle(s,'hunt');
  assert.equal(advanceOfficer(s,{...b,practice:{}}),'');
  assert.equal(advanceOfficer(s,{...b,result:'defeat'}),'');
  assert.equal(advanceOfficer(s,{...b,commander:{id:'keep'}}),'');
  assert.equal(s.officerWins.keep,0);
  assert.match(advanceOfficer(s,b),/1 \/ 2/);
  assert.match(advanceOfficer(s,b),/Promoted to rank 2/);
  s.gold=99;
  assert.equal(appointOfficer(s,'outpost',true),false);assert.equal(s.officer,'keep');
  s.gold=100;
  assert.ok(appointOfficer(s,'outpost',true));assert.equal(s.gold,0);
  assert.ok(appointOfficer(s,'outpost',true));assert.equal(s.officer,null);
  assert.ok(appointOfficer(s,'keep',true));assert.equal(s.gold,0);
  const restored=hydrateOfficers(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(officerProgress(restored,'keep'),{rank:2,wins:2,next:5});
  assert.deepEqual(officerProgress(restored,'outpost'),{rank:1,wins:0,next:2});
  assert.equal(restored.officer,'keep');
  for(let i=0;i<6;i++)advanceOfficer(restored,b);
  assert.deepEqual(officerProgress(restored,'keep'),{rank:3,wins:5,next:null});
});

test('only active favored troops accelerate support. Retreat, rematches and drills suspend it',()=>{
  const {b,allies}=setup('jadeforest');
  b.hero.hp-=50;
  b.order='retreat';stepOfficer(b,5,damage);
  b.order='attack';b.practice={};stepOfficer(b,5,damage);
  b.practice=null;b.commander={id:'jadeforest'};stepOfficer(b,5,damage);
  b.commander=null;
  assert.equal(b.officer.cd,3);
  stepOfficer(b,2.4,damage);
  assert.equal(b.officer.casts,1);
  assert.equal(b.officer.favored,3);
  assert.equal(b.hero.hp,b.hero.max-28);
  allies[1].hp=0;
  stepOfficer(b,8,damage);
  assert.equal(b.officer.favored,2);
  assert.equal(b.officer.casts,1);
  stepOfficer(b,2,damage);
  assert.equal(b.officer.casts,2);
  assert.equal(allies[1].hp,0);
  assert.equal(b.order,'attack');
});

test('Cinder Rain centers a bounded strike on Crown’s target and respects wards',()=>{
  const {b,foes}=setup('outpost');
  for(const u of foes){u.x=800;u.y=300;}
  foes[0].x=350;foes[1].x=760;
  foes[3].commanderId='keep';
  b.commander={id:'keep',wardUntil:6};
  b.targetId=foes[1].id;
  stepOfficer(b,3,damage);
  assert.deepEqual(foes.map(u=>u.max-u.hp),[0,24,24,0,24]);
  assert.equal(b.officer.impact.points.length,3);
  assert.equal(b.targetId,foes[1].id);
});

test('Rime Volley picks enemy ranged units first and never stuns captains or structures',()=>{
  const {b,foes}=setup('highpass');
  foes[4].range=300;foes[4].captain='Pyre';
  foes[0].range=275;foes[0].structure=true;
  stepOfficer(b,3,damage);
  assert.deepEqual(foes.map(u=>u.max-u.hp),[16,0,0,16,16]);
  assert.equal(foes[3].stagger,1.5);
  assert.equal(foes[0].stagger,undefined);
  assert.equal(foes[4].stagger,undefined);
});

test('Grove Pact waits for wounds, skips fallen allies and caps healing at three targets',()=>{
  const {b,allies}=setup('jadeforest');
  stepOfficer(b,5,damage);
  assert.equal(b.officer.casts,0);
  for(const u of allies)u.hp=u.max-1;
  stepOfficer(b,.01,damage);
  assert.equal(allies.filter(u=>u.hp===u.max).length,3);
  assert.equal(b.effects.filter(e=>e.healing&&e.text==='+1').length,3);
});

test('Night Harvest converts actual damage to health and cannot drain siege structures',()=>{
  const {s,b,foes}=setup('keep');
  s.officerWins.keep=5;
  initOfficers(b,s);
  assert.equal(b.officer.rank,3);
  b.hero.hp-=80;
  foes[4].hp=foes[4].max=150;foes[4].structure=true;
  stepOfficer(b,3,damage);
  assert.equal(b.hero.hp,b.hero.max-80);
  assert.equal(foes[4].hp,78);
  stepOfficer(b,10,(b,o,u,n)=>damage(b,o,u,Math.min(19,n)));
  assert.equal(b.hero.hp,b.hero.max-71);
});
