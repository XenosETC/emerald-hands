import test from 'node:test';
import assert from 'node:assert/strict';
import {landmarkAt,settlementLandmarks,settlementTheme,serviceDestination} from '../settlements.js';
import {newTownHero,setTownDestination,stepTownHero,walkable} from '../town-movement.js';
import {camera,centerCamera,nodeAt,NODES} from '../world.js';

const towns = NODES.filter(n=>['town','castle','port','fortress'].includes(n.kind));

test('Every painted entrance and its label lead to a reachable town service',()=>{
  assert.equal(new Set(towns.map(settlementTheme)).size,8);
  for (const node of towns) {
    const places = settlementLandmarks(node);
    const hero = newTownHero(node);
    for (const place of [...places,...places.slice().reverse()]) {
      const context = node.name + ' / ' + place.name;
      for (const [dx,dy] of [[0,0],[-82,38],[82,80]]) {
        assert.equal(landmarkAt(node,{x:place.x+dx,y:place.y+dy})?.id,place.id,context);
      }
      const target = serviceDestination(place);
      assert.ok(setTownDestination(hero,target),context);
      for (let i=0;i<750&&hero.target;i++) {
        stepTownHero(hero,1/60);
        assert.ok(walkable(hero.x,hero.y,hero.obstacles),context);
      }
      assert.ok(Math.hypot(hero.x-target.x,hero.y-target.y)<=40,context);
    }
  }
});

test('All 18 map markers, spires and nameplates are selectable at overview and close zoom',()=>{
  for (const zoom of [.35,.62,1.15]) {
    camera.zoom = zoom;
    for (const n of NODES) {
      centerCamera(n.x,n.y);
      for (const dy of [-129,-55,0,59]) {
        const p = {x:600+(n.x-camera.x)*zoom,y:320+(n.y+dy-camera.y)*zoom};
        assert.equal(nodeAt(p)?.id,n.id,n.name);
      }
    }
  }
});
