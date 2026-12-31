import test from 'node:test';
import assert from 'node:assert/strict';
import {COMMANDERS,commanderReport} from '../commanders.js';
import {practiceBattle} from '../practice.js';
import {stepBattle} from '../combat.js';
import {walkStep} from '../battle-pad.js';
import {resolveBattle} from '../battle-outcome.js';
import {newCampaign} from '../campaign.js';
import {activeLegends,LEGENDS} from '../legendary.js';
import {CLASSES} from '../classes.js';

for(const id of Object.keys(COMMANDERS)){
  test('every augmented class can borrow its complete set for '+id+' without campaign rewards',()=>{
    const campaign=newCampaign(),before=structuredClone(campaign);
    for(const path of CLASSES){
      for(const branch of [1,2]){
        for(const augment of [1,2]){
          const b=practiceBattle(path.id,branch,branch,augment,id);
          const {weapon,shield}=activeLegends(b.practice.player);
          assert.equal(LEGENDS[weapon].classId,path.id);
          assert.equal(LEGENDS[shield].classId,path.id);
          assert.equal(b.loadout.v.id,path.ascensions[branch-1].id);
          assert.equal(b.loadout.v.augment,augment);
          assert.equal(b.hero.maxMp,path.id==='warden'?125:100);
          assert.equal(b.units.find(u=>u.id===b.commander.caster).commanderId,id);
          assert.equal(b.units.filter(u=>!u.hero&&u.team===0).length,8);
          assert.equal(resolveBattle(campaign,b,true),null);
          assert.equal(resolveBattle(campaign,b,false),null);
          assert.deepEqual(campaign,before);
        }
      }
    }
  });
}

test('a step walks a diagonal out of Shadow Cross and reports one dodge',()=>{
  const b=practiceBattle('warden',1,1,2,'keep');
  const advance=n=>{for(let i=0;i<n;i++)stepBattle(b,1/60);};
  advance(100);
  assert.equal(b.commander.cast.name,'Shadow Cross');
  const {x,y}=b.hero;
  b.targetId=b.commander.caster;b.attack=true;
  walkStep(b,-1,1);
  assert.equal(b.hero.x,x);
  assert.equal(b.targetId,null);
  assert.equal(b.attack,false);
  assert.ok(Math.abs(Math.hypot(b.target.x-x,b.target.y-y)-145)<.01);
  advance(105);
  assert.equal(b.commander.record.dodges,1);
  assert.match(commanderReport(b.commander),/Lord Ashfang · 1 dodged/);
  walkStep(b,0,-1);
  walkStep(b,0,0);
  assert.equal(b.target,null);
  const now=b.hero.y;
  advance(15);
  assert.equal(b.hero.y,now);
});

test('invalid trials cannot start an encounter or give a level five character relics',()=>{
  assert.equal(practiceBattle('warden',1,1,1,'__proto__'),null);
  assert.equal(practiceBattle('warden',1,0,0,'highpass'),null);
  assert.equal(practiceBattle('tideblade',2).commander,undefined);
  assert.deepEqual(practiceBattle('warden',1,2,2).practice.player.relics,[]);
});

test('phase rehearsal starts the chosen wave and keeps its weapon loan separate',()=>{
  const b=practiceBattle('tideblade',1,2,2,'keep',3,3);
  const lord=b.units.find(u=>u.commanderId==='keep');
  assert.equal(lord.hp,Math.floor(lord.max*.3));
  assert.equal(b.commander.stage,3);
  assert.equal(b.commander.summoned,2);
  assert.equal(b.enemyReserves.filter(u=>u.summonId==='keep').length,2);
  assert.equal(b.ultimate.charge,100);
  assert.equal(b.practice.player.weaponWins.crescentsaber,5);
  assert.equal(practiceBattle('tideblade',1,1,1,'outpost',3,3),null);
  const fresh=practiceBattle('tideblade',1,2,2,'keep');
  assert.equal(fresh.commander.stage,1);
  assert.equal(fresh.commander.summoned,0);
  assert.equal(fresh.practice.player.weaponWins?.crescentsaber??0,0);
});
