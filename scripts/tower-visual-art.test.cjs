const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Run each shipped game, its actual start button and scheduled frames. The two
// clocks model shared pause: wall time advances while delivered RAF time does not.
function game(file, savedValues, legacyFixtures=true) {
  let wallTime = 0;
  let nextFrame = 0;
  const frames = new Map();
  const nodes = new Map();
  const drawingCalls = [];
  const sessions = [];
  const records = [];
  const timers = [];
  const saves = savedValues || new Map();
  function node() {
    const listeners = new Map();
    return {
      textContent: '', hidden: false, style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener(type, listener) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(listener);
      },
      emit(type, details = {}) { for (const listener of listeners.get(type) || []) listener({ target: this, preventDefault() {}, ...details }); },
      setAttribute() {},
      querySelector: selector => document.querySelector(selector),
      querySelectorAll: () => [node(), node()],
      focus() { document.activeElement = this; }, scrollIntoView() {},
    };
  }
  const drawing = new Proxy({
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: text => ({ width: text.length * 8 }),
  }, {
    get: (object, key) => object[key] ?? ((...args) => drawingCalls.push({ method: key, args })),
    set: (object, key, value) => { object[key] = value; return true; },
  });
  const canvas = Object.assign(node(), { width: 1280, height: 720, getContext: () => drawing });
  nodes.set('#gameCanvas', canvas);
  nodes.set('#galaxyCanvas', canvas);
  nodes.set('#paradoxCanvas', canvas);
  const document = Object.assign(node(), {
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector, node());
      return nodes.get(selector);
    },
    querySelectorAll(selector) {
      if (file !== 'pepe-tower-defense.js') return [];
      const entries = selector === '[data-pad]' ? Array.from({length:9},(_,i)=>['pad',String(i)]) : selector === '[data-upgrade-path]' ? [['upgradePath','power'],['upgradePath','special'],['upgradePath','utility']] : selector === '[data-command-tab]' ? ['build','manage','intel'].map(view=>['commandTab',view]) : selector === '.tower-button' ? ['pepe','shard','relic','mage','archer','alchemist','hero','ballista','druid'].map(type=>['tower',type]) : [];
      return entries.map(([key,value])=>{const id=`${key}:${value}`;if(!nodes.has(id)){const item=node();item.dataset[key]=value;nodes.set(id,item);}return nodes.get(id);});
    },
  });
  const window = Object.assign(node(), {
    setTimeout(callback) { timers.push(callback); },
    EmeraldArcade: { beginSession: (...args) => sessions.push(args), recordAndNotify: (...args) => records.push(args) },
  });
  const deterministicMath = Object.assign(Object.create(Math), { random: () => 0.5 });
  const context = vm.createContext({
    addEventListener: window.addEventListener.bind(window), setTimeout: window.setTimeout,
    URLSearchParams, location: {search: ""},
    document, window, performance: { now: () => wallTime },
    requestAnimationFrame(callback) { frames.set(++nextFrame, callback); return nextFrame; },
    cancelAnimationFrame(id) { frames.delete(id); },
    Image: class { complete = false; naturalWidth = 0; addEventListener() {} },
    Math: deterministicMath,
    crypto: { randomUUID: () => 'test-unit' },
    localStorage: { getItem: key => saves.get(key) ?? null, setItem: (key, value) => saves.set(key, String(value)), removeItem: key => saves.delete(key) },
    fetch() { throw new Error('offline test'); },
    AbortSignal: { timeout: () => ({}) },
  });
  const read = expression => vm.runInContext(expression, context);
  // A lexical Math binding keeps the same formulas and deterministic RNG
  // without resolving the VM's intercepted global on every combat operation.
  const runTowerScript = script => vm.compileFunction(script, ["Math"], { parsingContext: context })(deterministicMath);
  let source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  if (file === 'pepe-tower-defense.js') source = source.replace(/\}\)\(\);\s*$/, 'window.__towerRead = expression => eval(expression); })();');
  if (file === 'pepe-wars.js') source = source.replace(/\}\)\(\);\s*$/, 'window.__warsRead = expression => eval(expression); })();');
  if (file === 'pepes-paradox.js') source = source.replace(/\}\)\(\);\s*$/, 'window.__paradoxRead = expression => eval(expression); })();');
  if (file === "pepe-tower-defense.js") {
    runTowerScript(fs.readFileSync(path.join(__dirname, "..", "pepe-tower-maps.js"), "utf8"));
    runTowerScript(fs.readFileSync(path.join(__dirname, "..", "pepe-tower-bosses.js"), "utf8"));
    read(fs.readFileSync(path.join(__dirname, "..", "pepe-tower-checkpoint.js"), "utf8"));
    runTowerScript(source);
  } else read(source);
  // Established combat fixtures intentionally retain the original saved-run geometry.
  // Multi-map tests below explicitly choose each production map before starting.
  if(file === 'pepe-tower-defense.js' && legacyFixtures)read('window.__towerRead("applyMap(mapCatalog.legacy);refreshMapMenu();updateHud();draw()")');
  return {
    read, nodes, sessions, records, timers, drawingCalls, saves,
    start: () => nodes.get('#startButton').emit('click'),
    setWallTime: value => { wallTime = value; },
    pending: () => frames.size,
    frame(timestamp) {
      assert.equal(frames.size, 1, `${file}: exactly one animation chain must be pending`);
      const [id, callback] = frames.entries().next().value;
      frames.delete(id);
      drawingCalls.length = 0;
      callback(timestamp);
    },
  };
}

function towerGame() {
  const g=game('pepe-tower-defense.js');g.start();
  g.act=expression=>g.read(`window.__towerRead(${JSON.stringify(expression)})`);
  return g;
}

test('Live target preview matches actual armor, acid and Ballista direct hits without changing combat',()=>{
  for(const type of ['pepe','shard','relic','mage','archer','alchemist','hero','ballista']) {
    const g=towerGame();
    g.act(`state.shards=1000;selectTower('${type}');buildOrUpgrade(pads[0]);startWave();enemies.length=0;enemies.push({...enemyTypes.shieldbearer,kind:'shieldbearer',hp:1000,maxHp:1000,x:towers[0].x+10,y:towers[0].y,pathIndex:1,slowTimer:0,acidTimer:2,armorBreak:.15,spin:0});`);
    const before=g.act('JSON.stringify([state,towers,enemies])'),saves=JSON.stringify([...g.saves]);
    const readout=g.act('targetReadout(towers[0])');
    assert.match(readout,/Goblin shieldbearer: 1000 HP/);
    assert.equal(g.act('JSON.stringify([state,towers,enemies])'),before);
    assert.equal(JSON.stringify([...g.saves]),saves);
    g.act('updateTowers(0)');
    const actual=g.act('1000-enemies[0].hp');
    assert.match(readout,new RegExp('direct hit now '+actual.toFixed(1).replace('.','\\.')));
    g.act('enemies[0].hp=1;updateTowerPanel()');
    assert.match(g.nodes.get('#towerTargetReadout').textContent,/direct hit now 1\.0/);
    g.act('enemies[0].hp=0;updateTowerPanel()');
    assert.equal(g.nodes.get('#towerTargetReadout').textContent,'No living foe in range.');
  }
});

test('Live target preview follows all four modes, pause and active road-trap charges',()=>{
  const g=towerGame();
  g.act(`buildOrUpgrade(pads[0]);startWave();enemies.length=0;enemies.push(...[
    {kind:'grunt',hp:100,maxHp:100,pathIndex:2,x:240,y:260},
    {kind:'brute',hp:300,maxHp:300,pathIndex:1,x:235,y:260},
    {kind:'goblin',hp:80,maxHp:80,pathIndex:1,x:250,y:260}
  ]);`);
  for(const [mode,name] of [['first','Crawler'],['strong','Goblin brute'],['last','Goblin raider'],['close','Goblin brute']]){
    g.act(`towers[0].targetMode='${mode}';updateTowerPanel()`);
    assert.ok(g.nodes.get('#towerTargetReadout').textContent.startsWith(name+':'),mode);
  }
  g.read('window.EmeraldArcade.isPaused=()=>true');g.act('updateTowerPanel()');
  assert.match(g.nodes.get('#towerTargetReadout').textContent,/paused$/);
  g.read('window.EmeraldArcade.isPaused=()=>false');
  g.act(`state.waveActive=false;state.shards=1000;selectTower('druid');buildOrUpgrade(pads[1]);startWave();thornPatches.push({owner:towers[1],life:3,charges:7},{owner:towers[1],life:0,charges:4},{owner:towers[0],life:3,charges:5});updateTowerPanel()`);
  assert.equal(g.nodes.get('#towerTargetReadout').textContent,'Road traps: 1 active · 7 charges left');
  g.act('state.waveActive=false;updateTowerPanel()');
  assert.equal(g.nodes.get('#towerTargetReadout').textContent,'Target preview appears during waves.');
});

test('Crossfire counts the union and overlap of direct attackers by lane, including coincident edges', () => {
  const {fireCoverage} = require('../pepe-tower-maps.js');
  const map = {routes:[
    [{x:0,y:0},{x:0,y:0},{x:50,y:0},{x:100,y:0}],
    [{x:0,y:25},{x:100,y:25}],
  ]};
  const defenders = [
    {x:30,y:0,range:25}, {x:65,y:0,range:25}, {x:65,y:0,range:25},
    {x:0,y:0,range:250,type:'druid'},
  ];
  const [first, second] = fireCoverage(map, defenders);
  assert.equal(first.total, 100);
  assert.equal(first.covered, 85);
  assert.equal(first.overlap, 50);
  assert.equal(second.covered, 0);
  assert.equal(second.overlap, 0);
  assert.ok(first.spans.every(({a,b}) => b.x > a.x));
  assert.equal(fireCoverage(map, [])[0].covered, 0);
});

test('Coverage previews a planned tower without spending and closes for combat', () => {
  const g = towerGame();
  const readout = g.nodes.get('#coverageSummary');
  g.nodes.get('#coverageButton').emit('click');
  assert.equal(readout.textContent, '0% in range · 0% overlap');
  g.nodes.get('#planPlacementButton').emit('click');
  g.act('buildOrUpgrade(pads[0])');
  const projected = readout.textContent;
  assert.match(projected, /^Preview · [1-9]/);
  assert.equal(g.act('state.shards'), 180);
  g.act('confirmPlacement()');
  assert.equal(readout.textContent, projected.replace('Preview · ', ''));
  assert.equal(g.act('state.shards'), 105);
  g.act('startWave()');
  assert.equal(g.nodes.get('#coverageDetail').hidden, true);
  assert.equal(g.nodes.get('#coverageButton').hidden, true);
});

test('Placement planning: circle coverage clips segments exactly without counting tangencies or zero-length points',()=>{
  const {coverage}=require('../pepe-tower-maps.js');
  const map={routes:[[{x:-100,y:0},{x:100,y:0}],[{x:-100,y:50},{x:100,y:50}]]};
  assert.equal(coverage(map,{x:0,y:0},50)[0].covered,100);
  assert.equal(coverage(map,{x:0,y:0},50)[0].percent,50);
  assert.equal(coverage(map,{x:0,y:0},50)[1].covered,0);
  assert.equal(coverage(map,{x:0,y:0},500)[0].percent,100);
  assert.equal(coverage(map,{x:200,y:0},50)[0].covered,0);
  assert.equal(coverage({routes:[[{x:0,y:0},{x:0,y:0},{x:100,y:0}]]},{x:0,y:0},25)[0].covered,25);
  for(const range of [0,-1,NaN,Infinity])assert.equal(coverage(map,{x:0,y:0},range)[0].covered,0);
  const grove=require('../pepe-tower-maps.js').get('twinroot-grove'),before=JSON.stringify(grove);
  for(const point of grove.pads){const a=coverage(grove,point,150),b=coverage(grove,point,300);for(let i=0;i<2;i++){assert.ok(a[i].percent>=0&&a[i].percent<=100);assert.ok(b[i].covered>=a[i].covered);}}
  assert.equal(JSON.stringify(grove),before);
});

test('Placement planning: every map previews freely and confirms one real purchase without changing default quick-build',()=>{
  for(const map of require('../pepe-tower-maps.js').maps){
    const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();
    const saved=g.act('JSON.stringify(readBuildCheckpoint())');
    g.nodes.get('#planPlacementButton').emit('click');g.act('buildOrUpgrade(pads[0])');
    assert.equal(g.act('state.shards'),180);assert.equal(g.act('towers.length'),0);assert.equal(g.act('JSON.stringify(readBuildCheckpoint())'),saved);
    assert.equal(g.nodes.get('#placementPanel').hidden,false);assert.match(g.nodes.get('#placementCoverage').textContent,map.routes.length>1?/Upper:.*Lower:/:/Road:/);
    g.nodes.get('#confirmPlacementButton').emit('click');g.nodes.get('#confirmPlacementButton').emit('click');
    assert.equal(g.act('state.shards'),105);assert.equal(g.act('towers.length'),1);assert.equal(g.nodes.get('#placementPanel').hidden,true);
    g.nodes.get('#planPlacementButton').emit('click');g.act('buildOrUpgrade(pads[1])');assert.equal(g.act('towers.length'),2);assert.equal(g.act('state.shards'),30);
  }
});

test('Placement planning: unaffordable and hero-limit previews cannot spend even when confirmation is called directly',()=>{
  const g=towerGame();g.nodes.get('#planPlacementButton').emit('click');g.act('selectTower("hero");buildOrUpgrade(pads[0])');
  assert.equal(g.nodes.get('pad:0').disabled,false);assert.equal(g.nodes.get('#confirmPlacementButton').disabled,true);assert.match(g.nodes.get('#placementHint').textContent,/220 more shards/);
  assert.equal(g.act('confirmPlacement()'),false);assert.equal(g.act('state.shards'),180);
  g.act('state.shards=1000;updateHud();confirmPlacement();buildOrUpgrade(pads[1]);confirmPlacement();buildOrUpgrade(pads[2])');
  assert.match(g.nodes.get('#placementHint').textContent,/Two Sunwardens/);assert.equal(g.act('confirmPlacement()'),false);assert.equal(g.act('towers.length'),2);assert.equal(g.act('state.shards'),200);
});

test('Placement planning: cancel, pause, moving, new waves and map changes do not leave stale confirmations',()=>{
  const g=towerGame();g.nodes.get('#planPlacementButton').emit('click');g.act('buildOrUpgrade(pads[0])');
  g.read('window.EmeraldArcade.isPaused=()=>true');g.nodes.get('#confirmPlacementButton').emit('click');assert.equal(g.act('towers.length'),0);
  g.read('window.EmeraldArcade.isPaused=()=>false');g.nodes.get('#cancelPlacementButton').emit('click');assert.equal(g.act('plannedPad'),null);assert.equal(g.act('state.shards'),180);
  g.act('buildOrUpgrade(pads[0]);confirmPlacement();beginMove();buildOrUpgrade(pads[1])');assert.equal(g.act('towers[0].pad===pads[1]'),true);assert.equal(g.act('state.shards'),105);
  g.act('buildOrUpgrade(pads[2]);startWave()');assert.equal(g.act('plannedPad'),null);assert.equal(g.act('confirmPlacement()'),false);
  g.act('buildOrUpgrade(pads[2]);openMapMenu();chooseBattleground("floodgate-delta")');assert.equal(g.act('plannedPad'),null);assert.equal(g.act('planningPlacement'),false);
});

test('Placement planning: switching defenders updates the ghost and coverage, while upgrades update owned tower coverage',()=>{
  const g=towerGame();g.nodes.get('#planPlacementButton').emit('click');g.act('buildOrUpgrade(pads[0]);selectTower("ballista")');
  assert.equal(g.act('plannedPad===pads[0]'),true);assert.match(g.nodes.get('#placementTitle').textContent,/Ballista/);
  assert.equal(g.nodes.get('#placementCoverage').textContent,g.act('coverageText(pads[0],300)'));
  g.act('state.shards=1000;confirmPlacement()');const before=g.nodes.get('#towerCoverage').textContent;
  g.act('upgradeSelected("utility");upgradeSelected("utility");upgradeSelected("utility")');
  assert.notEqual(g.nodes.get('#towerCoverage').textContent,before);
  g.act('selectTower("druid");buildOrUpgrade(pads[2])');assert.match(g.nodes.get('#placementHint').textContent,/nearest road/);
  const n=g.drawingCalls.length;g.act('drawPlacementPreview()');assert.ok(g.drawingCalls.slice(n).some(c=>c.method==='arc'&&c.args[2]===140));
});

test('Map integration: six authored boards have bounded pads, connected relic endpoints and valid spawn routes',()=>{
  const catalog=require('../pepe-tower-maps.js');
  assert.equal(catalog.maps.length,6);assert.equal(new Set(catalog.maps.map(m=>m.id)).size,6);
  for(const map of catalog.maps){
    assert.equal(map.pads.length,map.id==='tideglass-harbor'?8:9);
    assert.ok(fs.existsSync(path.join(__dirname,'..',map.art)));
    for(const p of [...map.pads,...map.routes.flat()])assert.ok(p.x>=0&&p.x<=1280&&p.y>=0&&p.y<=720);
    for(const route of map.routes){assert.equal(route.at(-1),map.relic);for(let i=1;i<route.length;i++)assert.ok(Math.hypot(route[i].x-route[i-1].x,route[i].y-route[i-1].y)>0);}
  }
  assert.equal(catalog.get('unknown'),undefined);assert.equal(catalog.get('courtyard',1),catalog.legacy);
});

test('Map integration: every board starts, builds, upgrades, moves, sells, clears and resumes its own checkpoint',()=>{
  for(const map of require('../pepe-tower-maps.js').maps){
    const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();
    assert.equal(g.act('state.shards'),180);assert.equal(g.act('state.vault'),100);
    g.act('buildOrUpgrade(pads[0]);upgradeSelected("utility");beginMove();buildOrUpgrade(pads[1])');
    assert.equal(g.act('towers[0].pad===pads[1]'),true);assert.equal(g.act('towers[0].tiers.utility'),1);
    g.act('startWave();enemies.length=0;state.spawnLeft=0;updateWave(0)');
    assert.equal(g.act('state.wave'),2);assert.equal(g.act('readBuildCheckpoint().mapId'),map.id);
    const h=checkpointGame(g.saves);h.act(`chooseBattleground('${map.id}')`);h.nodes.get('#resumeDefenseButton').emit('click');
    assert.equal(h.act('state.wave'),2);assert.equal(h.act('towers.length'),1);assert.equal(h.act('towers[0].pad===pads[1]'),true);
    h.act('buildOrUpgrade(pads[1]);sellSelected()');assert.equal(h.act('towers.length'),0);
    assert.equal(h.nodes.get('pad:8').hidden,map.id==='tideglass-harbor');assert.equal(h.records.length,0);
  }
});

test('Map integration: returning to Maps preserves the build break and isolates currency, records and tower mastery',()=>{
  const g=checkpointGame();g.act('chooseBattleground("floodgate-delta")');g.start();g.act('buildOrUpgrade(pads[0]);startWave();state.shards=999;openMapMenu()');
  assert.equal(g.act('state.playing'),false);assert.equal(g.act('enemies.length+towers.length+thornPatches.length'),0);
  assert.equal(g.act('readBuildCheckpoint().shards'),105);
  g.act('chooseBattleground("sunscar-quarry")');assert.equal(g.act('readBuildCheckpoint()'),null);g.start();assert.equal(g.act('state.shards'),180);
  g.act('state.score=100;state.wave=6;endGame("test");openMapMenu();chooseBattleground("floodgate-delta")');
  assert.equal(g.act('readMapRecord().score'),0);g.nodes.get('#resumeDefenseButton').emit('click');
  assert.equal(g.act('towers.length'),1);assert.equal(g.act('state.shards'),105);assert.equal(g.records.length,1);
});

test('Map integration: legacy builds retain geometry and modern tombstones prevent old-save resurrection',()=>{
  const g=towerGame();g.act('buildOrUpgrade(pads[0]);saveBuildCheckpoint()');
  const raw=g.saves.get('pepe-tower-defense-build-checkpoint-v1');
  const h=checkpointGame(g.saves);h.act('chooseBattleground("courtyard")');h.nodes.get('#resumeDefenseButton').emit('click');
  assert.equal(h.act('activeMap===mapCatalog.legacy'),true);assert.equal(h.act('towers[0].x'),230);
  h.act('openMapMenu()');h.start();assert.equal(h.act('state.playing'),false);h.start();assert.equal(h.act('activeMap.version'),2);h.act('endGame("finish");openMapMenu()');
  assert.equal(h.act('readBuildCheckpoint()'),null);assert.equal(h.saves.get('pepe-tower-defense-build-checkpoint-v1'),raw);
});

test('Map restart confirms only the reviewed checkpoint and leaves other maps untouched',()=>{
  const g=checkpointGame(undefined,false);
  g.start();g.act('buildOrUpgrade(pads[0]);openMapMenu()');
  const key = g.act('mapCatalog.key(activeMap)');
  const prior = g.saves.get(key);
  g.read('window.emit("keydown",{key:"w"});window.emit("keydown",{key:"Enter"})');
  g.act('startWave();placeFromPoint(path[0])');
  assert.equal(g.act('state.playing'),false);
  g.start();
  assert.equal(g.nodes.get('#startButton').textContent,'Confirm restart');
  g.read('window.keyConsumed = false; window.emit("keydown", { key: "Enter", repeat: true, target: document.querySelector("#startButton"), preventDefault(){window.keyConsumed=true;} })');
  assert.equal(g.read('window.keyConsumed'),true);
  g.nodes.get('#startButton').emit('click',{detail:2});
  assert.equal(g.saves.get(key),prior);
  g.read('window.emit("keydown",{key:"Escape"})');
  assert.equal(g.nodes.get('#startButton').textContent,'Start New Defense');
  g.start();
  const newer = JSON.stringify({...JSON.parse(prior),wave:3});
  g.saves.set(key,newer);
  g.start();assert.equal(g.saves.get(key),newer);
  assert.match(g.nodes.get('#overlayText').textContent,/wave 3/);
  g.act('chooseBattleground("sunscar-quarry");chooseBattleground("courtyard")');
  g.start();assert.equal(g.act('state.playing'),false);
  g.nodes.get('#resumeDefenseButton').emit('click');
  assert.equal(g.act('towers.length'),1);assert.equal(g.act('state.wave'),3);
  g.act('openMapMenu()');g.start();g.start();
  assert.equal(g.act('towers.length'),0);assert.equal(g.act('state.wave'),1);
  assert.equal(JSON.parse(g.saves.get(key)).towers.length,0);
});

test('A stale tab cannot roll back a newer checkpoint, clear it on defeat, or resurrect a finished build',()=>{
  const stale=checkpointGame(undefined,false);
  stale.start();stale.act('buildOrUpgrade(pads[0])');
  const live=checkpointGame(stale.saves,false);
  live.nodes.get('#resumeDefenseButton').emit('click');
  live.act('buildOrUpgrade(pads[1])');
  const key=live.act('mapCatalog.key(activeMap)');
  const latest=live.saves.get(key);
  assert.equal(JSON.parse(latest).towers.length,2);
  stale.read('window.emit("pagehide")');
  assert.equal(stale.saves.get(key),latest);
  assert.match(stale.nodes.get('#checkpointHint').textContent,/another tab/);
  stale.act('startWave(); endGame("Lost")');
  assert.equal(stale.saves.get(key),latest);
  assert.equal(stale.nodes.get('#resumeDefenseButton').hidden,false);
  stale.nodes.get('#resumeDefenseButton').emit('click');
  assert.equal(stale.act('towers.length'),2);
  live.act('endGame("Finished")');
  stale.act('openMapMenu()');
  assert.equal(stale.saves.get(key),'null');
  assert.equal(stale.nodes.get('#resumeDefenseButton').hidden,true);
});

test('The result shows the new record, freezes the final frame and clears its units on gallery selection',()=>{
  const g=checkpointGame(undefined,false);
  g.start();
  g.act('buildOrUpgrade(pads[0]);state.wave=4;state.score=800;startWave();endGame("Finished")');
  g.frame(0);
  assert.equal(g.pending(),0);
  assert.match(g.nodes.get('#mapRecord').textContent,/Best wave: 3 \/ 50 · 800/);
  assert.equal(g.act('towers.length+enemies.length'),2);
  g.act('chooseBattleground("twinroot-grove")');
  assert.equal(g.act('towers.length+enemies.length+screenShake+relicHitFlash'),0);
  assert.equal(g.act('inspectedTower'),null);
  assert.equal(g.act('activeMap.id'),'twinroot-grove');
});

test('Dropping a defender on the entry portal neither spends nor starts a wave, but tapping it still launches',()=>{
  const g=towerGame();
  const canvas=g.nodes.get('#gameCanvas');
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:1280,height:720});
  const hit={clientX:g.act('path[0].x'),clientY:g.act('path[0].y')};
  canvas.emit('drop',{...hit,dataTransfer:{getData:()=> 'archer'}});
  assert.equal(g.act('state.shards'),180);
  assert.equal(g.act('state.waveActive'),false);
  canvas.emit('click',hit);
  assert.equal(g.act('state.waveActive'),true);
  canvas.emit('drop',{...hit,dataTransfer:{getData:()=> 'archer'}});
  assert.equal(g.act('fireOrder'),null);
});

test('Build undo restores exact checkpoints after a sale, move, upgrade and placement, once each',()=>{
  const g=checkpointGame(undefined,false);
  g.start();
  const undo=g.nodes.get('#undoBuildButton');
  const snapshot=()=>g.act('JSON.stringify(readBuildCheckpoint())');
  assert.equal(undo.disabled,true);
  const empty=snapshot();
  g.act('buildOrUpgrade(pads[0])');
  const placed=snapshot();
  assert.match(undo.title,/placement/);
  assert.equal(undo.disabled,false);
  g.act('upgradeSelected("special")');
  const upgraded=snapshot();
  g.act('beginMove();buildOrUpgrade(pads[1])');
  const moved=snapshot();
  g.act('sellSelected()');
  assert.equal(g.act('state.shards'),135);
  undo.emit('click');
  assert.equal(snapshot(),moved);
  assert.equal(g.read('document.activeElement')===g.nodes.get('pad:1'),true);
  g.read('window.emit("keydown",{key:"u"})');
  assert.equal(snapshot(),upgraded);
  g.read('window.emit("keydown",{key:"U"})');
  assert.equal(snapshot(),placed);
  assert.equal(g.act('towers[0].path'),null);
  undo.emit('click');
  assert.equal(snapshot(),empty);
  assert.equal(g.act('undoLastBuild()'),false);
  assert.equal(g.act('state.shards'),180);
  assert.equal(undo.disabled,true);
  assert.deepEqual(JSON.parse(g.saves.get('pepe-tower-defense-mastery-v1')).pepe,{placements:0,upgrades:0});
  assert.equal(g.sessions.length,1);
  assert.equal(g.records.length,0);
});

test('Build undo restores derived stats, targeting, crosspaths, investment and combat data for all defenders',()=>{
  const g=towerGame();
  for(const type of g.act('Object.keys(towerTypes)')){
    g.act(`state.shards=5000;selectTower("${type}");buildOrUpgrade(pads[0]);towers[0].combatDamage=21.5;
      towers[0].combatKills=3;for(let i=0;i<4;i++)upgradeSelected("special");upgradeSelected("power")`);
    const stats='JSON.stringify([towers[0].tiers,towers[0].invested,towers[0].damage,towers[0].rate,towers[0].range,towers[0].armorBreak,towers[0].pierceTargets,towers[0].patchCharges,towers[0].splash,towers[0].slow,towers[0].path,towers[0].level,towers[0].evolved,state.shards])';
    const before=g.act(stats);
    g.act('upgradeSelected("special");towers[0].targetMode="last";sellSelected();undoLastBuild();undoLastBuild()');
    assert.equal(g.act(stats),before,type);
    assert.equal(g.act('towers[0].targetMode'),"last");
    assert.equal(g.act('readBuildCheckpoint().towers[0].combatKills'),3);
    g.act('while(undoLastBuild()){}');
    assert.equal(g.act('towers.length'),0);
  }
});

test('Build undo preserves elapsed cooldowns, ages removed traps, and leaves other slots and targeting alone',()=>{
  const g=towerGame();
  g.act(`state.shards=4000;selectTower("hero");buildOrUpgrade(pads[0]);buildOrUpgrade(pads[1]);
    selectTower("druid");buildOrUpgrade(pads[2]);startWave();plantThorns(towers[2]);
    enemies.length=0;state.spawnLeft=0;updateWave(0);state.heroNovaCooldowns=[12,7];
    towers[0].cooldown=.4;buildOrUpgrade(pads[0]);sellSelected();update(.25);towers[0].targetMode="strong";undoLastBuild()`);
  assert.equal(g.act('towers[0].heroSlot'),0);
  assert.equal(g.act('towers[1].targetMode'),'strong');
  assert.ok(Math.abs(g.act('towers[0].cooldown')-.15)<1e-8);
  assert.equal(g.act('JSON.stringify(state.heroNovaCooldowns)'),'[11.75,6.75]');
  const life=g.act('thornPatches[0].life');
  g.act('buildOrUpgrade(pads[2]);beginMove();buildOrUpgrade(pads[3]);update(.5);undoLastBuild()');
  assert.equal(g.act('thornPatches[0].life'),life-.5);
  assert.equal(g.act('thornPatches[0].owner===towers[2]'),true);
  g.act('sellSelected();update(10);undoLastBuild()');
  assert.equal(g.act('thornPatches.length'),0);
});

test('Build undo excludes previews, paused controls, failed purchases, repeated keys, combat edits and reloads',()=>{
  const g=towerGame();
  g.act('buildOrUpgrade(pads[0]);beginMove()');
  assert.equal(g.act('undoLastBuild()'),false);
  g.act('cancelBuildIntent();planningPlacement=true;buildOrUpgrade(pads[1])');
  assert.equal(g.act('undoLastBuild()'),false);
  g.act('cancelBuildIntent();planningPlacement=false;selectTower("hero");buildOrUpgrade(pads[1])');
  g.read('window.emit("keydown",{key:"u",repeat:true});window.emit("keydown",{key:"u",ctrlKey:true});window.EmeraldArcade.isPaused=()=>true');
  g.nodes.get('#undoBuildButton').emit('click');
  assert.equal(g.act('buildHistory.length'),1);
  g.read('window.EmeraldArcade.isPaused=()=>false');
  g.act('startWave();buildOrUpgrade(pads[0]);upgradeSelected("power");sellSelected()');
  assert.equal(g.nodes.get('#undoBuildButton').hidden,true);
  assert.equal(g.act('undoLastBuild()'),false);
  g.act('enemies.length=0;state.spawnLeft=0;updateWave(0);updateHud()');
  assert.equal(g.act('undoLastBuild()'),false);
  assert.equal(g.nodes.get('#undoBuildButton').hidden,false);
  g.act('selectTower("pepe");buildOrUpgrade(pads[0]);for(let i=0;i<15;i++){beginMove();buildOrUpgrade(pads[(i+1)%2])}');
  assert.equal(g.act('buildHistory.length'),12);
  const h=checkpointGame(g.saves);
  h.nodes.get('#resumeDefenseButton').emit('click');
  assert.equal(h.act('towers.length'),1);
  assert.equal(h.act('undoLastBuild()'),false);
  g.act('openMapMenu()');
  assert.equal(g.act('buildHistory.length'),0);
});

test('Build undo handles blocked storage, rejects stale layouts and merges mastery from other maps',()=>{
  const blocked=towerGame();
  blocked.read('localStorage.getItem=localStorage.setItem=()=>{throw Error("offline")}');
  blocked.act('buildOrUpgrade(pads[0]);upgradeSelected("power");undoLastBuild();undoLastBuild()');
  assert.equal(blocked.act('state.shards'),180);
  assert.equal(blocked.act('mastery.pepe.placements+mastery.pepe.upgrades'),0);
  assert.match(blocked.nodes.get('#checkpointHint').textContent,/unavailable/);
  const g=checkpointGame(undefined,false);
  g.start();g.act('buildOrUpgrade(pads[0])');
  const other=checkpointGame(g.saves,false);
  other.act('chooseBattleground("tideglass-harbor")');other.start();
  other.act('buildOrUpgrade(pads[1]);upgradeSelected("power")');
  assert.equal(g.act('undoLastBuild()'),true);
  assert.deepEqual(JSON.parse(g.saves.get('pepe-tower-defense-mastery-v1')).pepe,{placements:1,upgrades:1});
  g.act('buildOrUpgrade(pads[0])');
  other.act('openMapMenu();chooseBattleground("courtyard");resumeDefense();buildOrUpgrade(pads[2])');
  const prior=JSON.stringify([...g.saves]);
  assert.equal(g.act('undoLastBuild()'),false);
  assert.equal(JSON.stringify([...g.saves]),prior);
  assert.match(g.nodes.get('#checkpointHint').textContent,/another tab/);
});

test('Map integration: modern saves reject wrong maps, versions and nonexistent Harbor pads',()=>{
  const catalog=require('../pepe-tower-maps.js'),store=require('../pepe-tower-checkpoint.js');
  const g=checkpointGame();g.act('chooseBattleground("tideglass-harbor")');g.start();g.act('buildOrUpgrade(pads[0])');
  const saved=JSON.parse(g.saves.get(catalog.key(catalog.get('tideglass-harbor'))));
  assert.ok(store.normalize(saved,['pepe'],[],catalog.get('tideglass-harbor')));
  assert.equal(store.normalize(saved,['pepe'],[],catalog.get('floodgate-delta')),null);
  for(const mutate of [s=>s.layoutVersion++,s=>s.mapId='unknown',s=>s.towers[0].pad=8]){const s=structuredClone(saved);mutate(s);assert.equal(store.normalize(s,['pepe'],[],catalog.get('tideglass-harbor')),null);}
});

test('Map integration: production boot remembers the selected map and resumes without visiting Classic first',()=>{
  const g=checkpointGame(undefined,false);assert.equal(g.act('activeMap.id'),'courtyard');
  g.act('chooseBattleground("emerald-celestial-hall")');g.start();g.act('buildOrUpgrade(pads[0]);state.wave=7;saveBuildCheckpoint()');
  const h=checkpointGame(g.saves,false);assert.equal(h.act('activeMap.id'),'emerald-celestial-hall');
  assert.match(h.nodes.get('#resumeDefenseButton').textContent,/Resume wave 7/);h.nodes.get('#resumeDefenseButton').emit('click');
  assert.equal(h.act('state.wave'),7);assert.equal(h.act('towers.length'),1);
});

test('Map integration: scouting uses each map health profile and Grove discloses the actual boss lane',()=>{
  for(const map of require('../pepe-tower-maps.js').maps){
    const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();
    g.act(`for(const wave of [1,35,50]){state.wave=wave;state.waveSpawnTotal=currentWavePlan().count;state.spawnLeft=state.waveSpawnTotal;enemies.length=0;for(let i=0;i<state.waveSpawnTotal;i++){spawnEnemy();state.spawnLeft--;}for(const row of scoutingRows(currentWavePlan()))if(enemies.filter(e=>e.kind===row.kind).some(e=>e.hp!==row.hp))throw Error('scouting mismatch');}`);
    if(map.id==='twinroot-grove'){
      assert.match(g.act('waveBrief(wavePlans[34])'),/guards use the lower lane/);
      assert.match(g.act('waveBrief(wavePlans[49])'),/guards use the upper lane/);
    }
  }
});

for(const map of require('../pepe-tower-maps.js').maps) test('Map campaign: earned-fund 50-wave defense on '+map.id,t=>{
  const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();
  const {runTowerBalance}=require('./tower-balance-sim.cjs');
  const result=JSON.parse(g.act(`(${runTowerBalance.toString()})({strong:"support",nova:true})`));
  t.diagnostic('Build-break purchases, earned funds, automatic Nova; not human balance approval: '+JSON.stringify({...result,waves:undefined}));
  assert.equal(result.wave,51);assert.ok(result.hp>0);assert.ok(result.minFunds>=0);
  assert.equal(result.bosses.length,3);assert.ok(result.bosses.every(b=>b.result==='defeated'));
});

test('Map integration: both Grove roads reach the relic once and majors keep guards on their own lane',()=>{
  const g=checkpointGame();g.act('chooseBattleground("twinroot-grove")');g.start();
  for(const wave of [20,35,50]){
    g.act(`state.wave=${wave};state.waveSpawnTotal=currentWavePlan().count;enemies.length=0;for(let i=0;i<state.waveSpawnTotal;i++){state.spawnLeft=state.waveSpawnTotal-i;spawnEnemy();}`);
    const routes=JSON.parse(g.act('JSON.stringify(enemies.filter(e=>e.boss||e.isEscort).map(e=>e.routeId))'));
    assert.ok(routes.every(id=>id===routes[0]));assert.equal(routes[0],wave===35?1:0);
  }
  g.act('enemies.length=0;state.wave=1;state.waveSpawnTotal=12;state.spawnLeft=12;spawnEnemy();state.spawnLeft--;spawnEnemy();updateEnemies(1000);updateEnemies(1000)');
  assert.equal(g.act('enemies.length'),0);assert.equal(g.act('state.vault'),98);
});

test('Map integration: First and Last compare remaining distance across lanes, and Thornkeeper covers the lower lane',()=>{
  const g=checkpointGame();g.act('chooseBattleground("twinroot-grove")');g.start();
  g.act(`buildOrUpgrade(pads[0]);towers[0].range=2000;const a=activeMap.routes[0],b=activeMap.routes[1];enemies.push(
    {x:a[3].x,y:a[3].y,pathIndex:4,routeId:0,hp:100,maxHp:100},
    {x:b.at(-2).x,y:b.at(-2).y,pathIndex:b.length-1,routeId:1,hp:100,maxHp:100});`);
  assert.equal(g.act('targetFor(towers[0])===enemies[1]'),true);g.act('towers[0].targetMode="last"');assert.equal(g.act('targetFor(towers[0])===enemies[0]'),true);
  g.act('state.shards=1000;selectTower("druid");buildOrUpgrade(pads[4]);state.waveActive=true;plantThorns(towers[1])');
  assert.equal(g.act('thornPatches.length'),1);assert.ok(g.act('thornPatches[0].y>400'));
});

test('Map integration: baked boards do not double-draw their relic, and route preview is optional',()=>{
  const g=checkpointGame();g.act('chooseBattleground("emerald-celestial-hall");courtyard.complete=true;courtyard.naturalWidth=1672;relicBaseSprite.complete=true;relicBaseSprite.naturalWidth=512');
  const before=g.drawingCalls.length;g.act('drawVault();drawPath()');
  assert.equal(g.drawingCalls.slice(before).some(c=>c.method==='drawImage'),false);
  assert.ok(g.drawingCalls.slice(before).some(c=>c.method==='fillText'&&c.args[0]==='100 / 100 HP'));
  g.nodes.get('#routePreviewToggle').checked=true;const n=g.drawingCalls.length;g.act('drawPath()');assert.ok(g.drawingCalls.slice(n).some(c=>c.method==='lineTo'));
});

test('Map integration: every board preserves combat state across equivalent 1x and 2x steps',()=>{
  for(const map of require('../pepe-tower-maps.js').maps){
    const setup=()=>{const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();g.act('state.shards=10000;state.wave=35;selectTower("druid");buildOrUpgrade(pads[0]);selectTower("hero");buildOrUpgrade(pads[2]);selectTower("ballista");buildOrUpgrade(pads[4]);startWave()');return g;};
    const a=setup(),b=setup();b.nodes.get('#speedButton').emit('click');
    a.act('for(let i=0;i<800;i++)advanceDefense(.025)');b.act('for(let i=0;i<400;i++)advanceDefense(.025)');
    const snapshot='JSON.stringify({wave:state.wave,health:state.vault,score:state.score,shards:state.shards,left:state.spawnLeft,timer:state.spawnTimer,nova:state.heroNovaCooldowns,metrics:waveMetrics,enemies:enemies.map(e=>[e.kind,e.routeId,e.pathIndex,e.x,e.y,e.hp]),towers:towers.map(t=>[t.cooldown,t.combatDamage,t.combatKills]),traps:thornPatches.map(p=>[p.x,p.y,p.charges,p.life])})';
    assert.equal(a.act(snapshot),b.act(snapshot),map.id);
    b.read('window.EmeraldArcade.isPaused=()=>true');const paused=b.act(snapshot);b.act('advanceDefense(.025);openMapMenu()');assert.equal(b.act(snapshot),paused);
  }
});

test('Map integration: letterboxed canvas taps build on the visible pad on every board',()=>{
  for(const map of require('../pepe-tower-maps.js').maps){
    const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();
    g.nodes.get('#gameCanvas').getBoundingClientRect=()=>({left:10,top:20,width:500,height:200});
    const p=JSON.parse(g.act('JSON.stringify(pads[0])')),scale=200/720;
    g.nodes.get('#gameCanvas').emit('click',{clientX:10+(500-1280*scale)/2+p.x*scale,clientY:20+p.y*scale});
    assert.equal(g.act('towers.length'),1,map.id);assert.equal(g.act('towers[0].pad===pads[0]'),true);
  }
});

test('Every scouting roster matches every actual spawn across all fifty waves',()=>{
  const g=towerGame();
  g.act(`for (const plan of wavePlans) {
    state.wave=plan.wave;state.waveSpawnTotal=plan.count;state.spawnLeft=plan.count;enemies.length=0;
    for(let i=0;i<plan.count;i++){spawnEnemy();state.spawnLeft--;}
    const rows=scoutingRows(plan);
    if(rows.reduce((sum,row)=>sum+row.count,0)!==plan.count)throw new Error('roster count');
    for(const row of rows){
      const spawned=enemies.filter(e=>e.kind===row.kind);
      if(spawned.length!==row.count)throw new Error('kind count');
      for(const e of spawned)for(const field of ['hp','maxHp','armor','slowResistance','breachDamage','speed'])
        if(e[field]!==row[field])throw new Error('scout mismatch '+plan.wave+' '+row.kind+' '+field);
      const spec=enemyTypes[row.kind],scale=row.kind==='sovereign'?.75:row.kind==='tyrant'?.9:1;
      if(row.hp!==Math.round((spec.hp+Math.min(plan.wave,20)*spec.growth)*plan.hpScale*scale))throw new Error('health changed');
      if(row.speed!==spec.speed+Math.min(15,plan.wave)*spec.acceleration)throw new Error('speed changed');
    }
  }`);
});

test('Scouting shows starting stats despite damage and debuffs, updates at build breaks and hides after victory',()=>{
  const g=towerGame();g.act('state.wave=35;updateHud()');
  assert.equal(g.nodes.get('#scoutingTitle').textContent,'Wave 35 roster · 74 foes');
  const roster=g.nodes.get('#scoutingRoster').innerHTML;
  assert.match(roster,/Jade Tyrant ×1/);assert.match(roster,/25% armor/);assert.match(roster,/25% slow resistance · breach: 6 HP/);
  assert.equal(g.act('scoutingRows(currentWavePlan())[0].kind'),'tyrant');
  assert.match(roster,/40% armor/);assert.match(roster,/60% slow resistance/);
  g.act('startWave();enemies[0].hp=1;enemies[0].armor=0;updateHud()');assert.equal(g.nodes.get('#scoutingRoster').innerHTML,roster);
  g.act('state.wave=36;state.waveActive=false;updateHud()');assert.match(g.nodes.get('#scoutingTitle').textContent,/Wave 36 roster/);
  assert.doesNotMatch(g.nodes.get('#scoutingRoster').innerHTML,/Jade Tyrant/);
  g.act('state.wave=51;updateHud()');assert.equal(g.nodes.get('#waveScouting').hidden,true);
  g.act('endGame("Vault defended")');g.start();assert.equal(g.nodes.get('#waveScouting').hidden,false);assert.match(g.nodes.get('#scoutingTitle').textContent,/Wave 1 roster/);
});

test('Scouting is derived from the resumed wave, without adding saved combat or progression state',()=>{
  const g=towerGame();g.act('state.wave=50;saveBuildCheckpoint()');
  const h=checkpointGame(g.saves);h.nodes.get('#resumeDefenseButton').emit('click');
  assert.match(h.nodes.get('#scoutingTitle').textContent,/Wave 50 roster · 88 foes/);
  assert.match(h.nodes.get('#scoutingRoster').innerHTML,/Relic Sovereign ×1/);
  assert.match(h.nodes.get('#scoutingRoster').innerHTML,/30% armor/);
  assert.match(h.nodes.get('#scoutingRoster').innerHTML,/40% slow resistance · breach: 10 HP/);
});

test('All eight ordinary towers select coherent tier-3 and Long Watch visuals from their actual path state',()=>{
  for(const type of ['pepe','shard','relic','mage','archer','alchemist','ballista','druid']) {
    const g=towerGame();g.act(`state.shards=10000;selectTower("${type}");buildOrUpgrade(pads[0])`);
    assert.equal(g.act('towerVisualStage(towers[0])'),'base');
    g.act('upgradeSelected("power");upgradeSelected("power")');assert.equal(g.act('towerVisualStage(towers[0])'),'base');
    g.act('upgradeSelected("power")');assert.equal(g.act('towerVisualStage(towers[0])'),'tierThree');
    assert.match(g.act('towerVisualSprite(towers[0]).src'),new RegExp(type+'-tier3-v1\\.webp$'));
    assert.equal(g.nodes.get('#selectedPortrait').src,g.act('tierThreeSprites[towers[0].type].src'));
    g.act('upgradeSelected("power");upgradeSelected("power");upgradeSelected("utility");upgradeSelected("utility")');
    assert.equal(g.act('towerVisualStage(towers[0])'),'evolved');
    g.act(`selectTower("${type}");buildOrUpgrade(pads[1]);upgradeSelected("utility");upgradeSelected("utility");upgradeSelected("utility")`);
    assert.equal(g.act('towerVisualStage(towers[1])'),'longWatch');
    assert.match(g.act('towerVisualSprite(towers[1]).src'),new RegExp(type+'-long-watch-v1\\.webp$'));
    g.act('upgradeSelected("power");upgradeSelected("power");upgradeSelected("utility");upgradeSelected("utility")');
    assert.equal(g.act('towerVisualStage(towers[1])'),'longWatch');
    assert.equal(g.act('tierCode(towers[1])'),'2 / 0 / 5');
  }
});

test('Tower rendering and inspector use the same upgrade image and missing art falls back safely',()=>{
  const g=towerGame();g.act('buildOrUpgrade(pads[0]);state.shards=10000;upgradeSelected("utility");upgradeSelected("utility");upgradeSelected("utility");longWatchSprites.pepe.complete=true;longWatchSprites.pepe.naturalWidth=512;drawTowers()');
  const art=g.drawingCalls.filter(call=>call.method==='drawImage').at(-1).args[0];
  assert.match(art.src,/pepe-long-watch-v1\.webp$/);
  assert.equal(art.src,g.nodes.get('#selectedPortrait').src);
  g.act('longWatchSprites.pepe.naturalWidth=0;towerSprites.pepe.complete=true;towerSprites.pepe.naturalWidth=512');
  assert.equal(g.act('loadedTowerSprite(towers[0])===towerSprites.pepe'),true);
});

test('Relic base starts at 100 HP at the visible path endpoint and loses health exactly once per breach',()=>{
  const g=towerGame();
  assert.equal(g.act('state.vault'),100);
  assert.equal(g.act('path.at(-1)===relicBase'),true);
  assert.equal(g.act('relicBase.x < W && relicBase.y < H'),true);
  const leak=(kind,damage)=>g.act(`enemies.push({x:relicBase.x,y:relicBase.y,pathIndex:path.length-1,speed:60,slowTimer:0,hitFlash:0,spin:0,kind:"${kind}",breachDamage:${damage}});updateEnemies(0);updateHud()`);
  leak('grunt',1);assert.equal(g.act('state.vault'),99);
  assert.equal(g.nodes.get('#vaultLabel').textContent,99);
  assert.equal(g.act('enemies.length'),0);
  g.act('updateEnemies(1)');assert.equal(g.act('state.vault'),99);
  leak('brute',2);leak('boss',4);leak('warboss',5);
  assert.equal(g.act('state.vault'),88);
  assert.match(g.nodes.get('#statusMeta').textContent,/88 \/ 100 HP/);
  g.act('drawVault()');
  assert.ok(g.drawingCalls.some(c=>c.method==='fillText' && c.args[0]==='88 / 100 HP'));
  assert.equal(g.act('relicHitFlash'),1);
  g.act('updateEffects(.5)');assert.equal(g.act('relicHitFlash'),0);
});

test('Relic destruction clamps health, ends once, and replay restores the relic',()=>{
  const g=towerGame();
  g.act('state.vault=2;enemies.push({x:relicBase.x,y:relicBase.y,pathIndex:path.length-1,speed:60,slowTimer:0,hitFlash:0,spin:0,kind:"warboss",breachDamage:5});updateEnemies(0);endGame("duplicate")');
  assert.equal(g.act('state.vault'),0);assert.equal(g.act('state.playing'),false);
  assert.equal(g.records.length,1);
  assert.match(g.nodes.get('#overlayTitle').textContent,/relic base was destroyed/);
  g.start();assert.equal(g.act('state.vault'),100);assert.equal(g.act('relicHitFlash'),0);
});

test('Alchemist is affordable from a fresh run, has named paths, and obeys move/sell/crosspath rules',()=>{
  const g=towerGame();g.act('selectTower("alchemist");buildOrUpgrade(pads[0])');
  assert.equal(g.act('state.shards'),45);assert.equal(g.act('towers[0].armorBreak'),.1);
  assert.match(g.nodes.get('#towerDetails').textContent,/10 armor points \(5 boss\), 2.0s/);
  assert.match(g.act('pathTitle(towers[0],"power")'),/Volatile/);
  assert.match(g.act('tierName(towers[0],"special",5)'),/Venom/);
  g.act('state.shards=5000;upgradeSelected("special");upgradeSelected("special");upgradeSelected("special");upgradeSelected("utility");upgradeSelected("utility")');
  assert.equal(g.act('pathLockReason(towers[0],"power")'),'Third path locked');
  assert.equal(g.act('pathLockReason(towers[0],"utility")'),'Secondary path capped at tier 2');
  assert.equal(g.act('towerVisualStage(towers[0])'),'tierThree');
  const refund=g.act('Math.floor(towers[0].invested*.7)');
  g.act('beginMove();buildOrUpgrade(pads[2])');assert.equal(g.act('towers[0].pad===pads[2]'),true);
  const before=g.act('state.shards');g.act('sellSelected();sellSelected()');
  assert.equal(g.act('state.shards'),before+refund);assert.equal(g.act('towers.length'),0);
});

test('Acid refreshes without stacking, caps bosses, expires, and cannot drive armor below zero',()=>{
  const g=towerGame();g.act('selectTower("alchemist");buildOrUpgrade(pads[0]);enemies.push({x:230,y:260,pathIndex:1,speed:0,slowTimer:0,hitFlash:0,spin:0,hp:1000,armor:.2,kind:"brute"})');
  g.act('applyAcid(enemies[0],towers[0]);applyAcid(enemies[0],towers[0])');
  assert.equal(g.act('enemies[0].armorBreak'),.1);assert.equal(g.act('effectiveArmor(enemies[0])'),.1);
  g.act('damageEnemy(enemies[0],100,0,0)');assert.equal(g.act('enemies[0].hp'),910);
  g.act('updateEnemies(1);applyAcid(enemies[0],towers[0])');assert.equal(g.act('enemies[0].acidTimer'),2);
  g.act('enemies[0].boss=true;enemies[0].armor=.25;enemies[0].acidTimer=0;applyAcid(enemies[0],towers[0])');
  assert.equal(g.act('enemies[0].armorBreak'),.05);assert.equal(g.act('effectiveArmor(enemies[0])'),.2);
  g.act('updateEnemies(2)');assert.equal(g.act('effectiveArmor(enemies[0])'),.25);
  g.act('enemies[0].armor=0;applyAcid(enemies[0],towers[0])');assert.equal(g.act('effectiveArmor(enemies[0])'),0);
});

test('Acid affects splash and chained hits consistently and the base enemy armor stays unchanged',()=>{
  const g=towerGame();g.act('selectTower("alchemist");buildOrUpgrade(pads[0]);enemies.push(...[0,10].map(dx=>({x:230+dx,y:260,pathIndex:1,speed:0,slowTimer:0,hitFlash:0,spin:0,hp:1000,armor:.2,radius:10,kind:"brute"})));enemies.forEach(e=>applyAcid(e,towers[0]));damageEnemy(enemies[0],100,0,30)');
  assert.equal(g.act('enemies[0].hp'),910);assert.equal(g.act('enemies[1].hp'),959.5);
  g.act('applyMilestoneHit({type:"pepe",level:3,damage:100},enemies[0])');
  assert.ok(Math.abs(g.act('enemies[1].hp')-(959.5-32*.9))<1e-9);
  assert.equal(g.act('enemies[0].armor'),.2);
});

test('Actual Alchemist attacks show acid, splash only on Volatile tiers 3+, and reset clears coatings',()=>{
  const g=towerGame();g.act('selectTower("alchemist");buildOrUpgrade(pads[0]);state.shards=10000;upgradeSelected("power");upgradeSelected("power")');
  assert.equal(g.act('towers[0].splash'),0);g.act('upgradeSelected("power")');assert.equal(g.act('towers[0].splash'),24);
  g.act('enemies.push(...[0,10].map(dx=>({x:230+dx,y:260,pathIndex:1,speed:0,slowTimer:0,hitFlash:0,spin:0,hp:1000,maxHp:1000,armor:.2,radius:10,kind:"brute"})));updateTowers(.01);drawEnemies();drawEffects()');
  assert.equal(g.act('enemies[1].acidTimer'),2);assert.ok(g.act('enemies[1].hp<1000'));
  assert.equal(g.act('shots[0].type'),'alchemist');assert.ok(g.drawingCalls.some(c=>c.method==='fillText'&&c.args[0]==='ACID -10'));
  g.act("resetGame()");assert.equal(g.act('enemies.length'),0);assert.equal(g.act('towers.length'),0);
});

test('Generated relic asset is rendered at the final waypoint and still displays health',()=>{
  const g=towerGame();g.act('relicBaseSprite.complete=true;relicBaseSprite.naturalWidth=512;state.vault=37;drawVault()');
  const draw=g.drawingCalls.filter(c=>c.method==='drawImage').at(-1);
  assert.match(draw.args[0].src,/relic-base-v1.webp$/);
  assert.ok(g.drawingCalls.some(c=>c.method==='fillText'&&c.args[0]==='37 / 100 HP'));
});

test('Alchemist acid freezes with shared pause and resumes with simulation time',()=>{
  const g=towerGame();g.act('selectTower("alchemist");buildOrUpgrade(pads[0]);enemies.push({x:230,y:260,pathIndex:1,speed:0,slowTimer:0,hitFlash:0,spin:0,hp:10000,armor:.2,kind:"brute"});applyAcid(enemies[0],towers[0]);towers.length=0');
  g.frame(0);g.setWallTime(1000);g.frame(0);
  assert.equal(g.act('enemies[0].acidTimer'),2);
  g.frame(16);g.frame(32);
  assert.ok(g.act('enemies[0].acidTimer')<2);
});

test('Every Alchemist 5/2/0 crosspath has order-independent stats and capped boss weakening',()=>{
  for(const primary of ['power','special','utility'])for(const secondary of ['power','special','utility'].filter(p=>p!==primary)){
    const build=order=>{const g=towerGame();g.act('selectTower("alchemist");buildOrUpgrade(pads[0]);state.shards=10000');for(const p of order)g.act(`upgradeSelected("${p}")`);return JSON.parse(g.act('JSON.stringify([towers[0].damage,towers[0].range,towers[0].rate,towers[0].splash,towers[0].armorBreak,towers[0].bossArmorBreak,towers[0].acidDuration])'));};
    const a=build([...Array(5).fill(primary),...Array(2).fill(secondary)]),b=build([...Array(2).fill(secondary),...Array(5).fill(primary)]);
    assert.deepEqual(a,b);assert.ok(a[4]<=.2&&a[5]<=.1&&a[6]<=4);
  }
});

test('Sunwarden requires 400 shards, permits two active heroes, and rejects a third without spending',()=>{
  const g=towerGame();g.act('selectTower("hero");buildOrUpgrade(pads[0])');assert.equal(g.act('towers.length'),0);
  g.act('state.shards=2000;buildOrUpgrade(pads[0]);buildOrUpgrade(pads[1])');
  assert.equal(g.act('towers.length'),2);assert.equal(g.act('state.shards'),1200);
  assert.deepEqual(JSON.parse(g.act('JSON.stringify(towers.map(t=>t.heroSlot))')),[0,1]);
  g.act('buildOrUpgrade(pads[2])');assert.equal(g.act('towers.length'),2);assert.equal(g.act('state.shards'),1200);
  g.act('buildOrUpgrade(pads[0]);upgradeSelected("special");beginMove();buildOrUpgrade(pads[2])');
  assert.equal(g.act('towers[0].pad===pads[2]'),true);assert.equal(g.act('towers[0].tiers.special'),1);
  g.act('sellSelected();buildOrUpgrade(pads[0])');assert.equal(g.act('towers.length'),2);assert.equal(g.act('towers[1].heroSlot'),0);
});

test('Emerald Nova respects wave, pause, relocation, range and cooldown guards without spending an empty cast',()=>{
  const g=towerGame();assert.equal(g.act('activateHeroNova()'),false);
  g.act('state.shards=1000;selectTower("hero");buildOrUpgrade(pads[0])');
  assert.equal(g.act('activateHeroNova()'),false);
  g.act('state.waveActive=true');assert.equal(g.act('activateHeroNova()'),false);assert.equal(g.act('state.heroNovaCooldowns[0]'),0);
  g.act('enemies.push({x:230,y:260,hp:1000,armor:.2,kind:"brute",radius:10},{x:1000,y:600,hp:1000,armor:0,radius:10})');
  g.read('window.EmeraldArcade.isPaused=()=>true');assert.equal(g.act('activateHeroNova()'),false);
  g.read('window.EmeraldArcade.isPaused=()=>false');g.act('movingTower=towers[0]');assert.equal(g.act('activateHeroNova()'),false);
  g.act('movingTower=null');assert.equal(g.act('activateHeroNova()'),true);
  assert.equal(g.act('enemies[0].hp'),928);assert.equal(g.act('enemies[1].hp'),1000);
  assert.equal(g.act('state.heroNovaCooldowns[0]'),20);assert.equal(g.act('activateHeroNova()'),false);
  g.act('drawEffects()');assert.ok(g.drawingCalls.some(c=>c.method==='lineTo'&&c.args[0]===230));
});

test('Nova immediately collects kills once, cannot leak dead foes, and sell/rebuy retains its cooldown',()=>{
  const g=towerGame();g.act('state.shards=3000;selectTower("hero");buildOrUpgrade(pads[0]);state.waveActive=true;enemies.push({x:230,y:260,hp:10,armor:0,kind:"grunt",reward:13,radius:10});activateHeroNova()');
  assert.equal(g.act('enemies.length'),0);assert.equal(g.act('state.shards'),2613);
  const score=g.act('state.score');g.act('collectDefeatedEnemies()');assert.equal(g.act('state.score'),score);
  g.act('sellSelected();buildOrUpgrade(pads[1])');assert.equal(g.act('state.heroNovaCooldowns[0]'),20);
  g.act('updateEffects(5)');assert.equal(g.act('state.heroNovaCooldowns[0]'),15);
  g.act('resetGame()');assert.equal(g.act('state.heroNovaCooldowns[0]'),0);assert.equal(g.act('towers.length'),0);
});

test('Sunwarden upgrades split between blast damage, laser speed and Nova reach/recharge with coherent art',()=>{
  const build=()=>{const g=towerGame();g.act('state.shards=10000;selectTower("hero");buildOrUpgrade(pads[0])');return g;};
  const power=build();power.act('upgradeSelected("power");upgradeSelected("power");upgradeSelected("power")');
  assert.equal(power.act('towers[0].splash'),28);assert.equal(power.act('towerVisualStage(towers[0])'),'tierThree');
  power.act('upgradeSelected("power");upgradeSelected("power")');assert.equal(power.act('towers[0].splash'),56);assert.equal(power.act('towerVisualStage(towers[0])'),'evolved');
  const speed=build();speed.act('upgradeSelected("special");upgradeSelected("special");upgradeSelected("special")');
  assert.ok(speed.act('towers[0].rate')<power.act('towers[0].rate'));assert.equal(speed.act('towers[0].splash'),0);
  const range=build();range.act('upgradeSelected("utility");upgradeSelected("utility");upgradeSelected("utility");upgradeSelected("utility");upgradeSelected("utility");upgradeSelected("power");upgradeSelected("power")');
  assert.equal(range.act('novaRecharge(towers[0])'),10);assert.equal(range.act('towerVisualStage(towers[0])'),'longWatch');
  assert.match(range.act('towerVisualSprite(towers[0]).src'),/hero-long-watch-v1.webp$/);
  assert.equal(range.act('pathLockReason(towers[0],"special")'),'Third path locked');
  assert.equal(range.act('pathLockReason(towers[0],"power")'),'Secondary path capped at tier 2');
});

test('Rapid hero lasers carry attack timing consistently at 30 and 60 Hz',()=>{
  const shots=hz=>{const g=towerGame();g.act('state.shards=1000;selectTower("hero");buildOrUpgrade(pads[0]);enemies.push({x:230,y:260,pathIndex:1,hp:100000,maxHp:100000,armor:0,radius:10,kind:"brute",reward:1})');for(let i=0;i<hz*3;i++)g.act(`updateTowers(${1/hz})`);return g.act('shots.length');};
  assert.ok(Math.abs(shots(30)-shots(60))<=1);assert.ok(shots(60)>=21);
});

test('Nova benefits from acid through the same armor rules as normal green lasers',()=>{
  const g=towerGame();g.act('state.shards=1000;selectTower("hero");buildOrUpgrade(pads[0]);state.waveActive=true;enemies.push({x:230,y:260,hp:1000,armor:.2,acidTimer:2,armorBreak:.1,radius:10,kind:"brute"});activateHeroNova()');
  assert.equal(g.act('enemies[0].hp'),919);assert.equal(g.act('enemies[0].armor'),.2);
});

for(const hz of [30,60]) test('Two Sunwardens complete the 50-wave campaign with earned shards at '+hz+' Hz',t=>{
  const g=towerGame();const outcome=JSON.parse(g.act(`
    const order=[0,4,2,6,1,5,7,8,3],loadout={0:"pepe",4:"shard",2:"hero",6:"hero",1:"alchemist",5:"pepe",7:"archer",8:"relic",3:"mage"};
    let ticks=0,novaCasts=0;
    while(state.playing&&ticks<200000){
      for(const i of order){if(towers.filter(t=>t.type==="hero").length<2&&![0,4,2,6].includes(i))continue;if(!towerAtPad(pads[i])&&state.shards>=towerTypes[loadout[i]].cost){selectTower(loadout[i]);buildOrUpgrade(pads[i]);}}
      if(towers.filter(t=>t.type==="hero").length===2){
        for(let tier=0;tier<5;tier++)for(const i of order){const tower=towerAtPad(pads[i]);const main=tower?.type==="shard"||tower?.type==="alchemist"||tower?.type==="hero"&&tower.heroSlot===1?"special":"power";if(tower&&tower.tiers[main]===tier&&state.shards>=upgradeCost(tower,main)){buildOrUpgrade(pads[i]);upgradeSelected(main);}}
        for(const tower of towers){const primary=tower.path;const second=tower.type==="hero"?(primary==="power"?"special":"power"):"utility";if(tower.tiers[primary]===5&&tower.tiers[second]<2&&state.shards>=upgradeCost(tower,second)){buildOrUpgrade(tower.pad);upgradeSelected(second);}}
      }
      if(!state.waveActive)startWave();for(const slot of [0,1])if(activateHeroNova(slot))novaCasts++;update(1/${hz},false);ticks++;
    }
    JSON.stringify({wave:state.wave,vault:state.vault,ticks,novaCasts,heroes:towers.filter(t=>t.type==="hero").length});
  `));
  t.diagnostic('Automated earned-shard controller, not human balance approval: '+JSON.stringify(outcome));
  assert.equal(outcome.wave,51);assert.ok(outcome.vault>0);assert.equal(outcome.heroes,2);assert.ok(outcome.novaCasts>0);assert.equal(g.records.length,1);
});

test('Hero portraits and battlefield forms follow upgrades while Nova controls expose recharge',()=>{
  const g=towerGame();g.act('state.shards=10000;selectTower("hero");buildOrUpgrade(pads[0])');
  assert.equal(g.nodes.get('#heroAbility').hidden,false);assert.equal(g.nodes.get('#heroNovaButton').disabled,true);
  for(const path of ['power','utility']){
    if(path==='utility')g.act('sellSelected();buildOrUpgrade(pads[0])');
    for(let tier=1;tier<=5;tier++){
      g.act(`upgradeSelected("${path}")`);
      const expected=tier<3?'hero-base-v1':path==='utility'?'hero-long-watch-v1':tier===5?'hero-evolved-v1':'hero-tier3-v1';
      assert.match(g.nodes.get('#selectedPortrait').src,new RegExp(expected+'\\.webp$'));
      g.act('const art=towerVisualSprite(towers[0]);art.complete=true;art.naturalWidth=512;drawTowers()');
      assert.equal(g.drawingCalls.filter(c=>c.method==='drawImage').at(-1).args[0].src,g.nodes.get('#selectedPortrait').src);
    }
  }
  g.act('state.waveActive=true;state.heroNovaCooldowns[0]=7.2;updateHud()');
  assert.equal(g.nodes.get('#heroNovaButton').textContent,'Emerald Nova · 8s');
  assert.match(g.nodes.get('#heroNovaHint').textContent,/10s recharge/);
});

test('Sunwarden faces targets on both sides and green lasers originate at the mirrored palm in every form',()=>{
  for(const track of ['base','power','utility'])for(const side of [-1,1]){
    const g=towerGame();g.act('state.shards=10000;selectTower("hero");buildOrUpgrade(pads[0])');
    if(track!=='base')g.act(`for(let i=0;i<5;i++)upgradeSelected("${track}")`);
    g.act(`enemies.push({x:230+${side}*90,y:280,pathIndex:1,hp:10000,armor:0,radius:10,kind:"brute",reward:1});updateTowers(.01);const art=towerVisualSprite(towers[0]);art.complete=true;art.naturalWidth=512`);
    assert.equal(g.act('heroFacing(towers[0])'),side);
    assert.equal(g.act('shots[0].x===heroMuzzle(towers[0]).x && shots[0].y===heroMuzzle(towers[0]).y'),true);
    assert.equal(g.act('Math.sign(shots[0].x-towers[0].x)'),side);
    g.drawingCalls.length=0;g.act('drawTowers();drawEffects()');
    assert.ok(g.drawingCalls.some(c=>c.method==='scale'&&c.args[0]===side&&c.args[1]===1));
    assert.ok(g.drawingCalls.some(c=>c.method==='moveTo'&&c.args[0]===g.act('shots[0].x')&&c.args[1]===g.act('shots[0].y')));
  }
});

test('Fifty authored waves gate new enemies, announce major bosses, and include their lackeys',()=>{
  const g=towerGame();assert.equal(g.act('wavePlans.length'),50);
  assert.equal(g.act('wavePlans.slice(0,20).some(p=>p.kinds.includes("shieldbearer"))'),false);
  assert.equal(g.act('wavePlans[20].kinds.includes("shieldbearer")'),true);
  assert.equal(g.act('wavePlans.slice(0,25).some(p=>p.kinds.includes("specter"))'),false);
  assert.equal(g.act('wavePlans[25].kinds.includes("specter")'),true);
  for(const [index,kind,escorts]of [[34,'tyrant',['shieldbearer','shieldbearer','specter','specter']],[49,'sovereign',['shieldbearer','shieldbearer','brute','specter','specter','specter']]]){
    assert.equal(g.act(`wavePlans[${index}].kinds.filter(k=>k==="${kind}").length`),1);
    assert.deepEqual(JSON.parse(g.act(`JSON.stringify(wavePlans[${index}].kinds.slice(wavePlans[${index}].kinds.indexOf("${kind}")+1,wavePlans[${index}].kinds.indexOf("${kind}")+1+${escorts.length}))`)),escorts);
    assert.match(g.act(`waveBrief(wavePlans[${index}])`),kind==='tyrant'?/Jade Tyrant/:/Relic Sovereign/);
  }
  assert.ok(g.act('wavePlans.every(p=>p.count===p.kinds.length&&p.count<=88&&p.interval>=.3&&Number.isFinite(p.hpScale))'));
  assert.ok(g.act('wavePlans[49].hpScale>wavePlans[19].hpScale && wavePlans[49].hpScale<15'));
});

test('Shieldbearer armor responds to acid and specters resist slows without becoming immune',()=>{
  const g=towerGame();g.act('enemies.push({...enemyTypes.shieldbearer,x:34,y:345,pathIndex:1,hp:1000,maxHp:1000,speed:100,slowTimer:0,spin:0,hitFlash:0,kind:"shieldbearer"});damageEnemy(enemies[0],100,0,0)');
  assert.equal(g.act('enemies[0].hp'),940);
  g.act('applyAcid(enemies[0],{armorBreak:.2,bossArmorBreak:.1,acidDuration:4});damageEnemy(enemies[0],100,0,0)');
  assert.equal(g.act('enemies[0].hp'),860);
  const travel=kind=>{const v=towerGame();v.act(`enemies.push({...enemyTypes.${kind},x:34,y:345,pathIndex:1,hp:1000,maxHp:1000,speed:100,slowTimer:0,spin:0,hitFlash:0,kind:"${kind}"});applySlow(enemies[0],.5,1);updateEnemies(1)`);return v.act('enemies[0].x');};
  assert.equal(travel('shieldbearer'),84);assert.equal(travel('specter'),114);
});

test('Two Sunwardens have independent Novas, selected-hero hotkey behavior, and persistent slot cooldowns',()=>{
  const g=towerGame();g.act('state.shards=10000;selectTower("hero");buildOrUpgrade(pads[0]);buildOrUpgrade(pads[1]);for(let i=0;i<5;i++)upgradeSelected("utility");state.waveActive=true;enemies.push({x:300,y:350,hp:10000,armor:0,radius:10,kind:"grunt"})');
  assert.equal(g.act('activateHeroNova(0)'),true);assert.equal(g.act('state.heroNovaCooldowns[0]'),20);assert.equal(g.act('state.heroNovaCooldowns[1]'),0);
  assert.equal(g.act('activateHeroNova()'),true);assert.equal(g.act('state.heroNovaCooldowns[1]'),10);
  assert.equal(g.act('activateHeroNova(0)'),false);g.act('updateEffects(5)');
  assert.deepEqual(JSON.parse(g.act('JSON.stringify(state.heroNovaCooldowns)')),[15,5]);
  assert.match(g.nodes.get('#heroNovaButton').textContent,/Nova 1/);assert.match(g.nodes.get('#heroNovaButton2').textContent,/Nova 2/);
  g.act('sellSelected();buildOrUpgrade(pads[1])');assert.equal(g.act('towers[1].heroSlot'),1);assert.equal(g.act('state.heroNovaCooldowns[1]'),5);
  g.act('resetGame()');assert.deepEqual(JSON.parse(g.act('JSON.stringify(state.heroNovaCooldowns)')),[0,0]);
});

test('Defeating the final boss does not win while its lackeys are still alive',()=>{
  const g=towerGame();g.act('state.wave=50;state.waveActive=true;state.spawnLeft=0;enemies.push({...enemyTypes.sovereign,x:500,y:468,hp:0,kind:"sovereign"},{...enemyTypes.shieldbearer,x:450,y:468,hp:100,kind:"shieldbearer"});collectDefeatedEnemies();updateWave(0)');
  assert.equal(g.act('state.playing'),true);assert.equal(g.act('state.wave'),50);assert.equal(g.records.length,0);
  g.act('enemies[0].hp=0;collectDefeatedEnemies();updateWave(0);updateWave(0)');
  assert.equal(g.act('state.wave'),51);assert.equal(g.records.length,1);assert.equal(g.records[0][1].wave,50);
});

test('Ballista ignores half remaining armor and pierces only aligned enemies within its tier cap',()=>{
  const g=towerGame();g.act('state.shards=10000;selectTower("ballista");buildOrUpgrade(pads[0]);enemies.push(...[[330,260],[400,260],[420,320],[450,260]].map(([x,y])=>({x,y,hp:1000,armor:.4,radius:10,pathIndex:1,kind:"shieldbearer",reward:1})));updateTowers(.01)');
  assert.equal(g.act('enemies[0].hp'),924);assert.equal(g.act('enemies[1].hp'),1000);
  g.act('upgradeSelected("power");upgradeSelected("power");upgradeSelected("power");towers[0].cooldown=0;updateTowers(.01)');
  assert.ok(g.act('enemies[1].hp<1000'));assert.equal(g.act('enemies[2].hp'),1000);assert.equal(g.act('enemies[3].hp'),1000);
  g.act('enemies[0].hp=1000;enemies[0].acidTimer=2;enemies[0].armorBreak=.2;damageEnemy(enemies[0],100,0,0,.5)');assert.equal(g.act('enemies[0].hp'),910);assert.equal(g.act('enemies[0].armor'),.4);
});

test('Thornkeeper plants bounded patches only during waves, with visible charge feedback',()=>{
  const g=towerGame();g.act('selectTower("druid");buildOrUpgrade(pads[0]);updateTowers(1)');assert.equal(g.act('thornPatches.length'),0);
  g.act('state.waveActive=true;for(let i=0;i<12;i++)updateTowers(2);drawThorns()');
  assert.equal(g.act('thornPatches.length'),3);assert.equal(g.act('thornPatches[0].charges'),10);assert.equal(g.act('thornPatches[0].life'),8);
  assert.ok(g.drawingCalls.some(c=>c.method==='fillText'&&c.args[0]==='10'));
  g.act('updateThorns(8)');assert.equal(g.act('thornPatches.length'),0);
});

test('Fast enemies cannot skip thorn patches, and remaining stationary cannot drain extra charges',()=>{
  const g=towerGame();g.act('selectTower("druid");buildOrUpgrade(pads[0]);state.waveActive=true;plantThorns(towers[0]);enemies.push({...enemyTypes.specter,x:170,y:170,pathIndex:3,speed:600,hp:100,maxHp:100,slowTimer:0,hitFlash:0,spin:0,kind:"specter"});thornPatches[0].x=300;thornPatches[0].y=170;updateEnemies(.3)');
  assert.equal(g.act('enemies[0].hp'),90);assert.equal(g.act('thornPatches[0].charges'),9);
  g.act('thornContact(enemies[0],300,170,300,170);thornContact(enemies[0],300,170,300,170)');assert.equal(g.act('enemies[0].hp'),90);assert.equal(g.act('thornPatches[0].charges'),9);
});

test('Thorn kills cannot breach and moving, selling or replay clears owned patches',()=>{
  const g=towerGame();g.act('state.shards=1000;selectTower("druid");buildOrUpgrade(pads[0]);state.waveActive=true;plantThorns(towers[0]);thornPatches[0].x=relicBase.x;thornPatches[0].y=relicBase.y;enemies.push({...enemyTypes.grunt,x:relicBase.x-1,y:relicBase.y,pathIndex:path.length-1,speed:100,hp:1,slowTimer:0,hitFlash:0,spin:0,kind:"grunt"});updateEnemies(.1);collectDefeatedEnemies()');
  assert.equal(g.act('state.vault'),100);assert.equal(g.act('enemies.length'),0);
  g.act('state.waveActive=false;beginMove();buildOrUpgrade(pads[1])');assert.equal(g.act('thornPatches.length'),0);
  g.act('state.waveActive=true;plantThorns(towers[0]);sellSelected()');assert.equal(g.act('thornPatches.length'),0);
  g.act('buildOrUpgrade(pads[0]);plantThorns(towers[0]);resetGame()');assert.equal(g.act('thornPatches.length'),0);
});

test('Both new defenders have order-independent 5/2/0 upgrades and complete named previews',()=>{
  for(const type of ['ballista','druid'])for(const primary of ['power','special','utility'])for(const secondary of ['power','special','utility'].filter(p=>p!==primary)){
    const build=order=>{const g=towerGame();g.act(`state.shards=10000;selectTower("${type}");buildOrUpgrade(pads[0])`);for(const p of order)g.act(`upgradeSelected("${p}")`);assert.match(g.nodes.get('#towerDetails').textContent,type==='ballista'?/ignores 50%/:/charges/);return g.act('JSON.stringify([towers[0].damage,towers[0].rate,towers[0].range,towers[0].pierceTargets,towers[0].patchCharges,towers[0].patchCap])');};
    assert.equal(build([...Array(5).fill(primary),...Array(2).fill(secondary)]),build([...Array(2).fill(secondary),...Array(5).fill(primary)]));
  }
});

for(const [earlyNew,speed] of [[false,1],[true,1],[false,2]]) test('Ballista and Thornkeeper support an earned 50-wave campaign with '+(earlyNew?'early new defenders':'early heroes')+' at '+speed+'x / 30 Hz',t=>{
  const hz=30;
  const g=towerGame();
  if(speed===2)g.nodes.get('#speedButton').emit('click');
  // This campaign exercises the actual 1×/2× combat loop. Shorter tests
  // below check its per-frame HUD separately at the same speed settings.
  g.act("updateHud = () => {}");
  const outcome=JSON.parse(g.act(`
    const order=[0,4,2,6,1,5,7,8,3],loadout={0:"pepe",4:"shard",2:"hero",6:"hero",1:"alchemist",5:"ballista",7:"archer",8:"relic",3:"druid"};
    if(${earlyNew}){loadout[2]="ballista";loadout[6]="druid";loadout[5]="hero";loadout[3]="hero";}
    let ticks=0,novaCasts=0,sawTraps=false,sawBolt=false,defeatedMajors=0; const collectBefore=collectDefeatedEnemies;collectDefeatedEnemies=()=>{defeatedMajors+=enemies.filter(e=>e.hp<=0&&["warboss","tyrant","sovereign"].includes(e.kind)).length;collectBefore();};
    while(state.playing&&ticks<200000){
      for(const i of order){if(!${earlyNew}&&towers.filter(t=>t.type==="hero").length<2&&![0,4,2,6].includes(i))continue;if(!towerAtPad(pads[i])&&state.shards>=towerTypes[loadout[i]].cost){selectTower(loadout[i]);buildOrUpgrade(pads[i]);}}
      if(${earlyNew}?towers.length>=4:towers.filter(t=>t.type==="hero").length===2){
        for(let tier=0;tier<5;tier++)for(const i of order){const tower=towerAtPad(pads[i]);const main=tower?.type==="shard"||tower?.type==="alchemist"||tower?.type==="hero"&&tower.heroSlot===1?"special":"power";if(tower&&tower.tiers[main]===tier&&state.shards>=upgradeCost(tower,main)){buildOrUpgrade(pads[i]);upgradeSelected(main);}}
        for(const tower of towers){const primary=tower.path;const second=tower.type==="hero"?(primary==="power"?"special":"power"):"utility";if(tower.tiers[primary]===5&&tower.tiers[second]<2&&state.shards>=upgradeCost(tower,second)){buildOrUpgrade(tower.pad);upgradeSelected(second);}}
      }
      if(!state.waveActive)startWave();for(const slot of [0,1])if(activateHeroNova(slot))novaCasts++;advanceDefense(1/${hz});sawTraps ||= thornPatches.length>0;sawBolt ||= shots.some(s=>s.type==="ballista");ticks++;
    }
    JSON.stringify({wave:state.wave,vault:state.vault,ticks,novaCasts,sawTraps,sawBolt,defeatedMajors,heroes:towers.filter(t=>t.type==="hero").length});
  `));
  t.diagnostic('Automated earned-shard controller, not human balance approval: '+JSON.stringify(outcome));
  if(speed===2)assert.ok(outcome.ticks<40000);assert.ok(outcome.defeatedMajors>=(earlyNew?2:3));assert.equal(outcome.sawTraps,true);assert.equal(outcome.sawBolt,true);assert.equal(outcome.wave,51);assert.ok(outcome.vault>0);assert.equal(outcome.heroes,2);assert.ok(outcome.novaCasts>0);assert.equal(g.records.length,1);
});

test('Letterboxed battlefield taps map to the original world coordinates',()=>{
  const g=towerGame();g.nodes.get('#gameCanvas').getBoundingClientRect=()=>({left:10,top:20,width:500,height:200});
  assert.equal(g.act('scalePointer({clientX:260,clientY:120}).x'),640);
  assert.equal(g.act('scalePointer({clientX:260,clientY:120}).y'),360);
  assert.ok(g.act('scalePointer({clientX:10,clientY:120}).x<0'));
  const p=JSON.parse(g.act('JSON.stringify(pads[0])')),scale=200/720;
  g.nodes.get('#gameCanvas').emit('click',{clientX:10+(500-1280*scale)/2+p.x*scale,clientY:20+p.y*scale});
  assert.equal(g.act('towers.length'),1);assert.equal(g.act('towers[0].pad===pads[0]'),true);
});

test('Focus Fire diverts actual volleys without changing tower priorities, attack clocks or saved builds',()=>{
  for (const mode of ['first','strong','last','close']) {
    const g=towerGame();
    g.act(`buildOrUpgrade(pads[0]);towers[0].targetMode='${mode}';startWave();enemies.length=0;
      for(const x of [275,330])enemies.push({...enemyTypes.grunt,kind:"grunt",hp:500,maxHp:500,x,y:260,pathIndex:2});
      window.ordinary=targetFor(towers[0]);window.ordered=enemies.find(e=>e!==window.ordinary)`);
    const saved=JSON.stringify([...g.saves]);
    assert.equal(g.act('commandAt(window.ordered)'),true);
    assert.equal(g.act('targetFor(towers[0])===window.ordered'),true);
    assert.equal(g.act('towers[0].targetMode'),mode);
    assert.equal(g.act('towers[0].cooldown'),0);
    assert.equal(JSON.stringify([...g.saves]),saved);
    g.act('updateTowers(0);draw()');
    assert.equal(g.act('window.ordinary.hp'),500);
    assert.equal(g.act('window.ordered.hp'),478);
    const cooldown=g.act('towers[0].cooldown');
    g.nodes.get('#clearFocusButton').emit('click');
    assert.equal(g.act('towers[0].cooldown'),cooldown);
    assert.equal(g.act('targetFor(towers[0])===window.ordinary'),true);
    g.act('commandAt(window.ordered);window.ordered.x=1200');
    assert.equal(g.act('targetFor(towers[0])===window.ordinary'),true);
    g.act('window.ordered.hp=0;collectDefeatedEnemies();updateHud()');
    assert.equal(g.act('fireOrder'),null);
    assert.equal(g.nodes.get('#clearFocusButton').hidden,true);
    assert.equal(g.act('state.shards'),118);
  }
});

test('Focus Fire ranks approaching foes by road travel with active slow, handles speed and clears on breach',()=>{
  const g=towerGame();
  g.act(`startWave();enemies.length=0;
    for(const dx of [50,80])enemies.push({...enemyTypes.grunt,kind:"grunt",speed:100,x:relicBase.x-dx,y:relicBase.y,pathIndex:path.length-1,slowTimer:0,spin:0,hitFlash:0});
    applySlow(enemies[0],.8,1)`);
  assert.ok(Math.abs(g.act('secondsToRelic(enemies[0])')-1.3)<1e-8);
  g.nodes.get('#focusButton').emit('click');
  assert.equal(g.act('fireOrder.enemy===enemies[1]'),true);
  g.nodes.get('#speedButton').emit('click');
  assert.equal(g.act('secondsToRelic(enemies[1])'),.4);
  g.read('window.emit("keydown",{key:"f"})');
  assert.equal(g.act('fireOrder.enemy===enemies[0]'),true);
  g.read('window.EmeraldArcade.isPaused=()=>true;window.emit("keydown",{key:"x"})');
  g.nodes.get('#focusButton').emit('click');g.nodes.get('#clearFocusButton').emit('click');
  assert.equal(g.act('fireOrder.enemy===enemies[0]'),true);
  g.read('window.EmeraldArcade.isPaused=()=>false');
  g.act('updateEnemies(1.5)');
  assert.equal(g.act('fireOrder'),null);
  assert.equal(g.act('state.vault'),98);
});

test('Road ambush prioritizes the circle, keeps in-zone preferences and falls back when empty',()=>{
  const g=towerGame();
  g.act(`selectTower("archer");buildOrUpgrade(pads[0]);startWave();enemies.length=0;
    for(const x of [170,240,370])enemies.push({...enemyTypes.grunt,kind:"grunt",x,y:170,pathIndex:3});
    commandAt({x:205,y:200})`);
  assert.equal(g.act('fireOrder.zone.y'),170);
  assert.equal(g.act('targetFor(towers[0])===enemies[1]'),true);
  g.act('towers[0].targetMode="last";draw()');
  assert.equal(g.act('targetFor(towers[0])===enemies[0]'),true);
  g.act('enemies[0].hp=0;enemies[1].hp=0');
  assert.equal(g.act('targetFor(towers[0])===enemies[2]'),true);
  g.act('enemies.length=0;state.spawnLeft=0;updateWave(0)');
  assert.equal(g.act('fireOrder'),null);
});

test('Orders respect board coordinates, pad input, pause and map boundaries on all six battlegrounds',()=>{
  for(const map of require('../pepe-tower-maps.js').maps){
    const g=checkpointGame(undefined,false);
    g.act(`chooseBattleground('${map.id}')`);g.start();
    assert.equal(g.act('cycleAmbush()'),false);
    g.act('startWave()');
    g.read('window.emit("keydown",{key:"z"})');
    assert.equal(g.act('fireOrder.padIndex'),0);
    assert.equal(g.act('commandAt(pads[0])'),false);
    const canvas=g.nodes.get('#gameCanvas');
    canvas.getBoundingClientRect=()=>({left:10,top:20,width:640,height:360});
    canvas.emit('click',{clientX:10+map.routes[0][0].x/2,clientY:20+map.routes[0][0].y/2});
    assert.equal(g.act('fireOrder.enemy===enemies[0]'),true);
    g.read('window.emit("keydown",{key:"x"})');
    assert.equal(g.act('fireOrder'),null);
    g.act('cycleFocus();openMapMenu()');
    assert.equal(g.act('fireOrder'),null);
    g.nodes.get('#resumeDefenseButton').emit('click');
    assert.equal(g.nodes.get('#focusPanel').hidden,true);
    assert.equal(g.act('state.waveActive'),false);
  }
});

function counterBossAttacks(g) {
  // One input per telegraph. Towers, orders, leaks and guard timing all run normally.
  g.act(`for(let i=0;state.playing && i<3600;i++){
    const boss=enemies.find(enemy=>enemy.bossPhase);
    if(boss?.bossPhase.stage==="windup" && !boss.bossPhase.assisted && boss.bossPhase.progress<1
      && boss.bossPhase.duration - boss.bossPhase.remaining > .7) {
      if(boss.bossPhase.command==="focus") cycleFocus();
      else cycleAmbush();
    }
    update(.033,false);
  }`);
  return g.read('window.outcome');
}

test('All 18 Boss Trials are clearable with the opening formation, timely counters and no campaign writes',()=>{
  const g = checkpointGame(new Map(),false);
  g.read('window.EmeraldTrials={show:(name,result)=>window.outcome=result,update(){}}');
  for (const map of g.act('mapCatalog.maps')) {
    g.act(`chooseBattleground("${map.id}")`);
    const saved = Array.from(g.saves);
    for (const wave of [20,35,50]) {
      g.read('window.outcome=null');
      g.act(`startTrial(${wave});startWave()`);
      assert.equal(g.act('state.shards'),500);
      assert.equal(g.act('currentWavePlan().count'),wave === 50 ? 7 : 5);
      assert.equal(g.act('enemies[0].routeId'),map.routes.length > 1 && wave === 35 ? 1 : 0);
      const result=counterBossAttacks(g);
      assert.ok(result?.passed && result.counters>0, map.id + ' wave ' + wave);
      assert.deepEqual(Array.from(g.saves),saved);
      assert.equal(g.act('state.playing || !!trial'),false);
    }
  }
  assert.deepEqual(g.sessions,[]);
  assert.deepEqual(g.records,[]);
});

function gauntletGame() {
  const g=checkpointGame(new Map(),false);
  g.read(`
    window.EmeraldTrials={show:(map,result)=>window.outcome=result,update(){}};
    window.trials=[]; window.runs=[];
    window.ArcadeChallenges={
      selectMode(){},
      recordTrial(...args){window.trials.push(args)},
      recordGauntlet(...args){window.runs.push(args)}
    };`);
  return g;
}

test('Boss Gauntlet can clear every map on six shared HP and records each round and finale once',()=>{
  const g=gauntletGame();
  for (const map of g.act('mapCatalog.maps')) {
    g.act(`chooseBattleground("${map.id}")`);
    const saved=Array.from(g.saves);
    g.read('window.outcome=null;window.trials=[];window.runs=[]');
    let hp=6;
    for (const [index,wave] of [20,35,50].entries()) {
      g.act('startGauntlet(window.outcome?.gauntlet);window.outcome=null;startWave()');
      assert.equal(g.act('state.wave'),wave);
      assert.equal(g.act('state.vault'),hp);
      assert.equal(g.act('state.shards'),500);
      assert.equal(g.pending(),1);
      const result=counterBossAttacks(g);
      assert.ok(result?.passed,map.id + ' wave ' + wave);
      hp-=result.lost;
      assert.ok(hp>0);
      assert.equal(result.gauntlet.hp,hp);
      assert.equal(result.gauntlet.won,wave===50);
      assert.equal(result.gauntlet.rounds.length,index+1);
      assert.equal(g.read('window.trials.length'),index+1);
      assert.deepEqual(Array.from(g.read('window.trials.at(-1)')),[map.id,wave,result.lost]);
      assert.equal(g.read('window.runs.length'),wave===50?1:0);
      assert.equal(g.pending(),0);
      assert.deepEqual(Array.from(g.saves),saved);
    }
    assert.deepEqual(Array.from(g.read('window.runs[0]')),[map.id,6-hp]);
  }
  assert.equal(g.sessions.length+g.records.length,0);
});

test('Boss Gauntlet rejects a fatal guard leak after a successful counter and leaves a fresh retry',()=>{
  const g=gauntletGame();
  // The last guard overtakes the defeated boss with one relic HP remaining.
  g.act(`startGauntlet({rounds:[{wave:20},{wave:35}],hp:1});startWave();
    enemies.length=0;state.spawnLeft=1;spawnEnemy();state.spawnLeft=0;trial.counters=1;
    const e=enemies[0], r=activeMap.routes[e.routeId], end=r.at(-1);
    Object.assign(e,{pathIndex:r.length-1,x:end.x-1,y:end.y});
    update(.033,false)`);
  const result=g.read('window.outcome');
  assert.equal(result.breached,false);
  assert.equal(result.passed,false);
  assert.equal(result.gauntlet.hp,0);
  assert.equal(result.gauntlet.won,false);
  g.act('startGauntlet()');
  assert.equal(g.act('state.wave'),20);
  assert.equal(g.act('state.vault'),6);
  g.act('startWave();openMapMenu()');
  assert.equal(g.read('window.trials.length+window.runs.length'),0);
  assert.equal(g.act('relicCapacity()'),100);
  assert.equal(g.pending(),0);
});

test('Boss Trials preserve an existing build through abandonment and require a completed counter',()=>{
  const g=checkpointGame(new Map(),false);
  g.start();
  g.act('buildOrUpgrade(pads[0]);openMapMenu()');
  const saved=Array.from(g.saves);
  g.read('window.EmeraldTrials={show:(name,result)=>window.outcome=result,update(){}}');
  g.act('startTrial(20);startWave();openMapMenu();startTrial(35);startWave();for(let i=0;state.playing&&i<3000;i++)update(.033,false)');
  const result=g.read('window.outcome');
  assert.equal(result.breached,false);
  assert.equal(result.passed,false);
  assert.equal(result.counters,0);
  assert.deepEqual(Array.from(g.saves),saved);
  assert.equal(g.sessions.length,1);
  assert.equal(g.records.length,0);
});

function bossEncounter(wave, guards = 0, map = 'courtyard') {
  const g = checkpointGame(undefined, false);
  g.act(`chooseBattleground('${map}')`);
  g.start();
  // Skip only the opener. Spawn the real boss and guards, with normal route
  // and stat selection, and advance enemy movement without unrelated volleys.
  g.act(`state.wave=${wave};startWave();enemies.length=0;
    state.spawnLeft=state.waveSpawnTotal-currentWavePlan().bossIndex;
    for(let n=0;n<=${guards};n++){spawnEnemy();state.spawnLeft--}
    window.major=enemies[0];window.phase=window.major.bossPhase;updateHud()`);
  return g;
}

test('Boss portraits stay above overlapping escorts without changing combat order',()=>{
  const g=bossEncounter(50,6);
  g.drawingCalls.length=0;
  g.act(`for (const e of enemies) {
    const sprite=enemySprites[e.kind];
    sprite.complete=true;
    sprite.naturalWidth=512;
  }
  drawEnemies()`);
  const units=g.drawingCalls.filter(call=>call.method==='drawImage');
  assert.equal(units.length,7);
  assert.equal(units.at(-1).args[0],g.act('enemySprites.sovereign'));
  assert.equal(g.act('enemies[0]===window.major'),true);
});

test('Boss phase clocks preserve movement across boundaries, repeat, and ignore ordinary vault breakers',()=>{
  const engine = require('../pepe-tower-bosses.js');
  assert.equal(engine.create('boss'), null);
  const lastHit=engine.create('warboss');
  engine.hit(lastHit,.12);
  assert.equal(lastHit.counters,1);
  engine.step(lastHit,4,'focus');
  assert.equal(lastHit.counters,1);
  for(const hz of [1,30,60,144]) {
    const phase=engine.create('warboss');
    let traveled=0;
    for(let i=0;i<11*hz;i++) traveled += engine.step(phase,1/hz,null);
    assert.ok(Math.abs(traveled-(4+3*1.35+4))<1e-8);
    assert.equal(phase.cycle,2);
    assert.equal(phase.stage,'windup');
    assert.equal(phase.progress,0);
    assert.equal(phase.stacks,0);
    assert.equal(phase.speed,1);
  }
  const p=engine.create('sovereign');
  assert.ok(Math.abs(engine.step(p,14.75,'focus')-14.75)<1e-8);
  assert.equal(p.cycle,2);
  assert.ok(Math.abs(p.progress-.6)<1e-8);
});

test('Boss phase Warboss accepts actual health lost or Focus, preserves normal cycling and respects active slows',()=>{
  const g=bossEncounter(20,1);
  g.read('window.EmeraldArcade.isPaused=()=>true;window.emit("keydown",{key:"f"})');
  assert.equal(g.act('fireOrder'),null);
  assert.equal(g.act('window.phase.assisted'),false);
  g.read('window.EmeraldArcade.isPaused=()=>false;window.emit("keydown",{key:"f"})');
  assert.equal(g.act('fireOrder.enemy===window.major'),true);
  g.act('updateEnemies(.75)');
  g.nodes.get('#focusButton').emit('click');
  assert.equal(g.act('fireOrder.enemy===enemies[1]'),true);
  g.act('damageEnemy(window.major,window.major.maxHp*.08,0,0)');
  assert.equal(g.act('window.phase.progress'),1); // 8% raw less 25% armor, plus half the hold
  g.act('updateEnemies(3.25)');
  assert.equal(g.act('window.phase.name'),'Staggered');
  assert.equal(g.act('window.phase.speed'),.65);
  assert.equal(g.act('window.phase.success'),true);
  const missed=bossEncounter(20);
  missed.act('updateEnemies(4);applySlow(window.major,.4,1)');
  assert.equal(missed.act('window.phase.name'),'Rush');
  const eta=missed.act('secondsToRelic(window.major)');
  const distance='mapCatalog.remaining(window.major,activeMap.routes[window.major.routeId])';
  const before=missed.act(distance);
  missed.act('updateEnemies(3)');
  assert.ok(Math.abs(before-missed.act(distance)-missed.act('window.major.speed')*1.35*2.6)<1e-7);
  assert.ok(Math.abs(eta-missed.act('secondsToRelic(window.major)')-3)<1e-7);
  assert.equal(missed.act('window.phase.stage'),'recovery');
  assert.equal(missed.act('window.phase.speed'),1);
});

test('Boss phase Tyrant counts defeated guards only and applies Aegis to direct and splash damage',()=>{
  const g=bossEncounter(35,3);
  g.act(`Object.assign(enemies[3],{x:relicBase.x,y:relicBase.y,pathIndex:path.length-1});
    updateEnemies(.01);enemies[2].hp=0;collectDefeatedEnemies();collectDefeatedEnemies()`);
  assert.equal(g.act('enemies.length'),2);
  assert.equal(g.act('window.phase.progress'),.5);
  g.act('enemies[1].hp=0;collectDefeatedEnemies();updateEnemies(3.99)');
  assert.equal(g.act('window.phase.name'),'Exposed');
  assert.equal(g.act('healthDamageAfterArmor(window.major,100)'),90);
  const missed=bossEncounter(35,1);
  missed.act('updateEnemies(4)');
  assert.equal(missed.act('window.phase.name'),'Aegis');
  assert.equal(missed.act('healthDamageAfterArmor(window.major,100)'),56.25);
  missed.act(`Object.assign(enemies[1],{x:window.major.x,y:window.major.y});
    damageEnemy(enemies[1],100,0,30)`);
  assert.equal(missed.act('window.major.maxHp-window.major.hp'),56.25*.45);
  missed.act('updateEnemies(3)');
  assert.equal(missed.act('healthDamageAfterArmor(window.major,100)'),75);
});

test('Boss phase Ambush lands on the Tyrant on the lower road and only counts time in the circle',()=>{
  const g=bossEncounter(35,1,'twinroot-grove');
  assert.equal(g.act('window.major.routeId'),1);
  assert.ok(Number.isFinite(g.act('window.phase.heading')));
  g.read('window.emit("keydown",{key:"z"})');
  assert.equal(g.act('orderEffect(window.major)'),'ambush');
  g.act('updateEnemies(.75)');
  assert.equal(g.act('window.phase.progress'),.5);
  g.nodes.get('#ambushButton').emit('click');
  assert.equal(g.act('fireOrder.padIndex'),0);
  g.act('issueOrder({zone:{x:1000,y:1000}});updateEnemies(.5)');
  assert.equal(g.act('window.phase.progress'),.5);
  g.act('enemies[1].hp=0;collectDefeatedEnemies();updateEnemies(2.75)');
  assert.equal(g.act('window.phase.name'),'Exposed');
  g.act('openMapMenu()');
  assert.equal(g.act('enemies.length'),0);
  assert.equal(g.act('fireOrder'),null);
});

test('Boss phase Sovereign has two independent seals, partial protection and bounded failure',()=>{
  for(const [focus,ambush,name,speed,damage,stacks] of [
    [true,true,'Crown broken',.8,1.2,0],
    [false,true,'Partial',1,1,1],
    [true,false,'Partial',1,1,1],
    [false,false,'Surge',1.16,.84,2],
  ]) {
    const g=bossEncounter(50,1);
    if(focus) g.nodes.get('#focusButton').emit('click');
    g.act('for(let i=0;i<105;i++)updateEnemies(1/30)');
    assert.equal(g.act('window.phase.command'),'ambush');
    assert.equal(g.act('window.phase.progress'),0);
    assert.equal(g.act('window.phase.stacks'),focus ? 0 : 1);
    if(ambush) g.nodes.get('#ambushButton').emit('click');
    g.act('for(let i=0;i<105;i++)updateEnemies(1/30)');
    const phase=g.act('window.phase');
    assert.equal(phase.name,name);
    assert.equal(phase.stacks,stacks);
    assert.equal(phase.speed,speed);
    assert.equal(phase.damage,damage);
    assert.equal(phase.success,stacks===0);
    g.act('updateEnemies(7)');
    assert.equal(phase.cycle,2);
    assert.equal(phase.command,'focus');
    assert.equal(phase.assisted,false);
    assert.equal(phase.speed,1);
    assert.equal(phase.damage,1);
  }
});

test('Major bosses have fixed guard rosters and spaced, disclosed entrances',()=>{
  const g=towerGame();
  for(const [wave,kind,guards] of [[20,'warboss',['brute','brute','goblin','goblin']],[35,'tyrant',['shieldbearer','shieldbearer','specter','specter']],[50,'sovereign',['shieldbearer','shieldbearer','brute','specter','specter','specter']]]){
    const p=JSON.parse(g.act(`JSON.stringify(wavePlans[${wave-1}])`));
    assert.equal(p.majorBoss,kind);assert.equal(p.bossIndex,Math.floor(p.count/2));assert.deepEqual(p.escort,guards);
    assert.equal(g.act(`arrivalDelay(wavePlans[${wave-1}],${p.bossIndex})`),2);
    for(let n=1;n<=guards.length;n++)assert.equal(g.act(`arrivalDelay(wavePlans[${wave-1}],${p.bossIndex+n})`),1.1);
    assert.match(g.act(`waveBrief(wavePlans[${wave-1}])`),/Ballista.*Alchemist on Strong.*First for guards and leaks.*No reinforcements/);
  }
  assert.equal(g.act('arrivalDelay(wavePlans[0],3)'),g.act('wavePlans[0].interval'));
});

test('Strong targeting focuses maximum health in range; First protects against advanced enemies',()=>{
  const g=towerGame();g.act('state.shards=1000;selectTower("ballista");buildOrUpgrade(pads[0]);enemies.push({x:240,y:260,hp:50,maxHp:100,pathIndex:4,kind:"goblin"},{x:250,y:260,hp:10,maxHp:5000,pathIndex:1,kind:"tyrant",boss:true},{x:1200,y:700,hp:99999,maxHp:99999,pathIndex:6,kind:"sovereign",boss:true})');
  assert.equal(g.act('targetFor(towers[0])===enemies[0]'),true);
  g.nodes.get('#targetModeButton').emit('click');assert.equal(g.act('targetFor(towers[0])===enemies[1]'),true);
  g.act('beginMove();buildOrUpgrade(pads[1])');assert.equal(g.act('towers[0].targetMode'),'strong');
  for(let i=0;i<3;i++)g.nodes.get('#targetModeButton').emit('click');assert.equal(g.act('towers[0].targetMode'),'first');
  g.act('selectTower("druid");buildOrUpgrade(pads[2])');assert.equal(g.nodes.get('#targetModeButton').disabled,true);
  g.nodes.get('#targetModeButton').emit('click');assert.equal(g.act('towers[1].targetMode'),'first');
});

test('Last and Close targeting use road progress and tower distance with stable ties and range filtering',()=>{
  const g=towerGame();g.act(`buildOrUpgrade(pads[0]);const t=towers[0];t.range=300;enemies.push(
    {x:t.x+80,y:t.y,hp:20,maxHp:100,pathIndex:5},
    {x:t.x+100,y:t.y,hp:20,maxHp:100,pathIndex:1},
    {x:t.x+20,y:t.y,hp:20,maxHp:100,pathIndex:3},
    {x:t.x+20,y:t.y,hp:0,maxHp:9999,pathIndex:0},
    {x:t.x+301,y:t.y,hp:20,maxHp:9999,pathIndex:0})`);
  g.act('towers[0].targetMode="last"');assert.equal(g.act('targetFor(towers[0])===enemies[1]'),true);
  g.act('towers[0].targetMode="close"');assert.equal(g.act('targetFor(towers[0])===enemies[2]'),true);
  g.act('enemies[1].x=towers[0].x+20');assert.equal(g.act('targetFor(towers[0])===enemies[2]'),true);
  g.act('enemies[1].pathIndex=3');assert.equal(g.act('targetFor(towers[0])===enemies[1]'),true);
  g.act('enemies[0].hp=0;enemies[1].hp=0;enemies[2].hp=0');assert.equal(g.act('targetFor(towers[0])'),null);
});

test('Target modes cycle with contextual hints, preserve combat cooldowns and respect pause and move guards',()=>{
  const g=towerGame();g.act('buildOrUpgrade(pads[0]);startWave();towers[0].cooldown=.5');
  for(const [mode,next] of [['strong','Last'],['last','Close'],['close','First'],['first','Strong']]) {
    g.nodes.get('#targetModeButton').emit('click');assert.equal(g.act('towers[0].targetMode'),mode);
    assert.match(g.nodes.get('#targetModeHint').textContent,new RegExp('Tap for '+next));
    assert.equal(g.act('towers[0].cooldown'),.5);
  }
  g.read('window.EmeraldArcade.isPaused=()=>true');g.nodes.get('#targetModeButton').emit('click');assert.equal(g.act('towers[0].targetMode'),'first');
  g.read('window.EmeraldArcade.isPaused=()=>false');g.act('state.waveActive=false;beginMove()');g.nodes.get('#targetModeButton').emit('click');assert.equal(g.act('towers[0].targetMode'),'first');
});

test('Last and Close targeting survive upgrades, moving and checkpoint resume; unknown modes are rejected',()=>{
  for(const mode of ['last','close']) {
    const g=towerGame();g.act(`state.shards=1000;buildOrUpgrade(pads[0]);towers[0].targetMode="${mode}";upgradeSelected("utility");beginMove();buildOrUpgrade(pads[1]);saveBuildCheckpoint()`);
    const h=checkpointGame(g.saves);h.nodes.get('#resumeDefenseButton').emit('click');
    assert.equal(h.act('towers[0].targetMode'),mode);assert.equal(h.act('towers[0].pad===pads[1]'),true);
    assert.equal(h.act('towers[0].tiers.utility'),1);
    const store=require('../pepe-tower-checkpoint.js');const saved=JSON.parse(g.saves.get(store.KEY));saved.towers[0].targetMode='random';
    assert.equal(store.decode(JSON.stringify(saved),['pepe']),null);
  }
});

test('Boss health and guard counter track the actual fixed wave queue without phantom reinforcements',()=>{
  const g=towerGame();g.act('state.wave=50;startWave();state.spawnLeft=state.waveSpawnTotal-currentWavePlan().bossIndex;spawnEnemy();state.spawnLeft--;updateHud()');
  assert.equal(g.nodes.get('#bossHealth').hidden,false);assert.match(g.nodes.get('#bossHealthLabel').textContent,/Relic Sovereign.*6 guards/);
  const hp=g.act('enemies.find(e=>e.kind==="sovereign").hp');assert.ok(hp>40000&&hp<45000);
  assert.equal(g.nodes.get('#bossHealthBar').value,hp);
  g.act('spawnEnemy();state.spawnLeft--;updateHud()');assert.equal(g.act('enemies.filter(e=>e.isEscort).length'),1);
  assert.match(g.nodes.get('#bossHealthLabel').textContent,/6 guards/);
  g.act('enemies.find(e=>e.isEscort).hp=0;collectDefeatedEnemies();updateHud()');assert.match(g.nodes.get('#bossHealthLabel').textContent,/5 guards/);
  g.act('state.spawnLeft=0;enemies.length=0;updateHud()');assert.equal(g.nodes.get('#bossHealth').hidden,true);
});

test('Every wave gets deterministic spacing within a bounded train budget and fixed boss gaps',()=>{
  const g=towerGame();
  const results=JSON.parse(g.act(`JSON.stringify(wavePlans.map(plan=>{
    let before=0,after=0;for(let i=1;i<plan.count;i++){
      const fixed=plan.majorBoss&&i>=plan.bossIndex&&i<=plan.bossIndex+plan.escort.length+1;
      const base=fixed?(i===plan.bossIndex?2:1.1):plan.interval;
      const delay=arrivalDelay(plan,i);if(delay<base-1e-9||!Number.isFinite(delay))throw Error('Bad spacing');
      if(fixed&&delay!==base)throw Error('Guard cadence changed');before+=base;after+=delay;
    }return {wave:plan.wave,before,after};}))`));
  assert.equal(results.length,50);
  for(const result of results){assert.ok(result.after>result.before);assert.ok(result.after<=result.before*1.25+1e-8);}
  assert.ok(g.act('arrivalDelay(wavePlans[27],3)>=wavePlans[27].interval'));
});

test('Wave spawn timing stays stable across frame rates and never dumps a catch-up burst',()=>{
  for(const wave of [1,10,28,35,50]){
    const profiles=[];
    for(const hz of [30,60]){
      const g=towerGame();const profile=JSON.parse(g.act(`(()=>{
        let elapsed=0;const stamps=[],spawnBefore=spawnEnemy;spawnEnemy=()=>{stamps.push(elapsed);spawnBefore();};state.wave=${wave};startWave();
        const plan=currentWavePlan();while(state.spawnLeft>0&&elapsed<200){elapsed+=1/${hz};updateWave(1/${hz});}
        return JSON.stringify({stamps,count:plan.count,expected:Array.from({length:plan.count-1},(_,i)=>arrivalDelay(plan,i+1)).reduce((a,b)=>a+b,0)});
      })()`));
      assert.equal(profile.stamps.length,profile.count);assert.ok(Math.abs(profile.stamps.at(-1)-profile.expected)<1/hz+1e-7);profiles.push(profile);
    }
    for(let i=0;i<profiles[0].count;i++)assert.ok(Math.abs(profiles[0].stamps[i]-profiles[1].stamps[i])<1/30+1e-7);
  }
  const g=towerGame();g.act('startWave();updateWave(5)');assert.equal(g.act('enemies.length'),2);assert.ok(g.act('state.spawnTimer>0'));
});

test('Compact ordinary art leaves boss size, collision radii and armored damage intact',()=>{
  const g=towerGame();g.act('enemies.push({...enemyTypes.brute,kind:"brute",x:100,y:100,hp:100,maxHp:100,hitFlash:0},{...enemyTypes.sovereign,kind:"sovereign",x:300,y:100,hp:100,maxHp:100,hitFlash:0});for(const k of ["brute","sovereign"]){enemySprites[k].complete=true;enemySprites[k].naturalWidth=512;}drawEnemies();damageEnemy(enemies[0],20,0,0)');
  const images=g.drawingCalls.filter(c=>c.method==='drawImage');assert.equal(images[0].args[3],68);assert.equal(images[1].args[3],156);
  assert.equal(g.act('enemies[0].radius'),23);assert.equal(g.act('enemies[1].radius'),42);assert.equal(g.act('enemies[0].hp'),84);
});

function checkpointGame(savedValues, legacyFixtures=true) {
  const g=game('pepe-tower-defense.js',savedValues,legacyFixtures);
  g.act=expression=>g.read(`window.__towerRead(${JSON.stringify(expression)})`);
  return g;
}

test('Build checkpoints restore both heroes, tower paths, refunds and targeting without rewards or mastery replay',()=>{
  const g=towerGame();g.act(`state.shards=100000;state.score=123456;state.wave=35;state.vault=67;
    for(const [i,type]of ['hero','hero','ballista','druid','alchemist','shard','relic','mage','archer'].entries()){
      selectTower(type);buildOrUpgrade(pads[i]);for(let n=0;n<3;n++)upgradeSelected('power');for(let n=0;n<2;n++)upgradeSelected('special');
    }state.heroNovaCooldowns=[9,16];for(const t of towers){t.cooldown=.37;t.aimAngle=-1;t.combatDamage=123.5+10*pads.indexOf(t.pad);t.combatKills=pads.indexOf(t.pad);if(t.type!=='druid')t.targetMode='strong';}saveBuildCheckpoint();`);
  const before=g.act('JSON.stringify(readBuildCheckpoint())'),stats=g.act('JSON.stringify(towers.map(t=>[t.damage,t.range,t.rate,t.invested,t.heroSlot,t.targetMode]))');
  const mastery=g.saves.get('pepe-tower-defense-mastery-v1');const h=checkpointGame(g.saves);
  assert.equal(h.nodes.get('#resumeDefenseButton').hidden,false);assert.match(h.nodes.get('#resumeDefenseButton').textContent,/35/);
  h.nodes.get('#resumeDefenseButton').emit('click');
  assert.equal(h.act('JSON.stringify(readBuildCheckpoint())'),before);assert.equal(h.act('JSON.stringify(towers.map(t=>[t.damage,t.range,t.rate,t.invested,t.heroSlot,t.targetMode]))'),stats);
  assert.equal(h.act('state.playing&&!state.waveActive&&enemies.length===0&&thornPatches.length===0&&shots.length===0'),true);
  assert.equal(h.act('JSON.stringify(state.heroNovaCooldowns)'),'[9,16]');assert.equal(h.records.length,0);assert.equal(g.saves.get('pepe-tower-defense-mastery-v1'),mastery);
  assert.equal(h.pending(),1);
});

test('Mid-wave refresh rolls back only to the pre-wave build phase, without duplicating earnings or traps',()=>{
  const g=towerGame();g.act('selectTower("druid");buildOrUpgrade(pads[0]);state.heroNovaCooldowns=[12,7];startWave()');const before=g.act('JSON.stringify(readBuildCheckpoint())');
  g.act('state.shards=1000;state.score=9000;state.vault=3;state.heroNovaCooldowns=[0,0];plantThorns(towers[0]);upgradeSelected("power");saveBuildCheckpoint()');g.read('window.emit("pagehide")');
  assert.equal(g.act('JSON.stringify(readBuildCheckpoint())'),before);
  const h=checkpointGame(g.saves);h.nodes.get('#resumeDefenseButton').emit('click');
  assert.equal(h.act('state.wave'),1);assert.equal(h.act('state.shards'),25);assert.equal(h.act('state.vault'),100);assert.equal(h.act('state.score'),0);
  assert.equal(h.act('towers[0].tiers.power'),0);assert.equal(h.act('thornPatches.length'),0);assert.equal(h.act('JSON.stringify(state.heroNovaCooldowns)'),'[12,7]');assert.equal(h.records.length,0);
});

test('Build-break moves, sales and wave-clear rewards persist once, while completed defenses discard checkpoints',()=>{
  const g=towerGame();g.act('selectTower("pepe");buildOrUpgrade(pads[0]);beginMove();buildOrUpgrade(pads[1])');
  assert.equal(g.act('readBuildCheckpoint().towers[0].pad'),1);g.act('sellSelected()');assert.equal(g.act('readBuildCheckpoint().towers.length'),0);assert.equal(g.act('readBuildCheckpoint().shards'),157);
  g.act('state.wave=10;state.shards=100;state.waveActive=true;state.spawnLeft=0;enemies.length=0;updateWave(0);updateWave(0)');
  assert.equal(g.act('readBuildCheckpoint().wave'),11);assert.equal(g.act('readBuildCheckpoint().shards'),275);assert.equal(g.act('state.score'),1500);
  g.act('endGame("Finished");endGame("Duplicate")');assert.equal(g.act('readBuildCheckpoint()'),null);assert.equal(g.records.length,1);
  const h=checkpointGame(g.saves);assert.equal(h.nodes.get('#resumeDefenseButton').hidden,true);
});

test('Checkpoint validation rejects corrupt, impossible and duplicate layouts; blocked saving does not stop play',()=>{
  const store=require('../pepe-tower-checkpoint.js'),types=['pepe','hero','ballista','druid'];
  const base={version:1,wave:2,score:100,shards:180,vault:90,selectedTower:'pepe',heroNovaCooldowns:[0,0],towers:[{type:'pepe',pad:0,heroSlot:null,tiers:{power:0,special:0,utility:0},targetMode:'first',cooldown:0,aimAngle:0}]};
  for(const mutate of [v=>v.wave=51,v=>v.vault=0,v=>v.shards=-1,v=>v.heroNovaCooldowns=[21,0],v=>v.towers.push({...v.towers[0]}),v=>v.towers[0].tiers={power:5,special:3,utility:0},v=>v.towers[0].tiers={power:1,special:1,utility:1},v=>v.towers[0].type='unknown',v=>v.towers[0].combatDamage=-1,v=>v.towers[0].combatKills=1.5,v=>v.towers[0].pad=9,v=>v.towers[0].heroSlot=0,v=>{v.towers=[0,1].map(pad=>({...v.towers[0],pad,type:'hero',heroSlot:0}));}]){
    const v=JSON.parse(JSON.stringify(base));mutate(v);assert.equal(store.decode(JSON.stringify(v),types),null);
  }
  for(const raw of ['{','null','[]','x'.repeat(17000)])assert.equal(store.decode(raw,types),null);
  const valid=store.decode(JSON.stringify(base),types);assert.ok(valid);assert.equal(valid.towers[0].combatDamage,0);assert.equal(valid.towers[0].combatKills,0);assert.notEqual(valid.towers[0].tiers,base.towers[0].tiers);
  const h=checkpointGame(new Map([[store.KEY,'corrupt']]));assert.equal(h.nodes.get('#resumeDefenseButton').hidden,true);
  h.read('localStorage.setItem=()=>{throw new Error("storage blocked")}');h.start();h.act('buildOrUpgrade(pads[0])');
  assert.equal(h.act('state.playing&&towers.length===1'),true);assert.match(h.nodes.get('#checkpointHint').textContent,/unavailable/);
});

test('Two-times wave speed produces the same combat state as matching normal-speed substeps',()=>{
  const setup=()=>{const g=towerGame();g.act('state.wave=10;state.shards=10000;selectTower("druid");buildOrUpgrade(pads[0]);selectTower("ballista");buildOrUpgrade(pads[2]);upgradeSelected("power");upgradeSelected("power");upgradeSelected("power");selectTower("hero");buildOrUpgrade(pads[4]);startWave()');g.frame(0);return g;};
  const normal=setup(),fast=setup();fast.nodes.get('#speedButton').emit('click');
  for(let n=1;n<=800;n++)normal.frame(n*25);for(let n=1;n<=400;n++)fast.frame(n*25);
  const snapshot='JSON.stringify({wave:state.wave,hp:state.vault,shards:state.shards,score:state.score,left:state.spawnLeft,timer:state.spawnTimer,nova:state.heroNovaCooldowns,report:lastWaveReport,metrics:waveMetrics,enemies:enemies.map(e=>[e.kind,e.x,e.y,e.hp,e.pathIndex,e.slowTimer,e.acidTimer]),towers:towers.map(t=>[t.cooldown,t.damage,t.aimAngle,t.combatDamage,t.combatKills]),traps:thornPatches.map(p=>[p.x,p.y,p.charges,p.life])})';
  assert.equal(fast.act(snapshot),normal.act(snapshot));assert.equal(fast.act('combatSpeed'),2);assert.equal(fast.pending(),1);
});

test('Fast mode leaves build breaks at normal speed, respects pause, and resumes at one-times speed',()=>{
  const g=towerGame();g.nodes.get('#speedButton').emit('click');g.act('state.heroNovaCooldowns=[10,10];advanceDefense(.025)');
  assert.equal(g.act('state.heroNovaCooldowns[0]'),9.975);g.act('startWave()');const before=g.act('JSON.stringify([enemies[0].x,state.heroNovaCooldowns,state.spawnTimer])');
  g.read('window.EmeraldArcade.isPaused=()=>true');g.nodes.get('#speedButton').emit('click');g.act('advanceDefense(.025)');
  assert.equal(g.act('combatSpeed'),2);assert.equal(g.act('JSON.stringify([enemies[0].x,state.heroNovaCooldowns,state.spawnTimer])'),before);
  const h=checkpointGame(g.saves);h.nodes.get('#resumeDefenseButton').emit('click');assert.equal(h.act('combatSpeed'),1);assert.equal(h.nodes.get('#speedButton').textContent,'Speed 1×');
});

test('Fast mode stops at wave-clear and fatal-breach boundaries without duplicate rewards',()=>{
  const g=towerGame();g.nodes.get('#speedButton').emit('click');g.act('startWave();enemies.length=0;state.spawnLeft=0;state.heroNovaCooldowns=[10,10];advanceDefense(.025)');
  assert.equal(g.act('state.wave'),2);assert.equal(g.act('state.shards'),247);assert.equal(g.act('state.waveActive'),false);assert.equal(g.act('state.heroNovaCooldowns[0]'),9.975);assert.equal(g.act('readBuildCheckpoint().wave'),2);assert.equal(g.records.length,0);
  const h=towerGame();h.nodes.get('#speedButton').emit('click');h.act('startWave();enemies.length=0;state.vault=1;enemies.push({...enemyTypes.sovereign,kind:"sovereign",x:relicBase.x,y:relicBase.y,pathIndex:path.length-1,hp:100,maxHp:100,slowTimer:0,spin:0,hitFlash:0});advanceDefense(.025)');
  assert.equal(h.act('state.vault'),0);assert.equal(h.records.length,1);assert.equal(h.act('readBuildCheckpoint()'),null);assert.equal(h.nodes.get('#speedButton').disabled,true);
});

test('Manage inspector skips hidden frame refresh and catches up when opened', () => {
  const g = towerGame();
  g.act('buildOrUpgrade(pads[0]);buildOrUpgrade(pads[0])');
  const record = g.nodes.get('#towerCombatRecord');
  assert.match(record.textContent, /Total: 0 damage/);

  g.nodes.get('commandTab:build').emit('click');
  assert.equal(g.nodes.get('#manageView').hidden, true);
  g.act('towers[0].combatDamage=15;advanceDefense(.025)');
  assert.match(record.textContent, /Total: 0 damage/);

  g.nodes.get('commandTab:manage').emit('click');
  assert.equal(g.nodes.get('#manageView').hidden, false);
  assert.match(record.textContent, /Total: 15 damage/);
  g.act('towers[0].combatDamage=20;advanceDefense(.025)');
  assert.match(record.textContent, /Total: 20 damage/);
});

test('Combat records count post-armor health removed and credit a lethal hit only once',()=>{
  const g=towerGame();g.act('state.shards=10000;selectTower("ballista");buildOrUpgrade(pads[0]);selectTower("hero");buildOrUpgrade(pads[8]);enemies.push({...enemyTypes.shieldbearer,kind:"shieldbearer",x:330,y:260,hp:100,maxHp:100,pathIndex:1,slowTimer:0,hitFlash:0});damageEnemy(enemies[0],100,0,0,.5,towers[0])');
  assert.equal(g.act('towers[0].combatDamage'),80);assert.equal(g.act('towers[0].combatKills'),0);
  g.act('damageEnemy(enemies[0],100,0,0,.5,towers[0]);damageEnemy(enemies[0],100,0,0,0,towers[1]);collectDefeatedEnemies();collectDefeatedEnemies();updateHud()');
  assert.equal(g.act('towers[0].combatDamage'),100);assert.equal(g.act('towers[0].combatKills'),1);assert.equal(g.act('towers[1].combatDamage'),0);assert.equal(g.act('towers[1].combatKills'),0);
  assert.equal(g.act('state.shards'),9453);assert.equal(g.act('enemies.length'),0);
  g.act('towers[0].combatDamage=248.99999999999997;buildOrUpgrade(pads[0])');assert.equal(g.nodes.get('#towerCombatRecord').textContent,'Total: 249 damage · 1 defeat');
});

test('Splash records include nearby health removed without counting overkill, dead foes or out-of-range foes',()=>{
  const g=towerGame();g.act('state.shards=1000;selectTower("relic");buildOrUpgrade(pads[0]);enemies.push(...[[230,15,.2],[240,10,.4],[245,0,0],[500,30,0]].map(([x,hp,armor])=>({x,y:260,hp,maxHp:100,armor,radius:10,pathIndex:1,kind:"grunt",reward:1})));damageEnemy(enemies[0],100,0,50,0,towers[0])');
  assert.equal(g.act('towers[0].combatDamage'),25);assert.equal(g.act('towers[0].combatKills'),2);assert.equal(g.act('enemies[3].hp'),30);
});

test('Real line shots, chain hits, volleys and piercing arrows all report their actual damage',()=>{
  for(const type of ['ballista','pepe','mage','archer']){
    const g=towerGame();g.act(`state.shards=10000;selectTower("${type}");buildOrUpgrade(pads[0]);for(let i=0;i<3;i++)upgradeSelected('power');enemies.push(...[330,350].map(x=>({...enemyTypes.grunt,kind:'grunt',x,y:260,hp:1000,maxHp:1000,pathIndex:1,slowTimer:0,hitFlash:0})));updateTowers(.01)`);
    const actual=g.act('2000-enemies.reduce((sum,e)=>sum+e.hp,0)');assert.ok(actual>g.act('towers[0].damage'));
    assert.ok(Math.abs(g.act('towers[0].combatDamage')-actual)<1e-8);assert.equal(g.act('towers[0].combatKills'),0);
  }
});

test('Thorn records belong to their planter and survive moves, upgrades and checkpoint restoration',()=>{
  const g=towerGame();g.act('state.shards=1000;selectTower("druid");buildOrUpgrade(pads[0]);state.waveActive=true;plantThorns(towers[0]);const p=thornPatches[0];enemies.push({...enemyTypes.grunt,kind:"grunt",x:p.x,y:p.y,hp:7,maxHp:7});thornContact(enemies[0],p.x,p.y,p.x,p.y);thornContact(enemies[0],p.x,p.y,p.x,p.y);collectDefeatedEnemies();state.waveActive=false;upgradeSelected("power");beginMove();buildOrUpgrade(pads[1])');
  assert.equal(g.act('towers[0].combatDamage'),7);assert.equal(g.act('towers[0].combatKills'),1);
  g.act('startWave();plantThorns(towers[0]);const fresh=thornPatches[0];enemies.push({...enemyTypes.grunt,kind:"grunt",x:fresh.x,y:fresh.y,hp:3,maxHp:3});thornContact(enemies.at(-1),fresh.x,fresh.y,fresh.x,fresh.y);collectDefeatedEnemies()');
  assert.equal(g.act('towers[0].combatDamage'),10);assert.equal(g.act('towers[0].combatKills'),2);
  const h=checkpointGame(g.saves);h.nodes.get('#resumeDefenseButton').emit('click');h.act('buildOrUpgrade(pads[1])');
  assert.equal(h.act('towers[0].combatDamage'),7);assert.equal(h.act('towers[0].combatKills'),1);assert.equal(h.nodes.get('#towerCombatRecord').textContent,'Total: 7 damage · 1 defeat');
  h.act('resetGame()');assert.equal(h.act('towers.length'),0);
});

test('Each Sunwarden owns its Nova record; support effects are not falsely counted as damage',()=>{
  const g=towerGame();g.act('state.shards=10000;selectTower("hero");buildOrUpgrade(pads[0]);buildOrUpgrade(pads[8]);selectTower("alchemist");buildOrUpgrade(pads[4]);state.waveActive=true;enemies.push(...[0,1].map((i)=>({...enemyTypes.grunt,kind:"grunt",x:towers[i].x+10,y:towers[i].y,hp:10+i*2,maxHp:10+i*2})));applyAcid(enemies[0],towers[2]);applySlow(enemies[0],.5,2);activateHeroNova(0)');
  assert.equal(g.act('towers[0].combatDamage'),10);assert.equal(g.act('towers[0].combatKills'),1);assert.equal(g.act('towers[1].combatDamage'),0);
  assert.equal(g.act('towers[2].combatDamage'),0);assert.equal(g.act('towers[2].combatKills'),0);
  g.act('activateHeroNova(1)');assert.equal(g.act('towers[1].combatDamage'),12);assert.equal(g.act('towers[1].combatKills'),1);assert.equal(g.act('JSON.stringify(state.heroNovaCooldowns)'),'[20,20]');
});

test('Wave recap counts defeats and breach types once, preserving existing rewards',()=>{
  const g=towerGame();g.act('startWave();enemies.length=0;state.spawnLeft=0;enemies.push({...enemyTypes.grunt,kind:"grunt",x:200,y:200,hp:0,maxHp:70},{...enemyTypes.shieldbearer,kind:"shieldbearer",x:relicBase.x,y:relicBase.y,pathIndex:path.length-1,hp:100,maxHp:100,speed:60,slowTimer:0,hitFlash:0,spin:0});collectDefeatedEnemies();collectDefeatedEnemies();updateEnemies(.025);updateWave(0);updateWave(0)');
  const report=JSON.parse(g.act('JSON.stringify(lastWaveReport)'));assert.deepEqual(report,{wave:1,cleared:true,defeated:1,leaks:{shieldbearer:1},hpLost:3});
  assert.equal(g.act('state.shards'),260);assert.equal(g.act('state.score'),894);assert.equal(g.act('state.wave'),2);assert.equal(g.act('reportUnread'),true);assert.match(g.nodes.get('#waveReportAdvice').textContent,/Alchemist.*Ballista/);
  g.nodes.get('commandTab:intel').emit('click');assert.equal(g.act('reportUnread'),false);
});

test('Fatal wave recap clamps actual relic health lost and includes uncollected defeated foes',()=>{
  const g=towerGame();g.act('startWave();state.vault=2;enemies.length=0;enemies.push({...enemyTypes.grunt,kind:"grunt",hp:0,maxHp:70,x:200,y:200},{...enemyTypes.sovereign,kind:"sovereign",x:relicBase.x,y:relicBase.y,pathIndex:path.length-1,hp:100,maxHp:100,slowTimer:0,hitFlash:0,spin:0});updateEnemies(.025);endGame("duplicate")');
  assert.equal(g.act('lastWaveReport.cleared'),false);assert.equal(g.act('lastWaveReport.hpLost'),2);assert.equal(g.act('lastWaveReport.defeated'),1);assert.equal(g.act('lastWaveReport.leaks.sovereign'),1);assert.match(g.nodes.get('#waveReportAdvice').textContent,/Strong targeting/);assert.equal(g.records.length,1);assert.equal(g.act('readBuildCheckpoint()'),null);
});

test('Wave recap persists through checkpoint resume while interrupted attempts preserve the previous recap',()=>{
  const g=towerGame();g.act('startWave();enemies.length=0;state.spawnLeft=0;updateWave(0)');const expected=g.act('JSON.stringify(lastWaveReport)');
  g.act('startWave();enemies.length=0;enemies.push({...enemyTypes.specter,kind:"specter",x:relicBase.x,y:relicBase.y,pathIndex:path.length-1,hp:100,maxHp:100,slowTimer:0,hitFlash:0,spin:0});updateEnemies(.025)');
  const h=checkpointGame(g.saves);h.nodes.get('#resumeDefenseButton').emit('click');assert.deepEqual(JSON.parse(h.act('JSON.stringify(lastWaveReport)')),JSON.parse(expected));assert.equal(h.act('state.wave'),2);assert.equal(h.act('state.vault'),100);assert.equal(h.act('waveMetrics'),null);assert.equal(h.nodes.get('#waveReport').hidden,false);
  h.act('resetGame()');assert.equal(h.act('lastWaveReport'),null);assert.equal(h.nodes.get('#waveReport').hidden,true);
});

test('Recap validation rejects unknown foes and impossible counts; coaching remains tied to observed leaks',()=>{
  const g=towerGame(),base=JSON.parse(g.act('JSON.stringify(readBuildCheckpoint())')),store=require('../pepe-tower-checkpoint.js'),types=['pepe','hero','ballista','druid'],kinds=['grunt','specter','shieldbearer','sovereign'];
  base.lastWaveReport={wave:1,cleared:true,defeated:2,leaks:{grunt:1},hpLost:1};assert.ok(store.decode(JSON.stringify(base),types,kinds));
  for(const mutate of [v=>v.leaks={unknown:1},v=>v.leaks={grunt:-1},v=>v.hpLost=101,v=>v.defeated=88,v=>v.cleared='yes',v=>v.wave=51]){const copy=JSON.parse(JSON.stringify(base));mutate(copy.lastWaveReport);assert.equal(store.decode(JSON.stringify(copy),types,kinds),null);}
  assert.match(g.act('waveAdvice({cleared:true,leaks:{}})'),/Clean defense/);assert.match(g.act('waveAdvice({cleared:true,leaks:{specter:1}})'),/Specters resist slows/);assert.match(g.act('waveAdvice({cleared:true,leaks:{runner:1}})'),/Fast foes/);
});

test('Arrival forecast follows every authored queue and lane without changing combat or saves',()=>{
  for(const map of require('../pepe-tower-maps.js').maps){
    const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();
    const before=g.act('JSON.stringify([state,enemies,towers])');const saves=JSON.stringify([...g.saves]);
    assert.equal(g.act(`wavePlans.every(plan=>{state.wave=plan.wave;state.waveActive=false;const opening=arrivalForecast();if(opening.rows[0].eta!==0||opening.queued!==plan.count)return false;
      state.waveActive=true;state.waveSpawnTotal=plan.count;
      for(let i=0;i<plan.count;i++){state.spawnLeft=plan.count-i;state.spawnTimer=.37;const f=arrivalForecast();const row=f.rows[0];if(row.index!==i||row.kind!==plan.kinds[i]||row.routeId!==mapCatalog.routeFor(activeMap,plan,i)||row.eta!==.37)return false;
        if(f.rows.length>1&&Math.abs(f.rows[1].eta-(.37+arrivalDelay(plan,i+1)))>1e-9)return false;
      }return true;})`),true,map.id);
    g.act(`Object.assign(state,JSON.parse(${JSON.stringify(before)})[0]);arrivalForecast();updateArrivalForecast()`);
    assert.equal(g.act('JSON.stringify([state,enemies,towers])'),before);
    assert.equal(JSON.stringify([...g.saves]),saves);assert.equal(g.records.length,0);
  }
});

test('Arrival forecast scales ETA with speed, keeps boss guards together, and reports resolved arrivals',()=>{
  const g=checkpointGame();g.act('chooseBattleground("twinroot-grove")');g.start();
  for(const [wave,lane] of [[20,0],[35,1],[50,0]]){
    g.act(`state.wave=${wave};state.waveActive=false;combatSpeed=1`);
    const eta=g.act('arrivalForecast().boss.eta');assert.ok(eta>0);
    g.act('combatSpeed=2');assert.equal(g.act('arrivalForecast().boss.eta'),eta/2);
    g.act('startWave();state.spawnLeft=state.waveSpawnTotal-currentWavePlan().bossIndex;state.spawnTimer=2;setCommandView("intel");updateHud()');
    assert.equal(g.act('arrivalForecast().boss.eta'),1);assert.equal(g.act('arrivalForecast().boss.routeId'),lane);
    assert.equal(g.act('arrivalForecast().rows.slice(1).every(row=>row.guard&&row.routeId===arrivalForecast().boss.routeId)'),true);
    assert.match(g.nodes.get('#bossHealthLabel').textContent,/in ~1.0s/);
    g.act('state.waveActive=false');
  }
  g.act('state.spawnLeft=0;state.waveActive=true;enemies.length=0;updateHud()');
  assert.equal(g.act('arrivalForecast().boss'),null);assert.match(g.nodes.get('#arrivalQueue').innerHTML,/All arrivals have entered/);
  assert.equal(g.nodes.get('#arrivalProgress').value,g.act('currentWavePlan().count'));
  g.read('window.EmeraldArcade.isPaused=()=>true');g.act('updateHud()');assert.match(g.nodes.get('#arrivalHint').textContent,/Paused/);
  g.act('state.playing=false;updateHud()');assert.equal(g.nodes.get('#arrivalPanel').hidden,true);
});

test('Relic approach reads road distance across all maps and lanes without mutating combat',()=>{
  for(const map of [...require('../pepe-tower-maps.js').maps,require('../pepe-tower-maps.js').legacy]){
    const g=checkpointGame();g.act(`applyMap(mapCatalog.get('${map.id}',${map.version}));resetGame();startWave();enemies.length=0`);
    g.act(`activeMap.routes.forEach((route,routeId)=>{const end=route.at(-1);enemies.push({kind:'shieldbearer',hp:100,breachDamage:3,routeId,pathIndex:route.length-1,x:end.x,y:end.y});
      enemies.push({kind:'grunt',hp:0,breachDamage:1,routeId,pathIndex:route.length-1,x:end.x,y:end.y});
      enemies.push({kind:'sovereign',hp:100,breachDamage:10,routeId,pathIndex:1,x:end.x,y:end.y});});`);
    const before=g.act('JSON.stringify([state,enemies,towers])'),saved=JSON.stringify([...g.saves]);
    assert.equal(g.act('relicApproach().count'),map.routes.length);
    assert.equal(g.act('relicApproach().damage'),map.routes.length*3);
    assert.equal(g.act('relicApproach().lanes.every(n=>n===1)'),true);
    g.act('updateHud()');assert.equal(g.nodes.get('#relicStatus').dataset.threat,'near');
    assert.equal(g.act('JSON.stringify([state,enemies,towers])'),before);assert.equal(JSON.stringify([...g.saves]),saved);assert.equal(g.records.length,0);
    g.act('state.vault=3;updateHud()');assert.equal(g.nodes.get('#relicStatus').dataset.threat,'critical');
    assert.match(g.nodes.get('#relicThreatSummary').textContent,/if all breach/);
    if(map.routes.length>1)assert.match(g.nodes.get('#relicThreatSummary').textContent,/Upper: 1, lower: 1/);
  }
});

test('Relic approach boundary, defeat, pause, wave completion and map reset stay coherent',()=>{
  const g=towerGame();g.act(`startWave();enemies.length=0;const end=path.at(-1);enemies.push({kind:'boss',hp:100,pathIndex:path.length-1,x:end.x-180,y:end.y});`);
  assert.equal(g.act('relicApproach().count'),1);assert.equal(g.act('relicApproach().damage'),4);
  g.act('enemies[0].x-=.01');assert.equal(g.act('relicApproach().count'),0);
  g.act('enemies[0].x+=.01;updateHud()');assert.equal(g.nodes.get('#vaultCaption').textContent,'HP \u00b7 1 near');
  g.read('window.EmeraldArcade.isPaused=()=>true');const before=g.act('JSON.stringify([state,enemies])');g.act('advanceDefense(.025);updateHud()');assert.equal(g.act('JSON.stringify([state,enemies])'),before);assert.equal(g.nodes.get('#relicStatus').dataset.threat,'near');
  g.act('enemies[0].hp=0;updateHud()');assert.equal(g.nodes.get('#relicStatus').dataset.threat,'clear');assert.equal(g.nodes.get('#vaultCaption').textContent,'relic HP');assert.equal(g.nodes.get('#relicThreatSummary').hidden,true);
  g.act('enemies[0].hp=100;state.waveActive=false;updateHud()');assert.equal(g.act('relicApproach().count'),0);
  g.act('state.waveActive=true;state.playing=false;updateHud()');assert.equal(g.act('relicApproach().count'),0);
  g.read('window.EmeraldArcade.isPaused=()=>false');g.act('resetGame();updateHud()');assert.equal(g.nodes.get('#relicStatus').dataset.threat,'clear');
});

test('Relic approach uses the exact breach damage deducted by actual movement',()=>{
  for(const kind of ['grunt','elite','boss','warboss','shieldbearer','tyrant','sovereign']){
    const g=towerGame();g.act(`startWave();enemies.length=0;const end=path.at(-1);enemies.push({...enemyTypes['${kind}'],kind:'${kind}',hp:100,pathIndex:path.length-1,x:end.x-1,y:end.y,slowTimer:0,acidTimer:0,spin:0});`);
    const damage=g.act('relicApproach().damage');g.act('updateEnemies(1);updateHud()');assert.equal(g.act('state.vault'),100-damage,kind);assert.equal(g.act('relicApproach().count'),0);
  }
});

if(process.env.TOWER_BALANCE_AUDIT) for(const map of require('../pepe-tower-maps.js').maps){
  for(const policy of JSON.parse(process.env.TOWER_BALANCE_POLICIES || '[{"strong":false,"nova":true},{"strong":true,"nova":true},{"strong":true,"nova":false}]')){
    test('Balance audit: '+map.id+' '+JSON.stringify(policy),t=>{
      const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();
      const {runTowerBalance}=require('./tower-balance-sim.cjs');
      const result=JSON.parse(g.act(`(${runTowerBalance.toString()})(${JSON.stringify(policy)})`));
      const folder=path.join(__dirname,'../releases/tower-balance-20261028-'+(process.env.TOWER_BALANCE_LABEL || 'baseline'));fs.mkdirSync(folder,{recursive:true});
      fs.writeFileSync(path.join(folder,`${map.id}-${policy.strong?'strong':'first'}-${policy.nova?'nova':'no-nova'}.json`),JSON.stringify(result,null,2));
      t.diagnostic(JSON.stringify({...result,waves:undefined}));assert.ok(result.minFunds>=0);
    });
  }
}

test('Map boss balance affects only Quarry majors and preserves counterplay, guards and rewards',()=>{
  const g=checkpointGame();g.start();
  const base=JSON.parse(g.act(`JSON.stringify([20,35,50].map(wave=>{state.wave=wave;applyMap(mapCatalog.get('courtyard'));const p=currentWavePlan();return {wave,boss:enemyStartingStats(p.majorBoss,p),guard:enemyStartingStats(p.escort[0],p),minor:enemyStartingStats('boss',p),count:p.count,kinds:p.kinds,gaps:p.kinds.map((_,i)=>arrivalDelay(p,i))};}))`));
  g.act('applyMap(mapCatalog.get("sunscar-quarry"))');
  for(const prior of base){
    const after=JSON.parse(g.act(`state.wave=${prior.wave};JSON.stringify({boss:enemyStartingStats(currentWavePlan().majorBoss,currentWavePlan()),guard:enemyStartingStats(currentWavePlan().escort[0],currentWavePlan()),minor:enemyStartingStats('boss',currentWavePlan()),count:currentWavePlan().count,kinds:currentWavePlan().kinds,gaps:currentWavePlan().kinds.map((_,i)=>arrivalDelay(currentWavePlan(),i))})`));
    assert.ok(Math.abs(after.boss.hp-prior.boss.hp*1.25)<=1);
    for(const key of ['armor','slowResistance','speed','breachDamage','reward'])assert.equal(after.boss[key],prior.boss[key]);
    assert.deepEqual(after.guard,prior.guard);assert.deepEqual(after.minor,prior.minor);assert.equal(after.count,prior.count);assert.deepEqual(after.kinds,prior.kinds);assert.deepEqual(after.gaps,prior.gaps);
    assert.match(g.act('waveBrief(currentWavePlan())'),/25% extra health/);
  }
  g.act('applyMap(mapCatalog.legacy);state.wave=50');assert.deepEqual(JSON.parse(g.act('JSON.stringify(enemyStartingStats("sovereign",currentWavePlan()))')),base[2].boss);
});

test('Every map exposes its planning advice through selection and checkpoint resume',()=>{
  const g=checkpointGame();
  for(const map of require('../pepe-tower-maps.js').maps){
    g.act(`chooseBattleground('${map.id}')`);g.start();assert.equal(g.nodes.get('#mapPlanText').textContent,map.tactics);
    g.act('buildOrUpgrade(pads[0]);openMapMenu()');g.nodes.get('#resumeDefenseButton').emit('click');assert.equal(g.nodes.get('#mapPlanText').textContent,map.tactics);
    g.act('openMapMenu()');
  }
  g.act('applyMap(mapCatalog.legacy);updateHud()');assert.match(g.nodes.get('#mapPlanText').textContent,/alternating bends/);
});

test('Boss polish: both Nova buttons reflect actual reach on every battleground and H picks a usable unselected hero',()=>{
  for(const map of require('../pepe-tower-maps.js').maps){
    const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();
    g.act(`state.shards=1000;selectTower('hero');buildOrUpgrade(pads[0]);buildOrUpgrade(pads.at(-1));startWave();enemies.length=0;enemies.push({kind:'boss',boss:true,hp:100000,maxHp:100000,armor:0,x:towers[1].x,y:towers[1].y,pathIndex:1,reward:120});inspectedTower=null;updateHud()`);
    assert.equal(g.nodes.get('#heroNovaButton').disabled,true,map.id);assert.match(g.nodes.get('#heroNovaButton').textContent,/no foes/);
    assert.equal(g.nodes.get('#heroNovaButton2').disabled,false,map.id);assert.match(g.nodes.get('#heroNovaButton2').textContent,/1 in reach/);assert.equal(g.nodes.get('#heroNovaButton2').dataset.bossReach,'true');
    assert.equal(g.act('activateHeroNova()'),true);assert.equal(g.act('state.heroNovaCooldowns[0]'),0);assert.ok(g.act('state.heroNovaCooldowns[1]')>0);
    g.act('state.heroNovaCooldowns[1]=0;inspectedTower=towers[0]');assert.equal(g.act('activateHeroNova()'),false,'Selected hero retains explicit H behavior');assert.equal(g.act('state.heroNovaCooldowns[1]'),0);
  }
});

test('Boss polish: Nova reach includes the boundary, ignores defeated foes and cannot spend while paused',()=>{
  const g=towerGame();g.act(`state.shards=1000;selectTower('hero');buildOrUpgrade(pads[0]);startWave();enemies.length=0;const h=towers[0];enemies.push({kind:'grunt',hp:10000,x:h.x+h.range,y:h.y},{kind:'grunt',hp:10000,x:h.x+h.range+.001,y:h.y},{kind:'boss',boss:true,hp:10000,x:h.x,y:h.y},{kind:'boss',boss:true,hp:0,x:h.x,y:h.y});updateHud()`);
  assert.equal(g.act('novaTargets(towers[0]).length'),2);assert.match(g.nodes.get('#heroNovaButton').textContent,/2 in reach/);assert.match(g.nodes.get('#heroNovaButton').title,/including a boss/);
  g.read('window.EmeraldArcade.isPaused=()=>true');g.act('updateHud()');assert.equal(g.nodes.get('#heroNovaButton').disabled,true);assert.equal(g.nodes.get('#heroNovaButton').dataset.available,'false');
  const before=g.act('JSON.stringify([state,enemies])');g.nodes.get('#heroNovaButton').emit('click');assert.equal(g.act('JSON.stringify([state,enemies])'),before);
});

test('Boss polish: all maps distinguish major defeat from breach until the remaining queue clears',()=>{
  for(const map of require('../pepe-tower-maps.js').maps)for(const wave of [20,35,50]){
    const setup=()=>{const g=checkpointGame();g.act(`chooseBattleground('${map.id}')`);g.start();g.act(`state.wave=${wave};startWave();enemies.length=0;state.spawnLeft=state.waveSpawnTotal-currentWavePlan().bossIndex;spawnEnemy();state.spawnLeft--;updateHud()`);return g;};
    const killed=setup();assert.equal(killed.nodes.get('#bossHealth').dataset.phase,'active');
    killed.act('enemies[0].hp=0;collectDefeatedEnemies();updateHud()');assert.equal(killed.nodes.get('#bossHealth').dataset.phase,'defeated');assert.match(killed.nodes.get('#bossHealthLabel').textContent,/defeated.*guards left.*foes remain/);assert.equal(killed.nodes.get('#bossHealthBar').hidden,true);assert.equal(killed.act('state.wave'),wave);assert.equal(killed.act('state.waveActive'),true);
    const breached=setup();const damage=breached.act('enemies[0].breachDamage');breached.act(`const e=enemies[0],r=activeMap.routes[e.routeId||0],end=r.at(-1);Object.assign(e,{pathIndex:r.length-1,x:end.x-1,y:end.y});updateEnemies(1);updateHud()`);
    assert.equal(breached.nodes.get('#bossHealth').dataset.phase,'breached');assert.match(breached.nodes.get('#bossHealthLabel').textContent,/breached.*guards left.*foes remain/);assert.equal(breached.act('state.vault'),100-damage);assert.equal(breached.act('state.wave'),wave);
    breached.act('state.spawnLeft=0;enemies.length=0;updateWave(.01);updateHud()');assert.equal(breached.act('state.wave'),wave+1);
  }
});

test('Tower footprint stays compact through every form and pulse, including Delta pad 2 Sunwarden',()=>{
  const g=checkpointGame();g.act('chooseBattleground("floodgate-delta")');g.start();
  g.act('state.shards=10000;selectTower("hero");buildOrUpgrade(pads[1])');
  const size=g.act('towerRenderScale(towers[0])');assert.equal(size,.2);
  assert.equal(g.act(`Object.keys(towerTypes).every(type=>[1,2,3,4,5].every(level=>[false,true].every(evolved=>towerRenderScale({type,level,evolved,attackPulse:1,upgradePulse:1,evolvePulse:1})===.2)))`),true);
  g.act('for(let i=0;i<5;i++)upgradeSelected("power");towers[0].attackPulse=1;towers[0].upgradePulse=1;towers[0].evolvePulse=1;const compactArt=loadedTowerSprite(towers[0]);compactArt.complete=true;compactArt.naturalWidth=512');
  assert.equal(g.act('towerRenderScale(towers[0])'),size);assert.equal(g.act('towerVisualStage(towers[0])'),'evolved');assert.ok(g.act('towers[0].damage')>18);
  g.drawingCalls.length=0;g.act('drawTowers()');
  const art=g.drawingCalls.find(c=>c.method==='drawImage'&&c.args[0]===g.act('loadedTowerSprite(towers[0])'));
  assert.ok(art);assert.equal(art.args[3],102.4);assert.equal(art.args[4],102.4);
  assert.equal(g.act('heroMuzzle(towers[0]).x'),g.act('towers[0].x+heroFacing(towers[0])*(413-256)*.2-Math.cos(towers[0].aimAngle)*8*towers[0].attackPulse'));
});
