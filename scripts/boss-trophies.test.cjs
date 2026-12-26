const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const challenges = require('../arcade-challenges.js');
const trophies = require('../arcade-boss-trophies.js');

function fixture() {
  const data = new Map([['emerald-arcade-v1','wallet'],['emerald-arcade-pets-v1','companion']]);
  const events = [];
  const host = {Event,dispatchEvent:e => events.push(e.type),localStorage:{
    getItem:k => data.get(k) ?? null,
    setItem:(k,v) => data.set(k,v),
    removeItem:k => data.delete(k)
  }};
  const records = host.ArcadeChallenges = challenges(host);
  const shelf = trophies(host);
  return {data,events,host,records,shelf};
}

test('lifetime trophies follow existing validated map bests and preserve the original records', () => {
  const {data,records,shelf} = fixture();
  data.set(records.key, JSON.stringify({
    trials:{courtyard:{20:3,35:-1,50:0},'floodgate-delta':{20:'0',50:0},extra:{20:3,35:0,50:4}},
    gauntlets:{courtyard:4,'floodgate-delta':6}
  }));
  data.set(shelf.key,'tyrant');
  const before = new Map(data);
  assert.deepEqual(shelf.trophies().map(t=>[t.id,t.wins,t.perfect,t.tier]),[
    ['warboss',1,0,'Bronze'],['tyrant',0,0,'Locked'],['sovereign',2,2,'Bronze'],['gauntlet',1,0,'Bronze']
  ]);
  assert.equal(shelf.equipped(),null);
  for (const t of shelf.trophies()) assert.ok(fs.existsSync(path.resolve(__dirname,'..',t.art)),t.art);
  assert.deepEqual(data,before);
  data.set(records.key, '{broken');
  assert.equal(shelf.trophies().some(t=>t.level),false);
});

test('distinct trial and gauntlet maps promote medals, with no credit for duplicate clears or worse results', () => {
  const {records,shelf} = fixture();
  const {maps} = records;
  for (let i=0;i<maps.length;i++) {
    const before=records.snapshot();
    for (const loss of [2,3]) {
      records.recordTrial(maps[i],50,loss);
      records.recordGauntlet(maps[i],loss);
    }
    const after=records.snapshot();
    const ranks=['Bronze','Bronze','Silver','Silver','Silver','Gold'];
    assert.deepEqual(shelf.trophies().map(t=>t.tier),['Locked','Locked',ranks[i],ranks[i]]);
    assert.deepEqual(shelf.upgrades(before,after).map(t=>t.id),[0,2,5].includes(i)?['sovereign','gauntlet']:[]);
    assert.deepEqual(shelf.upgrades(after,after),[]);
  }
  for (const id of maps.slice(1)) {
    records.recordTrial(id,50,0);
    records.recordGauntlet(id,0);
  }
  assert.equal(shelf.trophies()[3].tier,'Gold');
  assert.equal(shelf.trophies()[3].target,0);
  const before = records.snapshot();
  records.recordTrial(maps[0],50,0);
  records.recordGauntlet(maps[0],0);
  records.recordGauntlet(maps[0],5);
  assert.deepEqual(shelf.upgrades(before,records.snapshot()).map(t=>t.tier),['Mythic','Mythic']);
});

test('the only trophy write is a validated selection, resolved again on promotion or record reset', () => {
  const {data,events,records,shelf} = fixture();
  assert.equal(shelf.equip('tyrant'),false);
  assert.equal(shelf.equip('__proto__'),false);
  assert.deepEqual(events,[]);
  records.recordTrial('courtyard',35,4);
  const before=new Map(data);
  assert.ok(shelf.equip('tyrant'));
  assert.equal(shelf.equipped().tier,'Bronze');
  assert.deepEqual(data,new Map([...before,[shelf.key,'tyrant']]));
  assert.deepEqual(events,['arcade:trophychange']);
  for (const id of records.maps.slice(1,3)) records.recordTrial(id,35,3);
  assert.equal(shelf.equipped().tier,'Silver');
  assert.ok(shelf.equip(null));
  assert.equal(shelf.equipped(),null);
  assert.equal(data.has(shelf.key),false);
  shelf.equip('tyrant');
  data.delete(records.key);
  assert.equal(shelf.equipped(),null);
  assert.equal(data.get('emerald-arcade-v1'),'wallet');
  assert.equal(data.get('emerald-arcade-pets-v1'),'companion');
});

test('device write failures keep equipment and removal local to the visit', () => {
  const {data,host,records,shelf} = fixture();
  records.recordTrial('courtyard',20,1);
  records.recordTrial('courtyard',35,1);
  shelf.equip('warboss');
  host.localStorage.removeItem=host.localStorage.setItem=()=>{throw new Error('device full')};
  assert.ok(shelf.equip('tyrant'));
  assert.equal(shelf.equipped().id,'tyrant');
  assert.ok(shelf.equip(null));
  assert.equal(shelf.equipped(),null);
  assert.equal(data.get(shelf.key),'warboss');
  Object.defineProperty(host,'localStorage',{get:()=>{throw new Error('blocked')}});
  assert.equal(trophies(host).equipped(),null);
});
