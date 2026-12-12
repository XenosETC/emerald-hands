import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,act,step,domainReady,snapshot,GROUND,DOMAIN} from '../core.js';
import {abilityStatus} from '../ability-status.js';
import {attemptAction} from '../action-feedback.js';
const unlocked=()=>createState({version:2,xp:600,oath:true,training:3,seals:['frozen','crimson','void'],complete:true});

test('same-frame jump then Domain waits for landing without spending Spirit or starting cooldown',()=>{
  const s=unlocked();assert.equal(act(s,'jump'),true);assert.equal(s.player.y,GROUND);assert.ok(s.player.vy<0);
  const sp=s.player.sp;
  assert.equal(domainReady(s),false);assert.equal(abilityStatus(s,'domain').reason,'Land first');
  assert.equal(attemptAction(s,'domain'),false);
  assert.equal(s.player.domain,null);assert.equal(s.player.sp,sp);assert.equal(s.player.domainCooldown,0);
  assert.ok(s.events.some(event=>event.text==='Kek Domain · Land first'));
  for(let i=0;i<90;i++)step(s,{},1/60);
  assert.equal(s.player.y,GROUND);assert.equal(s.player.vy,0);assert.equal(domainReady(s),true);
  assert.equal(attemptAction(s,'domain'),true);assert.equal(s.player.sp,sp-DOMAIN.cost);
  for(let i=0;i<150;i++){step(s,{right:true},1/60);assert.equal(s.player.y,GROUND);assert.equal(s.player.vy,0);}
  assert.equal(s.events.filter(event=>event.type==='domainPulse').length,1);
});

test('Domain rejects vertical motion at the floor in either direction and keeps readiness feedback consistent',()=>{
  for(const vy of [-720,-.01,.01,400]){
    const s=unlocked();s.player.vy=vy;
    const before=snapshot(s);
    assert.equal(domainReady(s),false);assert.equal(abilityStatus(s,'domain').ready,false);
    assert.equal(abilityStatus(s,'domain').reason,'Land first');assert.equal(act(s,'domain'),false);
    assert.deepEqual(snapshot(s),before);
  }
});
