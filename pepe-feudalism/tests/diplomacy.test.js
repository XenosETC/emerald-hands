import test from 'node:test';
import assert from 'node:assert/strict';
import {alliedSite,atPeace,changeStanding,hydrateDiplomacy,negotiate,refusal,tickDiplomacy} from '../diplomacy.js';

const court=(extra={})=>hydrateDiplomacy({gold:500,owned:['home','outpost'],...extra});
const save=s=>hydrateDiplomacy(JSON.parse(JSON.stringify(s)));

test('old saves are neutral and malformed pacts do not suppress an invasion',()=>{
  assert.equal(alliedSite({}),null);
  assert.equal(atPeace({},'outpost'),false);
  const s=court({war:{threat:{site:'outpost'}},diplomacy:{
    outpost:{pact:'truce',turns:2,standing:120,sent:1},
    rimewall:{pact:'truce',turns:5,standing:Infinity},
    thornhold:{pact:'alliance',turns:7,standing:65},
    keep:{pact:'alliance',turns:4,standing:-200},
    home:{pact:'truce',turns:3}
  }});
  assert.deepEqual(s.diplomacy.outpost,{standing:100,sent:false,pact:null,turns:0});
  assert.deepEqual(s.diplomacy.rimewall,{standing:0,sent:false,pact:null,turns:0});
  assert.equal(s.diplomacy.keep.standing,-100);
  assert.equal(s.diplomacy.home,undefined);
  assert.equal(alliedSite(s),'thornhold');
  assert.equal(atPeace(s,'keep'),false);
  assert.deepEqual(save(s),s);
});

test('proposals recheck authority, treasury, valid targets and active invasions without side effects',()=>{
  const s=court({gold:39,war:{threat:{site:'keep'}}});
  const before=structuredClone(s);
  for(const args of [['outpost','envoy'],['outpost','truce',true],['keep','truce',true],
      ['keep','envoy',true],['rimewall','alliance',true],['thornhold','break',true],
      ['toString','envoy',true],[['keep'],'truce',true],['keep','__proto__',true]]){
    assert.equal(negotiate(s,...args),false);
  }
  assert.deepEqual(s,before);
  assert.match(refusal(s,'outpost','truce',true),/1 more gold/);
  assert.match(refusal(s,'keep','truce',true),/invasion/);
  assert.equal(negotiate(court({owned:['home']}),'outpost','truce',true),false);
  assert.equal(negotiate(court({gold:NaN}),'outpost','truce',true),false);
});

test('one envoy per turn across all factions, including after a reload',()=>{
  let s=court();
  assert.equal(changeStanding(s,'rimewall',-150),-100);
  assert.equal(changeStanding(s,'rimewall',80),80);
  assert.equal(negotiate(s,'rimewall','truce',true),false);
  assert.equal(negotiate(s,'rimewall','envoy',true),true);
  assert.equal(s.diplomacy.rimewall.standing,0);
  s=save(s);
  assert.equal(negotiate(s,'outpost','envoy',true),false);
  assert.equal(negotiate(s,'rimewall','envoy',true),false);
  assert.equal(s.gold,475);
  assert.equal(tickDiplomacy(s),'');
  assert.equal(changeStanding(s,'outpost',92),92);
  assert.equal(negotiate(s,'outpost','envoy',true),true);
  assert.equal(s.diplomacy.outpost.standing,100);
  tickDiplomacy(s);
  assert.equal(negotiate(s,'outpost','envoy',true),false);
  assert.equal(s.gold,450);
});

test('truces lock in four turns, an alliance requires a truce and standing and replaces its duration',()=>{
  let s=court();
  assert.ok(negotiate(s,'outpost','truce',true));
  assert.ok(!negotiate(s,'outpost','truce',true));
  assert.ok(!negotiate(s,'outpost','alliance',true));
  assert.ok(negotiate(s,'outpost','envoy',true));
  tickDiplomacy(s);
  assert.ok(negotiate(s,'outpost','envoy',true));
  assert.ok(negotiate(s,'outpost','alliance',true));
  assert.equal(s.gold,345);
  assert.equal(s.diplomacy.outpost.turns,8);
  assert.equal(s.diplomacy.outpost.standing,40);
  for(const id of ['keep','thornhold','rimewall'])assert.equal(s.diplomacy[id].standing,-15);
  changeStanding(s,'keep',60);
  assert.ok(!negotiate(s,'keep','alliance',true));
  assert.ok(negotiate(s,'keep','truce',true));
  assert.ok(!negotiate(s,'keep','alliance',true));
  assert.ok(!negotiate(s,'outpost','alliance',true));
  for(let i=1;i<=8;i++){
    s=save(s);
    assert.equal(alliedSite(s),'outpost');
    assert.equal(atPeace(s,'keep'),i<=4);
    assert.equal(tickDiplomacy(s),i===4?'Ashfang Keep truce expired.':i===8?'Reedwatch alliance expired.':'');
  }
  assert.equal(alliedSite(s),null);
  assert.equal(atPeace(s,'outpost'),false);
  assert.equal(s.gold,305);
});

test('a landless Crown can break a pact without gold to reclaim the signatory’s fort',()=>{
  const s=court({gold:40,claims:['outpost']});
  assert.ok(negotiate(s,'outpost','truce',true));
  s.owned=['home'];
  assert.equal(s.gold,0);
  assert.equal(negotiate(s,'outpost','break',false),false);
  assert.ok(negotiate(s,'outpost','break',true));
  assert.equal(atPeace(s,'outpost'),false);
  assert.equal(s.diplomacy.outpost.standing,-30);
  assert.equal(negotiate(s,'outpost','break',true),false);
  assert.equal(s.gold,0);
});
