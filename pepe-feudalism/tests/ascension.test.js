import test from 'node:test';
import assert from 'node:assert/strict';
import {CLASSES,chooseClass,chooseBranch,chooseAscension,chooseAugment,hydrateClass,classLoadout} from '../classes.js';
import {newCampaign} from '../campaign.js';
import {castClassSkill,createBattle,stepBattle,classCastHint} from '../combat.js';
import {configureCommander} from '../commanders.js';

test('V progression is independent of Z and X, with one reversible mastery at level six',()=>{
  const icons=[];
  for(const path of CLASSES){
    const s={level:3};
    assert.equal(chooseClass(s,path.id),true);
    assert.equal(chooseAscension(s,1),false);
    assert.equal(classLoadout(s).v,null);
    for(let i=1;i<=2;i++){
      s.level=4;
      assert.ok(chooseAscension(s,i));
      assert.equal(s.augment,0);
      assert.equal(chooseAscension(s,i),false);
      const base=classLoadout(s).v;
      assert.equal(base.id,path.ascensions[i-1].id);
      assert.equal(base.augments.length,2);
      icons.push(base.icon);
      s.level=5;
      assert.equal(chooseAugment(s,1),false);
      s.level=6;
      assert.ok(chooseAugment(s,1));
      const power=classLoadout(s).v;
      assert.ok(power.power>base.power);
      assert.ok(chooseAugment(s,2));
      const saved=hydrateClass(JSON.parse(JSON.stringify(s)));
      assert.equal(classLoadout(saved).v.power,base.power);
      assert.equal(classLoadout(saved).v.upgrade,base.augments[1].description);
      assert.equal(power.augment,1);
      assert.equal(chooseAugment(s,2),false);
    }
    chooseBranch(s,2);
    assert.ok(classLoadout(s).x.upgraded);
    assert.ok(classLoadout(s).z.upgraded);
    assert.equal(classLoadout(s).v.augment,2);
    chooseClass(s,path.id==='warden'?'vanguard':'warden');
    assert.equal(classLoadout(s).v,null);
    assert.equal(s.augment,0);
  }
  assert.deepEqual(icons,[9,10,11,12,13,14]);
});

test('legacy, invalid and underleveled saves cannot equip an ascension or augment',()=>{
  const s={classId:'warden',level:8};
  assert.equal(classLoadout(s).v,null);
  assert.equal(chooseAugment(s,1),false);
  for(const invalid of ['1',1.5,-1,null,[],true,3]){
    assert.equal(chooseAscension(s,invalid),false);
    const malformed=hydrateClass({...s,ascension:invalid,augment:1});
    assert.equal(malformed.ascension,0);
    assert.equal(malformed.augment,0);
    assert.equal(hydrateClass({...s,ascension:1,augment:invalid}).augment,0);
  }
  assert.equal(hydrateClass({...s,level:3,ascension:1,augment:1}).ascension,0);
  assert.equal(hydrateClass({...s,level:5,ascension:1,augment:1}).augment,0);
});

function arena(classId,ascension,augment=2){
  const b=createBattle({...newCampaign(),army:[],level:6,classId,branch:2,ascension,augment},'hunt');
  const template=b.units[1];
  b.units=[b.hero];
  const add=(x,y=0,options={})=>{
    const u={...template,x:b.hero.x+x,y:b.hero.y+y,id:b.units.length,range:0,speed:0,hp:500,max:500,...options};
    b.units.push(u);
    return u;
  };
  return {b,h:b.hero,add};
}

function cast(b){
  const before=b.hero.mp,skill=b.loadout.v;
  assert.equal(classCastHint(b,'v'),'');
  assert.equal(castClassSkill(b,'v'),true);
  assert.ok(b.v>0);
  assert.equal(b.hero.mp,before-skill.cost);
  const fx=b.effects.find(e=>e.classFx===skill.icon);
  assert.ok(fx);
  for(const key of ['x','y','toX','toY','facing','duration','radius'])assert.ok(Number.isFinite(fx[key]));
  assert.equal(fx.life,fx.duration);
  return fx;
}
function step(b,count){
  for(let i=0;i<count;i++)stepBattle(b,1/60);
}
function blocked(b){
  const copy=structuredClone(b);
  assert.ok(classCastHint(b,'v'));
  assert.equal(castClassSkill(b,'v'),false);
  assert.deepEqual(copy,b);
}

test('invalid V casts cost nothing and Wisdom reduces recovery time',()=>{
  const {b,h,add}=arena('vanguard',1);
  add(390);blocked(b);
  add(-100);h.mp=35;blocked(b);
  h.mp=100;b.attributes={WIS:10};
  cast(b);assert.equal(b.v,7.2);blocked(b);
  step(b,432);
  assert.equal(b.v,0);
  b.result='victory';blocked(b);
});

test('Meteor Hammer rewards Fault Line stagger and utility staggers captains for half duration',()=>{
  const {b,add}=arena('vanguard',1);
  const target=add(260),captain=add(300,85,{captain:'Leader'}),totem=add(295,-85,{structure:true});
  const outside=add(-80),other=add(175,75);
  b.targetId=target.id;
  assert.ok(castClassSkill(b,'z'));
  const before=target.hp;
  cast(b);
  assert.equal(target.hp,before-86);
  assert.equal(target.stagger,1.5); // The existing, longer Fault Line stun survives.
  assert.equal(other.stagger,1.2);
  assert.equal(captain.hp,436);assert.equal(captain.stagger,.6);
  assert.equal(totem.hp,436);assert.equal(totem.stagger,undefined);
  assert.equal(outside.hp,500);
});

test('Iron Bastion absorbs after armor, passes on overflow and expires on time',()=>{
  const {b,h,add}=arena('vanguard',2);
  const ally=add(-150,0,{team:0,hp:400}),outside=add(-270,0,{team:0,hp:300});
  const attacker=add(85,0,{range:120,damage:40});
  h.hp-=40;h.armorReduction=4;
  cast(b);
  assert.equal(ally.hp,422);assert.equal(ally.bastion.hp,44);
  assert.equal(outside.hp,300);assert.equal(outside.bastion,undefined);
  step(b,1);
  assert.equal(h.hp,h.max-18);assert.equal(h.bastion.hp,8);
  attacker.cd=0;step(b,1);
  assert.equal(h.hp,h.max-46);assert.equal(h.bastion,null);
  attacker.range=0;step(b,298);
  assert.equal(ally.bastion,null);
});

test('Vanguard can interrupt a live commander cast or shield Crown from the impact',()=>{
  for(const choice of [1,2]){
    const {b,h,add}=arena('vanguard',choice);
    const captain=add(345);
    configureCommander(b,'outpost');
    step(b,90);
    assert.ok(b.commander.cast);
    cast(b);
    step(b,1);
    if(choice===1){
      assert.ok(captain.stagger>0);
      assert.equal(b.commander.cast,null);
    }else{
      assert.ok(b.commander.cast);
      step(b,110);
      assert.ok(b.commander.landing);
      assert.ok((h.bastion?.hp??0)<44);
    }
    assert.equal(h.hp,h.max);
  }
});

test('Storm Surge arcs once per eligible target up to four, shortening X on every hit',()=>{
  const {b,add}=arena('tideblade',1);
  const targets=[100,240,380,520,660].map(x=>add(x));
  b.x=7;
  cast(b);
  assert.deepEqual(targets.map(t=>t.hp),[455,500,500,500,500]);
  step(b,21);
  assert.deepEqual(targets.map(t=>t.hp),[455,455,455,455,500]);
  const arcs=b.effects.filter(e=>e.classFx===11);
  assert.deepEqual(arcs.map(e=>e.x),[b.hero.x,...targets.slice(0,3).map(t=>t.x)]);
  assert.ok(Math.abs(b.x-2.65)<.001);
  assert.equal(b.storm,null);
});

test('Echo Step retreats smoothly, refreshes Wave Cut and repeats only on the original target',()=>{
  const {b,h,add}=arena('tideblade',2);
  const enemy=add(145),other=add(-130);
  b.targetId=enemy.id;b.z=3;
  const start=h.x;
  cast(b);blocked(b);
  assert.equal(enemy.hp,454);
  assert.equal(b.z,0);assert.equal(b.targetId,null);
  step(b,6);assert.ok(h.x<start&&h.x>start-170);
  step(b,15);
  assert.equal(h.x,start-170);assert.equal(b.dash,null);
  assert.equal(enemy.hp,408);assert.equal(other.hp,500);
  assert.ok(b.effects.some(e=>e.classFx===12&&e.echo));
  const edge=arena('tideblade',2,1);edge.h.x=45;
  const weak=edge.add(65,0,{hp:22});
  edge.add(210);cast(edge.b);step(edge.b,25);
  assert.equal(weak.hp,0);assert.equal(edge.h.x,35);
  assert.ok(!edge.b.effects.some(e=>e.echo));
});

test('Sunburst can burst a distant populated mark, amplify root damage or replace an empty mark',()=>{
  const {b,h,add}=arena('warden',1);
  const target=add(540,0,{root:2}),near=add(160);
  b.mark={x:target.x,y:target.y,life:1};
  cast(b);
  assert.equal(target.hp,426);assert.equal(near.hp,500);
  assert.equal(b.mark.life,7);
  b.v=0;h.mp=100;b.mark={x:1100,y:600,life:.5};
  cast(b);
  assert.equal(near.hp,444);
  assert.deepEqual(b.mark,{x:near.x,y:near.y,life:7});
});

test('Sacred Grove pulses five times at the planted location, ignoring the dead and capping resources',()=>{
  const {b,h,add}=arena('warden',2);
  const ally=add(-120,0,{team:0,hp:300}),dead=add(-70,0,{team:0,hp:0});
  add(600);
  h.hp-=9;cast(b);
  step(b,59);assert.equal(ally.hp,300);
  step(b,1);assert.equal(ally.hp,314);assert.equal(h.hp,h.max);
  assert.ok(Math.abs(h.mp-76)<.001);
  h.x+=300;h.hp-=50;
  step(b,60);assert.ok(Math.abs(h.mp-84)<.001);assert.equal(h.hp,h.max-50);
  h.x-=300;step(b,180);
  assert.equal(h.mp,h.maxMp);assert.equal(ally.hp,370);assert.equal(dead.hp,0);
  assert.equal(b.grove,null);
});
