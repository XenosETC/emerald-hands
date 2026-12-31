import {NODES} from './world-data.js';
import {LANDS} from './rivalries.js';
import {armyPoint} from './war-art.js';
import {drawPortrait} from './commander-portraits.js';

const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
const node=id=>NODES.find(n=>n.id===id);
export const routeLandmarks=[...NODES,...Object.values(LANDS)].map(({x,y})=>({x,y:y-35}));

// Routes and the invasion marker only move on campaign turns or roster changes.
const noCampaigns=[];
let lastOrders=[],lastThreat='',lastPositions=[];

// The dotted line is a dispatch route. Offset the clickable portrait from
// towns, soldiers and other markers while keeping the turn position visible.
export function campaignPoints(s){
 if(!s.expeditions?.length)return noCampaigns;
 const t=s.war?.threat,threat=[t?.site,t?.total,t?.left,s.rebellion?.site,s.rebellion?.left].join('/');
 if(lastThreat===threat&&lastOrders.length===s.expeditions.length&&
    s.expeditions.every((order,i)=>order===lastOrders[i].order&&order.left===lastOrders[i].left))return lastPositions;
 lastOrders=s.expeditions.map(order=>({order,left:order.left}));
 lastThreat=threat;
 const blocked=[...routeLandmarks];
 if(s.war?.threat)blocked.push(armyPoint(s.war.threat));
 if(s.rebellion)blocked.push(rebelPoint(s.rebellion));
 lastPositions=s.expeditions.map(order=>{
  const from=node(order.from),to=node(order.site);
  return routePoint(from,to,order,blocked);
 });
 return lastPositions;
}

// All moving route markers share the same clearance rule, so a convoy
// never conceals a portrait or takes its click target.
export function routePoint(from,to,order,blocked){
  const f=(1+order.total-order.left)/(order.total+1);
  const ax=from.x+(to.x-from.x)*f,ay=from.y+(to.y-from.y)*f;
  let point,score=-Infinity;
  for(let radius=0;radius<=280;radius+=40){
   for(let i=0;i<(radius?12:1);i++){
    const x=ax+radius*Math.cos(i*Math.PI/6),y=ay+radius*Math.sin(i*Math.PI/6);
    if(x<100||x>2900||y<100||y>1700)continue;
    const room=Math.min(170,...blocked.map(p=>Math.hypot(x-p.x,y-p.y)))-radius*.12;
    if(room>score){point={x,y};score=room;}
   }
   if(score>=170-radius*.12)break;
  }
  blocked.push(point);
  return {...point,ax,ay,from,to,order};
}

export function campaignAt(s,p){
 return campaignPoints(s).find(({x,y})=>Math.hypot(p.x-x,p.y-y)<63)?.order;
}

export function rebelPoint(r){
 const n=node(r.site);
 return {x:n.x+129+r.left*23,y:n.y-134};
}
export function rebelAt(s,p){
 if(!s.rebellion)return false;
 const {x,y}=rebelPoint(s.rebellion);
 return Math.hypot(p.x-x,p.y-y)<57;
}

function drawRevolt(g,r){
 const {x,y}=rebelPoint(r),n=node(r.site);
 g.save();
 g.strokeStyle='#791d23';g.lineWidth=7;
 g.beginPath();g.moveTo(x,y);g.lineTo(n.x,n.y-64);g.stroke();
 g.strokeStyle='#ffc48d';g.lineWidth=2;g.setLineDash([6,5]);g.stroke();g.setLineDash([]);
 g.translate(x,y);g.beginPath();g.moveTo(0,63);g.lineTo(-45,23);g.lineTo(-45,-41);
 g.lineTo(0,-53);g.lineTo(45,-41);g.lineTo(45,23);g.closePath();
 g.fillStyle='#791d23';g.fill();g.strokeStyle='#ffd593';g.lineWidth=4;g.stroke();
 g.save();g.clip();drawPortrait(g,r.id,0,-8,78);g.restore();
 g.fillStyle='#9d241a';g.beginPath();g.arc(31,30,21,0,Math.PI*2);g.fill();g.stroke();
 g.fillStyle='#fff1c6';g.font='bold 28px Georgia';g.textAlign='center';g.fillText(r.left||'!',31,39);
 g.restore();
}

export function drawCampaigns(g,s,time,drawSoldier){
 g.save();
 if(s.rebellion)drawRevolt(g,s.rebellion);
 if(s.capital&&s.owned.includes(s.capital)){
  const n=node(s.capital);
  g.save();g.translate(n.x-74,n.y-115);
  g.fillStyle='#ffd976';g.strokeStyle='#422506';g.lineWidth=4;
  g.beginPath();g.moveTo(-22,14);g.lineTo(-30,-18);g.lineTo(-12,-6);g.lineTo(0,-27);
  g.lineTo(12,-6);g.lineTo(30,-18);g.lineTo(22,14);g.closePath();g.fill();g.stroke();
  g.fillStyle='#166145';g.fillRect(-5,-4,10,10);g.restore();
 }
 for(const {x,y,ax,ay,from,to,order} of campaignPoints(s)){
  g.beginPath();g.moveTo(from.x,from.y);g.lineTo(to.x,to.y);
  g.setLineDash([7,13]);g.strokeStyle='#143d32';g.lineWidth=7;g.stroke();
  g.strokeStyle='#94ffdf';g.lineWidth=4;g.stroke();g.setLineDash([]);
  g.beginPath();g.moveTo(ax,ay);g.lineTo(x,y);g.stroke();
  for(const [i,t] of order.troops.slice(0,2).entries()){
   drawSoldier?.(g,{type:t.type,team:0,origin:t.origin,id:i+1,x:x+(i?60:-60),y:y+34,
    facing:from.x>to.x?-1:1,flash:0,moving:!still?.matches},still?.matches?0:time,.68);
  }
  g.fillStyle='#0c392e';g.beginPath();g.arc(x,y,40,0,Math.PI*2);g.fill();
  g.save();g.clip();drawPortrait(g,order.id,x,y,78);g.restore();
  g.strokeStyle='#ffda79';g.lineWidth=4;g.stroke();
  g.fillStyle='#0a6447';g.beginPath();g.arc(x+28,y+27,20,0,Math.PI*2);g.fill();g.stroke();
  g.fillStyle='#fff4cd';g.font='bold 28px Georgia';g.textAlign='center';g.fillText(order.left,x+28,y+36);
 }
 g.restore();
}
