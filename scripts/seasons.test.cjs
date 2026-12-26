const {test} = require('node:test');
const assert = require('node:assert/strict');
const seasons = require('../arcade-seasons.js');
const challenges = require('../arcade-challenges.js');

function tab(month = '2026-12', saved = new Map()) {
  const host = new EventTarget();
  host.Event = Event;
  host.localStorage = {
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key,value),
  };
  let time = Date.parse(month+'-01T00:00:00Z');
  const api = host.ArcadeSeasons = seasons(host,() => time);
  return {api, host, saved, at: iso => { time = Date.parse(iso); }};
}
function winAll(api) {
  api.record('sprint',15,{routes:[5,5,5]});
  api.record('relay',12,{streak:12,turns:2});
  api.record('echo',25,{perfect:5});
  api.record('keys',24,{centered:12,caught:12});
  api.record('expert',12,{perfect:12,chain:12});
  api.record('gauntlet',20,{lost:0});
  api.record('gauntlet',35,{lost:0});
}
const progress = api => api.snapshot().goals.map(goal => goal.progress);
const storageEvent = (key,newValue) => Object.assign(new Event('storage'),{key,newValue});

test('UTC month rollover resets objectives at the finish time and retains the best season per theme', () => {
  const {api, saved, at} = tab();
  const december = api.snapshot();
  assert.equal(saved.size,0);
  assert.equal(december.name,'Moonlit Bloom');
  assert.equal(december.endsAt,Date.parse('2027-01-01T00:00:00Z'));
  at('2026-12-31T23:59:59.999Z');
  winAll(api);
  assert.equal(api.snapshot().count,6);
  assert.deepEqual(api.snapshot().unlocked,{bloom:6,forge:0,aurora:0});

  at('2027-01-01T00:00:00Z');
  const january = api.snapshot();
  assert.equal(january.name,'Sunforge');
  assert.equal(january.count,0);
  assert.equal(january.unlocked.bloom,6);
  api.record('echo',12,{perfect:3});
  api.record('relay',9);
  assert.equal(api.snapshot().unlocked.forge,2);
  at('2027-02-15T05:00:00Z');
  assert.equal(api.snapshot().name,'Aurora Drift');
  winAll(api);
  assert.equal(api.snapshot().count,6);
  at('2027-03-01T00:00:00Z');
  api.record('echo',15);
  assert.equal(api.snapshot().count,1);
  assert.deepEqual(tab('2027-03',saved).api.snapshot().unlocked,{bloom:6,forge:2,aurora:6});
  at('2028-02-28T23:59:59Z');
  assert.equal(api.snapshot().endsAt,Date.parse('2028-03-01T00:00:00Z'));
  assert.equal(saved.size,1);
  assert.equal(JSON.parse(saved.get(api.key)).id,'2027-03');
});

test('Moonlit Bloom only credits new finishes, including runs below a lifetime best', () => {
  const {api,host,saved} = tab();
  const scores = challenges(host);
  saved.set(scores.key,JSON.stringify({sprint:15,trials:{courtyard:{20:0}}}));
  saved.set('emerald-arcade-v1','profile');
  saved.set('shard-rush-keys-v1','24');
  assert.equal(api.snapshot().count,0);
  scores.recordSecret('moonwell',5);
  scores.recordTrial('unknown',20,0);
  scores.recordSprint(7);
  api.record('echo',14);
  api.record('keys',15);
  api.record('expert',5);
  api.record('relay',9,{streak:3});
  assert.equal(api.snapshot().count,0);
  assert.deepEqual(progress(api),['7 / 8','3 / 4','14 / 15','15 / 16','5 / 6','0 / 1']);
  scores.recordSprint(8);
  scores.recordTrial('courtyard',20,1);
  assert.equal(api.snapshot().count,2);
  assert.equal(scores.snapshot().sprint,15);
  assert.equal(scores.snapshot().trials.courtyard[20],0);
  assert.equal(saved.get('emerald-arcade-v1'),'profile');
  assert.equal(saved.get('shard-rush-keys-v1'),'24');
});

test('Sunforge grades balanced routes, skill metrics and unique boss waves across maps', () => {
  const {api,host} = tab('2027-01');
  const scores = challenges(host);
  function sprint(routes) {
    const path = [478,478,340].map(y => Array(121).fill(y));
    const hits = routes.flatMap(count => Array.from({length:5},(_,i)=>Number(i<count)));
    scores.recordSprint(routes.reduce((a,b)=>a+b),{path,hits});
  }
  sprint([5,5,2]);
  sprint([1,5,5]);
  api.record('relay',8);
  api.record('echo',22,{perfect:2});
  api.record('keys',18,{centered:6,caught:12});
  api.record('expert',11,{perfect:3});
  scores.recordTrial('courtyard',20,1);
  scores.recordTrial('twinroot-grove',20,0);
  assert.deepEqual(progress(api),['2 / 3','8 / 9','2 / 3','6 / 7','3 / 4','1 / 2']);
  assert.equal(api.snapshot().count,0);
  sprint([3,3,3]);
  api.record('relay',9);
  api.record('echo',12,{perfect:3});
  api.record('keys',14,{centered:7,caught:7});
  api.record('expert',11,{perfect:4});
  scores.recordTrial('courtyard',50,3);
  assert.equal(api.snapshot().count,6);
});

test('Aurora Drift rewards turns, flawless boss wins and consecutive gold gates', () => {
  const {api} = tab('2027-02');
  api.record('sprint',12,{routes:[4,4,4]});
  api.record('relay',11,{turns:1});
  api.record('echo',19);
  api.record('keys',18,{centered:9,caught:9});
  api.record('expert',11,{perfect:7,chain:2});
  api.record('gauntlet',20,{lost:1});
  assert.deepEqual(progress(api),['4 / 5','1 / 2','19 / 20','9 / 10','2 / 3','0 / 1']);
  assert.equal(api.snapshot().count,0);
  api.record('sprint',5,{routes:[0,5,0]});
  api.record('relay',8,{turns:2});
  api.record('echo',20);
  api.record('keys',10,{centered:0,caught:10});
  api.record('expert',10,{perfect:3,chain:3});
  api.record('gauntlet',50,{lost:0});
  assert.equal(api.snapshot().count,6);
});

test('corrupt records and malformed submissions cannot award goals or unlocks', () => {
  const {api,saved} = tab('2027-02');
  saved.set(api.key,'{error');
  assert.equal(api.snapshot().count,0);
  saved.set(api.key,JSON.stringify({id:'2027-02',results:{
    sprint:15,relay:'2',echo:true,keys:[10],expert:3.5,gauntlet:8,
  },unlocked:{bloom:'6',forge:99,aurora:-1}}));
  const value = saved.get(api.key);
  api.record('sprint',5,{routes:[0,0,6]});
  api.record('sprint',5,{routes:[5,0,1]});
  api.record('relay',1,{turns:2});
  api.record('echo','25');
  api.record('keys',0,{centered:8,caught:12});
  api.record('expert',9,{perfect:2,chain:3});
  api.record('gauntlet',49,{lost:0});
  api.record('gauntlet',20,{lost:-1});
  api.record('constructor',50);
  api.record('__proto__',50);
  assert.equal(saved.get(api.key),value);
  assert.equal(api.snapshot().count,0);
  assert.deepEqual(api.snapshot().unlocked,{bloom:0,forge:0,aurora:0});
});

test('cross-tab reconciliation retains both simultaneous finishes without ping-pong writes', () => {
  const {api:a,host,saved} = tab();
  const {api:b,host:other} = tab('2026-12',saved);
  const writes = [];
  other.localStorage.setItem = (key,raw) => { writes.push(raw); saved.set(key,raw); };
  let change = 0;
  host.addEventListener('arcade:seasonchange',() => change++);
  a.record('echo',22);
  const first = saved.get(a.key);
  saved.delete(a.key); // B also read the empty save just before A wrote.
  b.record('sprint',8);
  host.dispatchEvent(storageEvent(a.key,saved.get(a.key)));
  other.dispatchEvent(storageEvent(a.key,first));
  other.dispatchEvent(storageEvent(a.key,saved.get(a.key)));
  assert.equal(writes.length,1);
  assert.equal(change,2);
  assert.equal(b.snapshot().count,2);
  assert.equal(b.snapshot().unlocked.bloom,2);
  assert.deepEqual(a.snapshot(),b.snapshot());
  saved.clear();
  host.dispatchEvent(storageEvent(a.key,null));
  other.dispatchEvent(storageEvent(null,null));
  b.record('relay',7,{streak:5});
  host.dispatchEvent(storageEvent(a.key,saved.get(a.key)));
  assert.equal(a.snapshot().count,1);
});

test('blocked reads and writes have a temporary fallback that retries without overwriting other records', () => {
  const {api,host,saved} = tab();
  const storage = host.localStorage;
  const blocked = () => {throw new Error('blocked')};
  host.localStorage = {getItem:blocked,setItem:blocked};
  api.record('sprint',10);
  assert.equal(api.snapshot().temporary,true);
  assert.equal(api.snapshot().count,1);
  const other = tab('2026-12',saved);
  other.api.record('relay',10,{streak:4});
  host.localStorage = {...storage,setItem:blocked};
  api.record('echo',20);
  assert.equal(api.snapshot().count,3);
  assert.equal(other.api.snapshot().count,1);
  host.localStorage = storage;
  api.record('expert',7);
  assert.equal(api.snapshot().temporary,false);
  assert.equal(other.api.snapshot().count,4);
  host.localStorage = {getItem:blocked};
  api.record('echo',25);
  host.dispatchEvent(new Event('emeraldarcade:reset'));
  assert.equal(api.snapshot().count,0);
});
