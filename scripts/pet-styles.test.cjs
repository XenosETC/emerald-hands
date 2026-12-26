const {test} = require("node:test");
const assert = require("node:assert/strict");
const create = require("../arcade-pet-styles.js");
const seasons = require("../arcade-seasons.js");

function fixture() {
  const saves = new Map();
  const events = [];
  const data = {selected:"pepe", unlocked:["pepe","wojak"], stats:{pepe:{strengthXp:0},wojak:{strengthXp:90}}};
  const host = {
    localStorage:{getItem:k=>saves.get(k) ?? null,setItem:(k,v)=>saves.set(k,v)},
    ArcadePet:{pets:data.unlocked.map(id=>({id})),load:()=>data,saveReadable:()=>true},
    Event, dispatchEvent:e=>events.push(e.type)
  };
  host.ArcadeSeasons = seasons(host,()=>Date.UTC(2026,11,16));
  return {api:create(host),host,saves,events,data};
}

test("style stages use each companion's training and never change that training",()=>{
  const {api,data,saves,events} = fixture();
  assert.deepEqual([0,9,10,89,90,999,NaN,-1,"90"].map(api.stageFor),[1,1,2,2,3,3,1,1,1]);
  assert.equal(api.current(),null);
  assert.equal(api.equip("pepe","emerald"),null);
  assert.equal(api.current().stage,1);
  data.stats.pepe.strengthXp=10;
  assert.equal(api.current().stage,2);
  data.selected="wojak";
  assert.equal(api.current(),null);
  assert.match(api.equip("pepe",null),/changed/);
  assert.equal(api.equip("wojak","emerald"),null);
  assert.equal(api.current().stage,3);
  assert.equal(api.equip("wojak",null),null);
  assert.equal(api.snapshot().equipped("pepe").stage,2);
  assert.deepEqual(data.stats,{pepe:{strengthXp:10},wojak:{strengthXp:90}});
  assert.deepEqual([...saves.keys()],[api.key]);
  assert.deepEqual(events,Array(3).fill("arcade:petstylechange"));
});

test("two goals of a theme unlock one cosmetic, while revoked or invalid selections remain invisible",()=>{
  const {api,saves,host} = fixture();
  const record = host.ArcadeSeasons.record;
  saves.set(api.key,JSON.stringify({pepe:"bloom",wojak:"unknown",other:"forge"}));
  assert.equal(api.current(),null);
  record("echo",15);
  assert.match(api.equip("pepe","bloom"),/locked/);
  record("keys",16);
  assert.equal(api.equip("pepe","bloom"),null);
  assert.deepEqual(JSON.parse(saves.get(api.key)),{pepe:"bloom"});
  assert.equal(api.current().name,"Moonlit Bloom");
  assert.match(api.equip("pepe","aurora"),/locked/);
  saves.delete(host.ArcadeSeasons.key);
  assert.equal(api.current(),null);
});

test("a corrupt wardrobe or unavailable device cannot overwrite a pet or its saved look",()=>{
  const {api,saves,host} = fixture();
  for (const raw of ["{","false","[]","null"]) {
    saves.set(api.key,raw);
    assert.match(api.equip("pepe","emerald"),/unreadable/);
    assert.equal(saves.get(api.key),raw);
  }
  saves.set(api.key,'{"pepe":"emerald"}');
  host.localStorage.setItem=()=>{throw Error("quota")};
  assert.match(api.equip("pepe",null),/storage/);
  assert.equal(api.current().id,"emerald");
  Object.defineProperty(host,"localStorage",{get:()=>{throw Error("blocked")}});
  assert.equal(api.current(),null);
  assert.match(api.equip("pepe","emerald"),/unreadable/);
});
