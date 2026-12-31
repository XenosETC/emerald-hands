import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {chooseClass} from '../classes.js';
import {resolveBattle} from '../battle-outcome.js';
import {createBattle,ability} from '../combat.js';
import {configureEncounter} from '../encounters.js';
import {LEGENDS,activeLegends,toggleLegend,weaponRank,weaponName,weaponProgress} from '../legendary.js';

const load=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
const equipped=classId=>load({...newCampaign(),classId,
  legends:Object.keys(LEGENDS),relics:Object.keys(LEGENDS)});

function settleHunt(state,{won=true,practice=false,patrol=false}={}){
  const b=createBattle(state,'hunt');
  b.destination=patrol?'scouts':'hunt';
  configureEncounter(b,b.destination);
  if(practice)b.practice={};
  if(patrol)b.fieldEvent={index:1};
  return resolveBattle(state,b,won);
}

for(const [classId,id,shield,names] of [
  ['vanguard','forgehammer','furnaceshield',['Heartforge Maul','Embercrest Maul','Caldera Maul']],
  ['tideblade','crescentsaber','tideshell',['Moonwake Saber','Riptide Saber','Tempest Saber']],
  ['warden','wildscepter','heartleaf',['Wildroot Scepter','Verdant Scepter','Worldtree Scepter']]
]){
  test(classId+' evolves on the second and fifth wins while retaining the original gear and set',()=>{
    let state=equipped(classId);
    for(let win=1;win<=6;win++){
      const before=state.gold;
      const rank=win<2?1:win<5?2:3;
      const upgraded=win===2||win===5;
      const report=settleHunt(state);
      assert.deepEqual(report.evolution,{id,name:names[rank-1],wins:Math.min(5,win),
        next:rank===1?2:rank===2?5:null,rank,upgraded});
      assert.equal(state.gold,before+85);
      state=load(state);
      assert.equal(state.history.at(-1).gear.includes(names[rank-1]),upgraded);
      assert.equal(weaponRank(state,id),rank);
      assert.equal(weaponName(state,id),names[rank-1]);
      assert.equal(weaponProgress(state,id).upcoming?.name,names[rank]);
      assert.deepEqual(activeLegends(state),{weapon:id,shield});
      assert.deepEqual(state.weaponWins,{[id]:Math.min(5,win)});
      const b=createBattle(state,'hunt');
      assert.equal(b.hero.weapon,'sword');
      const baseHealth=260+state.level*20;
      if(classId==='vanguard'){
        assert.equal(b.hero.damage,25+[10,15,20][rank-1]);
        assert.equal(b.hero.armorReduction,2+rank-1);
        assert.equal(b.hero.max,baseHealth+60);
      }else if(classId==='tideblade'){
        assert.equal(b.hero.attackCooldown,.48*[.88,.84,.8][rank-1]);
        assert.equal(b.hero.speed,165+18+6*(rank-1));
        assert.equal(b.hero.damage,25+8);
      }else{
        assert.equal(b.hero.maxMp,125+10*(rank-1));
        assert.equal(b.hero.max,baseHealth+40);
        b.hero.hp-=100;
        assert.ok(ability(b,'e'));
        assert.equal(b.hero.hp,b.hero.max-35+8*(rank-1));
        assert.equal(state.attributes.WIS,0);
      }
    }
  });
}

test('victories count only for the active weapon, including patrols but excluding practice',()=>{
  const s=equipped('vanguard');
  settleHunt(s,{won:false});
  settleHunt(s,{practice:true});
  assert.deepEqual(s.weaponWins,{});
  assert.equal(settleHunt(s,{patrol:true}).evolution.wins,1);
  assert.ok(toggleLegend(s,'forgehammer'));
  assert.equal(settleHunt(s).evolution,undefined);
  assert.ok(chooseClass(s,'tideblade'));
  assert.equal(settleHunt(s).evolution.wins,1);
  assert.ok(chooseClass(s,'vanguard'));
  assert.ok(toggleLegend(s,'forgehammer'));
  assert.ok(settleHunt(s).evolution.upgraded);
  assert.deepEqual(s.weaponWins,{forgehammer:2,crescentsaber:1});
});

test('old saves, bogus ranks, shield entries and unowned weapons are sanitized on load',()=>{
  const old=load({...newCampaign(),owned:['home','outpost'],classId:'vanguard'});
  assert.deepEqual(old.weaponWins,{});
  assert.equal(weaponRank(old,'forgehammer'),1);
  for(const invalid of [null,-5,2.5,'5',true,[2]]){
    const loaded=load({...old,weaponWins:{forgehammer:invalid,wildscepter:4,heartleaf:2,unknown:4}});
    assert.deepEqual(loaded.weaponWins,{});
  }
  assert.deepEqual(load({...old,weaponWins:{forgehammer:50}}).weaponWins,{forgehammer:5});
  assert.equal(weaponProgress(old,'constructor'),null);
  assert.equal(weaponProgress(old,'heartleaf'),null);
  assert.equal(weaponName(old,'heartleaf'),'Heartleaf Aegis');
});
