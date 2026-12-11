import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FlightInput} from './input.mjs';

test('steering releases only its own touch and restores the remaining direction',()=>{
  const input=new FlightInput();
  input.pointer(1,'left',true);assert.equal(input.steer,-1);
  input.pointer(2,'right',true);assert.equal(input.steer,0);
  input.pointer(1,'left',false);assert.equal(input.steer,1);
  input.pointer(1,'left',false);assert.equal(input.steer,1,'duplicate lost capture cannot release another finger');
  input.pointer(2,'right',false);assert.equal(input.steer,0);
});

test('keyboard aliases and touch controls combine without releasing other held sources',()=>{
  const input=new FlightInput();
  input.key('KeyA',true);input.key('ArrowLeft',true);input.key('KeyA',false);assert.equal(input.steer,-1);
  input.pointer(1,'right',true);assert.equal(input.steer,0);
  input.key('ArrowLeft',false);assert.equal(input.steer,1);
  input.key('Space',true);input.pointer(2,'boost',true);input.pointer(2,'boost',false);assert.equal(input.boost,true);
  input.pointer(3,'boost',true);input.key('Space',false);assert.equal(input.boost,true);
  input.pointer(3,'boost',false);assert.equal(input.boost,false);
});

test('pause and phase cleanup clear every source and unrelated releases do nothing',()=>{
  const input=new FlightInput();input.key('KeyD',true);input.pointer(1,'boost',true);
  input.pointer(1,'left',false);assert.equal(input.boost,true);
  input.key('KeyX',true);input.pointer(2,'unknown',true);
  input.clear();assert.equal(input.boost,false);assert.equal(input.steer,0);
  input.pointer(1,'boost',false);input.key('KeyD',false);
  assert.equal(input.boost,false);assert.equal(input.steer,0);
});
