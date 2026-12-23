const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const lib = require('../arcade-library.js');
const root = path.resolve(__dirname, '..');
const challenges = require('../arcade-challenges.js');

test('Passport grades finished runs, including zero, without writing profile or derived stars', () => {
  const data = new Map([['emerald-arcade-v1','untouched']]);
  const localStorage = {getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,value)};
  const api = challenges({localStorage});
  let keys = null;
  const book = require('../arcade-passport.js')({ArcadeLibrary:lib, ArcadeChallenges:api,
    ArcadePet:{pets:[{id:'pepe'}]}, ShardRushKeys:{best:()=>keys,unlock:16,maximum:24}});
  const read = () => book.snapshot(localStorage);
  const set = (key,value) => data.set(book.keys[key],JSON.stringify(value));
  const rift = (cleared,maxCleared) => set('rift',{expert:{score:450,cleared,perfect:0,maxCleared}});
  assert.equal(read().total,0);
  assert.deepEqual(read().entries.map(x=>x.href), [
    'pepecoin-run.html?challenge=sprint','pepe-temple-run/index.html?challenge=relay','etc-pets.html?challenge=echo',
    'shard-rush.html?mode=keys','emerald-galactic-heroes.html?mode=expert','pepe-tower-defense.html?challenge=gauntlet'
  ]);
  data.set(book.keys.cover,'crown');
  set('echo',{best:25,pet:'missing'});
  set('relay',{best:13});
  for (const high of [undefined, 13, 3, '12']) {
    rift(8,high);
    assert.equal(read().total,0);
  }
  for (const [grade,sprint,relay,echo,rush] of [[1,0,0,0,0],[2,10,8,15,16],[3,15,12,25,24]]) {
    api.recordSprint(sprint);
    if (grade === 1) api.recordTrial('courtyard',20,1);
    else api.recordGauntlet('courtyard',grade === 2 ? 1 : 0);
    keys = rush;
    set('echo',{best:echo,pet:'pepe'});
    set('relay',{best:relay});
    rift(0,relay);
    const previous = new Map(data);
    const result = read();
    assert.deepEqual(result.entries.map(e=>e.stars),Array(6).fill(grade));
    assert.equal(result.total,grade*6);
    assert.equal(result.cover.id,grade === 3 ? 'crown' : 'storm');
    assert.deepEqual(data,previous);
  }
  assert.equal(read().rank,'Legend');
  assert.equal(data.get('emerald-arcade-v1'),'untouched');
});

test('sprint replays stay paired to the best, with malformed or obsolete paths safely ignored', () => {
  let raw;
  const api = challenges({localStorage:{getItem:() => raw, setItem:(key,value) => { raw=value; }}});
  const ghost = {path:[478,478,340].map(y=>Array(121).fill(y)), hits:[1,...Array(14).fill(0)]};
  api.recordSprint(1);
  api.recordSprint(1, ghost);
  api.recordTrial('courtyard', 20, 1);
  api.recordSprint(0, {...ghost,hits:Array(15).fill(0)});
  api.recordSprint(1, {...ghost,path:ghost.path.map(leg => leg.map(() => 220))});
  assert.deepEqual(api.snapshot().ghost, ghost);
  api.recordSprint(2);
  assert.equal(api.snapshot().ghost, undefined);
  for (const bad of [{path:[]}, {path:[...ghost.path,null]}, {hits:Array(15).fill(0)},
    {hits:[true,...Array(14).fill(0)]}, {path:[Array(121).fill(479),...ghost.path.slice(1)]}]) {
    raw = JSON.stringify({sprint:1,ghost:{...ghost,...bad}});
    assert.equal(api.snapshot().ghost, undefined);
    assert.equal(api.snapshot().sprint,1);
  }
});

test('challenge bests preserve zero, reject invalid inputs and merge across sequential visits', () => {
  const data = new Map([['emerald-arcade-v1','untouched']]);
  const localStorage = {getItem:key=>data.get(key) ?? null, setItem:(key,value)=>data.set(key,value)};
  const first = challenges({localStorage});
  const other = challenges({localStorage});
  const maps = require('../pepe-tower-maps.js').maps;
  assert.deepEqual(first.maps, maps.map(map=>map.id));
  first.recordTrial('courtyard',20,0);
  first.recordSecret('moonwell',0);
  other.recordTrial('floodgate-delta',50,3);
  other.recordSprint(0);
  assert.equal(first.snapshot().sprint,0);
  assert.equal(other.snapshot().secrets.moonwell,0);
  first.recordSprint(13);
  first.recordGauntlet('twinroot-grove',1);
  first.recordSecret('stormwire',5);
  other.recordGauntlet('twinroot-grove',4);
  other.recordTrial('courtyard',20,5);
  other.recordSecret('stormwire',1);
  other.recordSprint(9);
  const expected = {trials:{courtyard:{20:0},'floodgate-delta':{50:3}}, gauntlets:{'twinroot-grove':1},
    secrets:{moonwell:0,stormwire:5}, sprint:13, temporary:false};
  assert.deepEqual(challenges({localStorage}).snapshot(),expected);
  for (const bad of [-1,2.5,Infinity,NaN,null,{},'1',true,999]) {
    first.recordSecret('moonwell',bad);
    first.recordTrial('courtyard',35,bad);
    first.recordSprint(bad);
    first.recordGauntlet('courtyard',bad);
  }
  first.recordTrial('courtyard',49,0);
  first.recordTrial('__proto__',20,0);
  first.recordSecret('constructor',5);
  first.recordGauntlet('courtyard',6);
  assert.deepEqual(other.snapshot(),expected);
  assert.equal(data.get('emerald-arcade-v1'),'untouched');
  assert.equal(data.size,2);
});

test('corrupt and blocked challenge storage keeps only validated records and recovers failed writes', () => {
  let data = '{', blocked = true;
  const api = challenges({localStorage:{
    getItem:()=>data,
    setItem:(_,value)=>{ if (blocked) throw new Error('quota'); data=value; }
  }});
  assert.equal(api.snapshot().sprint,null);
  data = JSON.stringify({trials:{constructor:{20:0},courtyard:{35:-1,50:3}},sprint:'15',secrets:{emberfall:6}});
  api.recordSprint(11);
  assert.deepEqual(api.snapshot(), {trials:{courtyard:{50:3}},gauntlets:{},secrets:{},sprint:11,temporary:true});
  data = JSON.stringify({gauntlets:{courtyard:0}});
  blocked = false;
  api.recordTrial('twinroot-grove',35,2);
  assert.deepEqual(api.snapshot(),{trials:{'twinroot-grove':{35:2}},gauntlets:{courtyard:0},secrets:{},sprint:11,temporary:false});
  const offline = challenges({ get localStorage() { throw new Error('blocked'); } });
  offline.recordSecret('emberfall',4);
  assert.deepEqual(offline.snapshot(),{trials:{},gauntlets:{},secrets:{emberfall:4},sprint:null,temporary:true});
});

test('library restores only the correct challenge on each cabinet', () => {
  for (const [id,mode] of [['pepeRun','sprint'],['towerDefense','gauntlet'],['pets','echo'],['templeRun','relay']]) {
    const item = lib.visit(null,id,10,mode).recent[0];
    assert.equal(lib.destination(item),lib.byId(id).path+'?challenge='+mode);
    for (const other of ['daily','keys','rift',mode==='gauntlet'?'sprint':'gauntlet',mode+'&amp;skip=1']) {
      assert.equal(lib.destination({id,mode:other}),lib.byId(id).path);
    }
  }
});

test('every released game has one catalog entry, local page, and visit hook', () => {
  assert.equal(lib.games.length, 21);
  assert.equal(new Set(lib.games.map(game => game.id)).size, 21);
  const hub = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const game of lib.games) {
    assert.ok(hub.includes(`href="${game.path}"`), game.id);
    const html = fs.readFileSync(path.join(root, game.path), 'utf8');
    const version = ['templeRun', 'galaxy', 'pets'].includes(game.id) ? 'passport-1'
      : game.id === 'rush' ? 'library-4' : 'library-2';
    assert.ok(html.includes('arcade-library.js?v=' + version), game.id);
    assert.ok(html.includes('arcade-visit.js?v=' + version), game.id);
  }
});

test('new Pepe games appear in their real genres and touch filter excludes keyboard games', () => {
  assert.deepEqual(lib.select(null, { genre: 'strategy' }).map(game => game.id), ['feudalism', 'towerDefense', 'pepePoker', 'pepeCheckers', 'pepeChess', 'pepeWars']);
  assert.ok(lib.select(null, { genre: 'adventure' }).some(game => game.id === 'soulWorld'));
  assert.ok(lib.select(null, { genre: 'arcade', touch: true }).some(game => game.id === 'templeRun'));
  assert.ok(!lib.select(null, { touch: true }).some(game => game.id === 'feudalism'));
  assert.ok(lib.select(null, { touch: true }).some(game => game.id === 'rumble'));
  for (const query of ["pepes paradox", "Pepe’s Paradox", "Pepe's Paradox"]) {
    assert.deepEqual(lib.select(null, { genre: "adventure", touch: true, query }).map(game => game.id), ["paradox"]);
  }
});

test('One More Launch is discoverable and its visit hook preserves independent saves', () => {
  assert.deepEqual(lib.select(null, {genre: 'arcade', touch: true, query: 'one more launch'}).map(g => g.id), ['oneMoreLaunch']);
  assert.equal(lib.destination({id: 'oneMoreLaunch'}), 'pepe-one-more-launch/index.html');
  const values = new Map([['pepe-one-more-launch-v1', '{"cash":420,"best":6000}'], ['emerald-arcade-v3', 'preserve-wallet']]);
  const getStorage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'arcade-visit.js'), 'utf8'), {
    window: {ArcadeLibrary: lib}, document: {currentScript: {src: 'https://arcade.test/arcade-visit.js'}},
    location: {pathname: '/pepe-one-more-launch/index.html', search: ''}, URL, Date, localStorage: getStorage,
  });
  assert.equal(lib.read(getStorage).recent[0].id, 'oneMoreLaunch');
  assert.equal(values.get('pepe-one-more-launch-v1'), '{"cash":420,"best":6000}');
  assert.equal(values.get('emerald-arcade-v3'), 'preserve-wallet');
  assert.equal(values.size, 3);
});

test('favorites toggle immutably and intersect search, genre and controls', () => {
  const first = lib.toggleFavorite(null, 'templeRun');
  const second = lib.toggleFavorite(first, 'rumble');
  assert.deepEqual(first.favorites, ['templeRun']);
  assert.deepEqual(lib.select(second, { favorites: true, touch: true, query: 'temple pepe', genre: 'adventure' }).map(game => game.id), ['templeRun']);
  assert.deepEqual(lib.toggleFavorite(second, 'rumble'), first);
  assert.deepEqual(lib.toggleFavorite(first, '../../evil'), first);
  assert.equal(lib.select(first, { query: 'no matching game' }).length, 0);
  assert.equal(lib.select(null, { query: 'guardians', descriptions: { soulWorld: 'Defeat their guardians' } })[0].id, 'soulWorld');
});

test('opening history deduplicates, orders, and rejects unknown destinations', () => {
  const first = lib.visit(null, 'soulWorld', 10);
  const second = lib.visit(lib.visit(first, 'satoshiSystem', 20), 'soulWorld', 30);
  assert.deepEqual(second.recent, [{ id: 'soulWorld', at: 30 }, { id: 'satoshiSystem', at: 20 }]);
  assert.deepEqual(first.recent, [{ id: 'soulWorld', at: 10 }]);
  assert.deepEqual(lib.visit(second, 'https://evil.example', 40), second);
  assert.deepEqual(lib.select(second, { sort: 'recent' }).slice(0, 2).map(game => game.id), ['soulWorld', 'satoshiSystem']);
});

test('malformed storage cannot create links or crash browsing', () => {
  for (const raw of ['bad-json', 'null', '{"recent":[null,{}],"favorites":{}}']) {
    assert.deepEqual(lib.read({ getItem: () => raw }), lib.sanitize(null));
  }
  const data = lib.sanitize({ favorites: ['hands', 'hands', '<script>'], recent: [{ id: 'hands', at: Infinity }, { id: 'rush', at: -1 }] });
  assert.deepEqual(data, { version: 1, favorites: ['hands'], recent: [] });
  assert.deepEqual(lib.read(undefined), lib.sanitize(null));
  assert.equal(lib.write({ setItem() { throw Error('quota'); } }, data), false);
});

test('library writes preserve all game saves and currency data byte for byte', () => {
  const saves = new Map([['satoshi-system-save-v1', '{"treasury":123}'], ['emerald-arcade-v1', '{"xp":456}'], ['pepe-soul-world-v1', 'untouched']]);
  const before = new Map(saves);
  const storage = { getItem: key => saves.get(key), setItem: (key, value) => saves.set(key, value) };
  assert.equal(lib.write(storage, lib.visit(lib.toggleFavorite(null, 'hands'), 'satoshiSystem', 100)), true);
  for (const [key, value] of before) assert.equal(saves.get(key), value);
  assert.equal(saves.size, before.size + 1);
  assert.equal(lib.read(storage).recent[0].id, 'satoshiSystem');
});

test('visit hook resolves direct nested game URLs under a hosting prefix', () => {
  const source = fs.readFileSync(path.join(root, 'arcade-visit.js'), 'utf8');
  for (const game of lib.games) {
    const values = new Map();
    vm.runInNewContext(source, {
      window: { ArcadeLibrary: lib }, URL, URLSearchParams,
      document: { currentScript: { src: 'https://arcade.example/sub/arcade-visit.js?v=library-2' } },
      location: { pathname: `/sub/${game.path}` },
      localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) },
    });
    assert.equal(JSON.parse(values.get(lib.key)).recent[0].id, game.id);
    assert.equal(values.size, 1);
  }
});

test('daily mode survives storage and only catalog-approved destinations can be restored', () => {
  const state = lib.visit(null, 'rush', 10, 'daily');
  const restored = lib.sanitize(JSON.parse(JSON.stringify(state)));
  assert.equal(lib.destination(restored.recent[0]), 'shard-rush.html?mode=daily');
  assert.deepEqual(lib.visit(restored, 'rush', 20).recent, [{id: 'rush', at: 20}]);
  assert.equal(lib.destination({id: 'rush', mode: 'https://evil.example'}), 'shard-rush.html');
  assert.equal(lib.destination({id: 'soulWorld', mode: 'daily'}), 'pepe-soul-world/index.html');
  assert.equal(lib.destination({id: 'https://evil.example'}), null);
  assert.deepEqual(lib.sanitize({recent: [{id: 'soulWorld', at: 10, mode: 'practice', path: '//evil.example'}]}).recent, [{id: 'soulWorld', at: 10}]);
});

test('new modes survive another game visit and cannot redirect other cabinets', () => {
  const keys = lib.visit(null, 'rush', 10, 'keys');
  const both = lib.visit(keys, 'galaxy', 20, 'rift');
  const state = lib.visit(both, 'hands', 30, 'rift');
  assert.deepEqual(lib.continuations(state).map(lib.destination), [
    'emerald-hands.html', 'emerald-galactic-heroes.html?mode=rift', 'shard-rush.html?mode=keys',
  ]);
  for (const mode of ['keys', 'daily', 'rift&other=1', ['rift'], true, null]) {
    assert.equal(lib.destination({id: 'galaxy', mode}), 'emerald-galactic-heroes.html');
  }
  assert.equal(lib.destination({id: 'rush', mode:'rift'}), 'shard-rush.html');
});

test('continue shelf orders real visits first, adds known saved games and never fabricates timestamps', () => {
  const history = lib.visit(lib.visit(null, 'soulWorld', 10), 'rush', 20, 'daily');
  const entries = lib.continuations(history, ['soulWorld', 'templeRun', 'templeRun', 'bogus', 'feudalism', 'hands']);
  assert.deepEqual(entries, [{id:'rush',at:20,mode:'daily'}, {id:'soulWorld',at:10}, {id:'templeRun'}, {id:'feudalism'}]);
  assert.equal(lib.continuations(null).length, 0);
  assert.deepEqual(lib.continuations(null, ['feudalism']), [{id: 'feudalism'}]);
  assert.deepEqual(history.recent, [{id:'rush',at:20,mode:'daily'}, {id:'soulWorld',at:10}]);
});

test('real visit hook follows Daily Vault mode changes without saving other query parameters or game data', () => {
  const listeners = new Map(), values = new Map([['shard-rush-daily-v1', 'keep-daily'], ['pepe-soul-world-v1', 'keep-soul']]);
  const location = {pathname: '/arcade/shard-rush.html', search: '?mode=daily&qa=1'};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'arcade-visit.js'), 'utf8'), {
    window: {ArcadeLibrary: lib, addEventListener: (type, handler) => listeners.set(type, handler)}, URL, URLSearchParams,
    document: {currentScript: {src:'https://arcade.example/arcade/arcade-visit.js?v=library-2'}}, location,
    localStorage: {getItem: key => values.get(key) ?? null, setItem: (key,value) => values.set(key,value)},
  });
  assert.equal(lib.destination(lib.read({getItem: key => values.get(key)}).recent[0]), 'shard-rush.html?mode=daily');
  location.search = '';
  listeners.get('arcade:modechange')();
  assert.deepEqual(lib.read({getItem: key => values.get(key)}).recent.map(({id,mode}) => [id,mode]), [['rush',undefined]]);
  assert.equal(values.size, 3);
  assert.equal(values.get('shard-rush-daily-v1'), 'keep-daily');
  assert.equal(values.get('pepe-soul-world-v1'), 'keep-soul');
});
