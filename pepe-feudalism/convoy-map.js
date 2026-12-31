import {loadArt,drawSprite} from './atlas.js';
import {NODES} from './world-data.js';
import {INCURSIONS} from './incursion-battle.js';
import {FORD} from './exploration.js';
import {armyPoint} from './war-art.js';
import {campaignPoints,routeLandmarks,routePoint,rebelPoint} from './campaign-map.js';

export const convoyImage=loadArt('convoy-markers-v1.webp');
const frames={wagon:[20,65,569,525],tide:[637,8,612,585],frost:[15,619,582,609],brass:[633,658,611,566]};
const node=id=>NODES.find(n=>n.id===id);
const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
const cache=new WeakMap();

// Allocate the generals' existing routes first. Give the hostile column and
// wagons independent click targets even when both are headed to one fort.
export function convoyPoints(s){
 const threat=s.incursions?.threat,caravans=s.economy?.caravans??[];
 if(!threat&&!caravans.length)return [];
 const generals=campaignPoints(s),previous=cache.get(s);
 const domestic=s.war?.threat,r=s.rebellion;
 const stamp=[domestic?.site,domestic?.left,domestic?.total,r?.site,r?.left,
  threat?.left,threat?.total,...caravans.map(c=>c.left)].join('/');
 if(previous?.stamp===stamp&&previous.threat===threat&&previous.generals===generals&&
    previous.wagons.length===caravans.length&&caravans.every((c,i)=>previous.wagons[i]===c))return previous.points;
 const blocked=[...routeLandmarks,...generals,FORD];
 if(domestic)blocked.push(armyPoint(domestic));
 if(r)blocked.push(rebelPoint(r));
 const points=[];
 if(threat){
  const host=INCURSIONS[threat.id];
  points.push({...routePoint(node(host.from),node(threat.site),threat,blocked),kind:'incursions',icon:threat.id});
 }
 for(const order of caravans)
  points.push({...routePoint(node(order.from),node(order.to),order,blocked),kind:'caravans',icon:'wagon'});
 cache.set(s,{stamp,threat,generals,wagons:[...caravans],points});
 return points;
}
export function convoyAt(s,p){
 return convoyPoints(s).find(t=>Math.hypot(t.x-p.x,t.y-p.y)<64);
}
function path(g,p,time){
 const wagon=p.icon==='wagon',line=wagon?'#ffc457':INCURSIONS[p.icon].color;
 g.beginPath();g.moveTo(p.from.x,p.from.y);g.lineTo(p.x,p.y);g.lineTo(p.to.x,p.to.y);
 g.strokeStyle=wagon?'#4b2911':'#56131f';g.lineWidth=8;g.stroke();
 g.setLineDash(wagon?[8,16]:[22,8]);g.lineDashOffset=still?.matches?0:-time*16;
 g.strokeStyle=line;g.lineWidth=4;g.stroke();g.setLineDash([]);
}
function marker(g,{x,y,icon,order,from,to}){
 const wagon=icon==='wagon';
 g.save();g.translate(x,y);
 g.fillStyle=wagon?'#063537':'#641823';
 g.strokeStyle=wagon?'#ffd471':'#ffb193';g.lineWidth=4;
 g.beginPath();g.arc(0,0,51,0,Math.PI*2);g.fill();g.stroke();
 g.save();
 if(from.x>to.x&&icon!=='frost')g.scale(-1,1);
 drawSprite(g,convoyImage,frames[icon],0,-3,87,83);g.restore();
 g.fillStyle=wagon?'#095248':'#951825';
 g.beginPath();g.arc(35,34,21,0,Math.PI*2);g.fill();g.stroke();
 g.fillStyle='#fff1ca';g.font='bold 28px Georgia';g.textAlign='center';
 g.fillText(order.left,35,43);
 g.restore();
}
export function drawConvoys(g,s,time){
 const points=convoyPoints(s);
 if(!points.length)return;
 g.save();g.lineJoin='round';
 for(const p of points)path(g,p,time);
 for(const p of points)marker(g,p);
 g.restore();
}
