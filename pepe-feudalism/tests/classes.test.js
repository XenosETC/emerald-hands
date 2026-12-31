import test from 'node:test';
import assert from 'node:assert/strict';
import {CLASSES,chooseClass,chooseBranch,chooseMastery,classLoadout,hydrateClass} from '../classes.js';

test('old saves stay untrained and malformed choices cannot unlock skills',()=>{
  const state={level:1};
  assert.equal(classLoadout(state),null);
  assert.deepEqual(hydrateClass(state),{level:1,classId:null,branch:0,mastery:0});
  assert.equal(chooseClass(state,'constructor'),false);
  assert.equal(chooseBranch(state,1),false);
  const broken={level:5,classId:'__proto__',branch:2,mastery:2};
  hydrateClass(broken);
  assert.equal(classLoadout(broken),null);
  assert.equal(broken.branch,0);
  for(const branch of ['2',3,-1,null,{},false]){
    const s=hydrateClass({level:4,classId:'vanguard',branch,mastery:2});
    assert.equal(classLoadout(s).x,null);
    assert.equal(s.mastery,0);
  }
  const low=hydrateClass({level:1,classId:'warden',branch:1,mastery:1});
  assert.equal(classLoadout(low).z.upgraded,false);
  assert.equal(low.branch,0);
});

test('each class unlocks one starting skill, a choice of branches and one mastery before both',()=>{
  const ids=new Set(),icons=new Set();
  for(const path of CLASSES){
    for(const branch of [1,2]){
      const s={level:1};
      assert.ok(chooseClass(s,path.id));
      assert.equal(chooseBranch(s,branch),false);
      assert.equal(classLoadout(s).x,null);
      assert.equal(classLoadout(s).z.name,path.skills[0].name);
      s.level=2;
      assert.equal(chooseBranch(s,'1'),false);
      assert.ok(chooseBranch(s,branch));
      const basic=classLoadout(s);
      assert.equal(basic.x.name,path.skills[branch].name);
      assert.equal(chooseMastery(s,1),false);
      s.level=3;
      assert.ok(chooseMastery(s,1));
      const z=classLoadout(s);
      assert.ok(z.z.power>basic.z.power);
      assert.deepEqual(z.x,basic.x);
      assert.ok(chooseMastery(s,2));
      const x=classLoadout(s);
      assert.ok(x.x.power>basic.x.power);
      assert.deepEqual(x.z,basic.z);
      s.level=5;
      assert.equal(chooseMastery(s,1),false);
      const both=classLoadout(hydrateClass(JSON.parse(JSON.stringify(s))));
      assert.deepEqual(both.z,z.z);
      assert.deepEqual(both.x,x.x);
      for(const skill of [both.z,both.x]){
        assert.ok(skill.upgraded&&skill.cost>0&&skill.cooldown>0&&skill.upgrade);
        ids.add(skill.id);icons.add(skill.icon);
      }
    }
  }
  assert.equal(ids.size,9);
  assert.deepEqual([...icons].sort(),[0,1,2,3,4,5,6,7,8]);
});

test('retraining changes skills without affecting gear, resources, or a battle snapshot',()=>{
  const saved={level:4,gold:142,spentPoints:5,armor:'basalt',weapon:'sword',inventory:['potion']};
  const s=structuredClone(saved);
  chooseClass(s,'warden');
  assert.equal(chooseMastery(s,2),false);
  chooseBranch(s,1);
  chooseMastery(s,2);
  const battle=classLoadout(s);
  assert.equal(chooseClass(s,'warden'),false);
  assert.equal(chooseBranch(s,1),false);
  assert.ok(chooseBranch(s,2));
  assert.ok(classLoadout(s).x.upgraded);
  assert.equal(classLoadout(s).x.id,'briarRing');
  assert.equal(battle.x.id,'bloom');
  assert.ok(chooseClass(s,'tideblade'));
  assert.deepEqual(s,{...saved,classId:'tideblade',branch:0,mastery:0});
  assert.equal(classLoadout(s).x,null);
  assert.equal(battle.x.upgraded,true);
});
