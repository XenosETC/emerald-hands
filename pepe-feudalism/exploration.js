import {NODES} from './world-data.js';

export const FORD = {id:'willow',name:'Willow Ford',x:865,y:1280,environment:'ford'};
export const fordVisible = state => state?.quests?.briar === 'completed';
export const fordOpen = state => fordVisible(state) && state.fordCleared === true;
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

// Mainland shore, traced inside the surf in the 3000 × 1800 map. The three
// harbors extend a little beyond the shoreline and must always be reachable.
const coast = [
  [174,305],[280,151],[570,170],[870,95],[1660,150],[1950,100],[2390,156],
  [2630,120],[2830,230],[2850,503],[2760,665],[2880,794],[2790,930],
  [2890,1190],[2720,1310],[2640,1430],[2320,1545],[1860,1530],[1610,1510],
  [1320,1580],[1010,1510],[800,1560],[590,1570],[360,1620],[154,1530],
  [212,1340],[127,1170],[200,883],[356,793],[514,778],[565,603],[372,527],[212,541]
];
export function onLand(p) {
  if (NODES.some(n=>n.kind==='port' && distance(n,p)<46)) return true;
  let inside=false;
  for (let i=0,j=coast.length-1;i<coast.length;j=i++) {
    const [x,y]=coast[i], [bx,by]=coast[j];
    if ((y>p.y)!==(by>p.y) && p.x<x+(p.y-y)*(bx-x)/(by-y)) inside=!inside;
  }
  return inside;
}

// Vary each patrol's origin, direction and composition within its own region.
// No encounter rolls per frame, and no patrols during regular road travel.
const camps = [
  [1170,1130,'field'],[466,1058,'forest'],[1500,1330,'field'],
  [1260,648,'winter'],[1990,576,'winter'],[2390,1200,'ruins'],[2640,793,'volcanic']
];
function spawn(camp,index,random) {
  const [x,y,environment]=camp;
  const id = random()<.5 ? 'scouts' : 'raiders';
  const phase=random()*Math.PI*2;
  const baseX=x+(random()-.5)*90,baseY=y+(random()-.5)*80;
  return {index,id,environment,baseX,baseY,phase,speed:(random()<.5?-1:1)*(.35+random()*.25),
    x:baseX+Math.sin(phase)*70,y:baseY+Math.cos(phase)*35};
}
export function startExploration(state,random=Math.random) {
  const origin=NODES.find(n=>n.id===state.location)??NODES[0];
  // Start beside the gate, within visiting distance, on the inland side.
  const side=onLand({x:origin.x+65,y:origin.y})?1:-1;
  return {x:origin.x+65*side,y:origin.y,facing:side,moving:false,target:null,grace:0,
    patrols:camps.map((camp,i)=>spawn(camp,i,random))};
}
export function stopWalking(walk) {
  walk.target=null;
  walk.moving=false;
}
export function walkTo(walk,point,site=null) {
  stopWalking(walk);
  if (!onLand(point)) return false;
  walk.target={x:point.x,y:point.y,site,patrol:point.index};
  return true;
}
export function nearbySite(walk,state) {
  if (fordVisible(state) && distance(walk,FORD)<=70) return FORD;
  return NODES.find(n=>distance(walk,n)<=70);
}
export function resolvePatrol(walk,index,won) {
  if (won) walk.patrols=walk.patrols.filter(p=>p.index!==index);
  // Grace is measured in distance. Waiting at a scroll never consumes it.
  walk.grace=260;
  stopWalking(walk);
}

export function stepExploration(walk,keys,dt) {
  for (const p of walk.patrols) {
    p.phase+=p.speed*dt;
    p.x=p.baseX+Math.sin(p.phase)*70;
    p.y=p.baseY+Math.cos(p.phase)*35;
  }
  let dx=Number(!!keys.d)-Number(!!keys.a),dy=Number(!!keys.s)-Number(!!keys.w);
  if (dx||dy) walk.target=null;
  else if (walk.target) {
    if(walk.target.patrol!==undefined) {
      const p=walk.patrols.find(p=>p.index===walk.target.patrol);
      if(p){walk.target.x=p.x;walk.target.y=p.y;}
    }
    dx=walk.target.x-walk.x;
    dy=walk.target.y-walk.y;
  } else {walk.moving=false;return;}
  const length=Math.hypot(dx,dy);
  const step=Math.min(340*Math.min(.1,dt),walk.target?length:Infinity);
  const x=walk.x+dx*step/(length||1),y=walk.y+dy*step/(length||1);
  if (!onLand({x,y})) {
    stopWalking(walk);
    return {kind:'coast'};
  }
  walk.moving=step>0;
  if(Math.abs(dx)>.01)walk.facing=Math.sign(dx);
  walk.x=x;walk.y=y;
  walk.grace=Math.max(0,walk.grace-step);
  const patrol=walk.patrols.find(p=>distance(walk,p)<62);
  if(patrol && (!walk.grace || walk.target?.patrol===patrol.index) && walk.moving) {
    stopWalking(walk);
    return {kind:'encounter',patrol};
  }
  if(walk.target && step>=length) {
    const site=walk.target.site;
    stopWalking(walk);
    if(site) return {kind:'arrive',site};
  }
}
