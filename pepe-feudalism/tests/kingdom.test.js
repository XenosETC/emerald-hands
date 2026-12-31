import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {advanceWar,resolveFront} from '../warfare.js';
import {applyKingdom,claimCount,gateBonus,hydrateKingdom,kingdomIncome,projectStatus,
  PROJECTS,soldierBonus,upgradeKingdom,warningBonus} from '../kingdom.js';

function realm(){
  return hydrateKingdom({...newCampaign(),gold:3000,owned:['home','outpost'],
    claims:['outpost','thornhold','rimewall']});
}

test('old and malformed kingdoms hydrate without phantom tiers or claims',()=>{
  const s=hydrateKingdom(newCampaign());
  assert.deepEqual(s.kingdom,{masonry:0,barracks:0,trade:0,beacons:0});
  assert.equal(upgradeKingdom(s,'barracks',true),false);
  s.claims=['home','outpost','outpost','unknown'];
  s.owned=['home','outpost'];
  s.kingdom={masonry:1,barracks:-2,trade:'3',beacons:2,extra:1};
  hydrateKingdom(s);
  assert.equal(claimCount(s),1);
  assert.deepEqual(s.kingdom,{masonry:1,barracks:0,trade:0,beacons:0});
  assert.equal(projectStatus(s,'masonry').missing,1);
  assert.equal(upgradeKingdom(s,'masonry',true),false);
  assert.equal(kingdomIncome(s),0);
});

test('one captured fort unlocks the first purchase, only in a settlement with enough gold',()=>{
  const s=hydrateKingdom({...newCampaign(),owned:['home','outpost'],gold:90});
  assert.equal(projectStatus(s,'masonry').ready,true);
  const before=structuredClone(s);
  assert.equal(upgradeKingdom(s,'masonry'),false);
  assert.equal(upgradeKingdom(s,'toString',true),false);
  assert.equal(upgradeKingdom(s,'__proto__',true),false);
  assert.equal(upgradeKingdom(s,['trade'],true),false);
  assert.deepEqual(s,before);
  s.gold=89;
  assert.equal(projectStatus(s,'masonry').shortfall,1);
  assert.equal(upgradeKingdom(s,'masonry',true),false);
  assert.equal(s.gold,89);
  s.gold++;
  assert.equal(upgradeKingdom(s,'masonry',true),true);
  assert.equal(gateBonus(s),80);
  assert.equal(s.gold,0);
});

test('all four paths have exactly three persistent ranks paid in sequence',()=>{
  let s=realm();
  for(const [tier,cost] of [[1,90],[2,170],[3,260]]){
    for(const id of Object.keys(PROJECTS)){
      const before=s.gold;
      assert.equal(upgradeKingdom(s,id,true),true);
      assert.equal(s.gold,before-cost);
      assert.equal(s.kingdom[id],tier);
    }
    s=hydrateKingdom(migrateSave(JSON.parse(JSON.stringify(s))));
    assert.equal(gateBonus(s),[0,80,160,260][tier]);
    assert.equal(warningBonus(s),tier);
    assert.equal(kingdomIncome(s),[0,5,9,14][tier]);
    assert.equal(soldierBonus(s),[0,8,16,25][tier]);
  }
  const before=structuredClone(s);
  for(const id of Object.keys(PROJECTS))assert.equal(upgradeKingdom(s,id,true),false);
  assert.deepEqual(s,before);
});

test('a captured market pays once per controlled fort and resumes after recapture',()=>{
  const s=realm();
  assert.ok(upgradeKingdom(s,'trade',true));
  s.owned.push('thornhold','rimewall');
  assert.equal(kingdomIncome(s),15);
  s.owned=['home'];
  hydrateKingdom(s);
  assert.equal(kingdomIncome(s),0);
  assert.equal(s.kingdom.trade,1);
  assert.ok(upgradeKingdom(s,'trade',true));
  s.owned.push('outpost');
  assert.equal(kingdomIncome(s),9);
});

test('beacons only lengthen future warnings and stay built through occupation',()=>{
  const s=realm();
  advanceWar(s);
  advanceWar(s);
  assert.equal(s.war.threat.left,3);
  assert.ok(upgradeKingdom(s,'beacons',true));
  assert.equal(s.war.threat.left,3);
  resolveFront(s,{destination:'outpost',defense:{}},true);
  advanceWar(s);
  advanceWar(s);
  assert.equal(s.war.threat.left,4);
  for(let turn=0;turn<4;turn++)advanceWar(s);
  assert.deepEqual(s.owned,['home']);
  hydrateKingdom(s);
  assert.equal(warningBonus(s),1);
});

test('barracks trains living deployed and reserve soldiers once, leaving Crown, structures and drills alone',()=>{
  const s=realm();
  assert.ok(upgradeKingdom(s,'barracks',true));
  const unit={team:0,hp:30,max:60};
  const others=[{hero:true},{team:1},{structure:'gate'},{hp:0}].map(x=>({...unit,...x}));
  const b={units:[{...unit},...structuredClone(others)],reserves:[{...unit}]};
  const drill={...structuredClone(b),practice:{}};
  applyKingdom(drill,s);
  assert.deepEqual(drill.units,b.units);
  assert.deepEqual(drill.reserves,b.reserves);
  applyKingdom(b,s);
  applyKingdom(b,s);
  assert.deepEqual(b.units.slice(1),others);
  assert.deepEqual(b.units[0],{team:0,hp:38,max:68});
  assert.deepEqual(b.reserves[0],b.units[0]);
});
