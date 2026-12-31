import {drawConvoys} from './convoy-map.js';
import {drawCampaigns} from './campaign-map.js';
import {drawCamps} from './border-map.js';
import {drawFront} from './war-art.js';
import {dominionImage,newCastles,drawBanner} from './dominion-art.js';
import {FORTS,heldForts} from './forts.js';
import {fordOpen} from './exploration.js';
import {drawCrossing,drawExploration} from './exploration-view.js';
import {equippedPose,drawCrownFrame} from './crown-equipped.js';
import {CROWN_POSES} from './crown-poses.js';
import {availableContracts,drawContractMarker} from './quest-map.js';
import {drawWorldLife} from './world-life.js';
import {QUESTS} from './adventure.js';
import {drawSprite,loadArt} from './atlas.js';
import {WORLD,NODES} from './world-data.js';
export {WORLD,NODES} from './world-data.js';
export const ROADS=[['home','hunt'],['home','mossford'],['hunt','port'],['mossford','elderwood'],['mossford','sunspire'],['elderwood','sunspire'],['sunspire','outpost'],['outpost','ruins'],['outpost','eastport'],['sunspire','highpass'],['eastport','jadeforest'],['frostford','highpass'],['highpass','snowcastle'],['snowcastle','elderwood'],['elderwood','pearlport'],['pearlport','greenmere'],['greenmere','home'],['greenmere','mossford'],['frostford','cinderford'],['outpost','ashgrove'],['ashgrove','jadeforest'],['jadeforest','cinderford'],['cinderford','keep'],['frostford','rimewall'],['rimewall','cinderford'],['sunspire','thornhold'],['thornhold','ruins']];
const openRoads=[...ROADS,['home','port']];
const roadsFor=state=>(fordOpen(state)?openRoads:ROADS).concat(heldForts(state).map(id=>FORTS[id].road));
export function route(from,to,state){const queue=[[from]],seen=new Set([from]);while(queue.length){const p=queue.shift(),id=p.at(-1);if(id===to)return p;for(const edge of roadsFor(state)){if(!edge.includes(id))continue;const next=edge.find(x=>x!==id);if(!seen.has(next)){seen.add(next);queue.push([...p,next]);}}}return [];}
export function startTravel(from,to,state){const ids=route(from,to,state);if(ids.length<2)return null;const origin=NODES.find(n=>n.id===from);return {from,to,x:origin.x,y:origin.y,ids,index:1,progress:0};}
export function stepTravel(t,dt){if(!t)return false;const next=NODES.find(n=>n.id===t.ids[t.index]);const d=Math.hypot(next.x-t.x,next.y-t.y),step=330*dt;if(d<=step){t.x=next.x;t.y=next.y;t.index++;if(t.index>=t.ids.length)return true;}else{t.x+=(next.x-t.x)/d*step;t.y+=(next.y-t.y)/d*step;}return false;}
export const mapImage = loadArt('marches-v2.webp');
export const landmarks = loadArt('landmarks-v3.webp');
export const uniqueLandmarks = loadArt('landmarks-rare-v3.webp');
const regionalSites = {
  home:[6,7,407,402], elderwood:[417,0,420,413], jadeforest:[844,41,404,366],
  ashgrove:[0,431,411,370], highpass:[412,421,414,391], outpost:[828,433,426,376],
  greenmere:[0,830,404,400], pearlport:[409,829,424,399], eastport:[834,866,420,369]
};
const sites = [
  [0,6,408,385], [420,0,402,394], [835,6,419,386],
  [0,396,411,397], [418,408,408,386], [832,396,422,397],
  [0,800,410,414], [412,796,412,444], [830,822,424,396]
];
export const camera={x:1000,y:1100,zoom:.62};
export function centerCamera(x,y){const halfW=600/camera.zoom,halfH=320/camera.zoom;camera.x=halfW>1500?1500:Math.max(halfW,Math.min(3000-halfW,x));camera.y=halfH>900?900:Math.max(halfH,Math.min(1800-halfH,y));}
export function frameRoute(from,to,state){const points=route(from,to,state).map(id=>NODES.find(n=>n.id===id));if(!points.length)return;const xs=points.map(p=>p.x),ys=points.map(p=>p.y),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);camera.zoom=Math.max(.35,Math.min(.8,1000/(right-left+350),470/(bottom-top+350)));centerCamera((left+right)/2,(top+bottom)/2);}
export function worldPoint(p){return {x:(p.x-600)/camera.zoom+camera.x,y:(p.y-320)/camera.zoom+camera.y};}
// Include the spire and nameplate. At low zoom two neighboring sites can
// share a few pixels, so give the closest center priority over array order.
export function nodeAt(p) {
  const w = worldPoint(p);
  let best = null, distance = Infinity;
  for (const n of NODES) {
    const dx = w.x-n.x, dy = w.y-n.y;
    if (Math.abs(dx)>110 || dy < -145 || dy>80) continue;
    const d = Math.hypot(dx,dy+30);
    if (d<distance) { best = n; distance = d; }
  }
  return best;
}

function drawSite(g,n,selected,compact) {
  const image = newCastles[n.id] && dominionImage.naturalWidth ? dominionImage : regionalSites[n.id] && uniqueLandmarks.naturalWidth ? uniqueLandmarks : landmarks;
  const frame = image===dominionImage?newCastles[n.id]:image===uniqueLandmarks ? regionalSites[n.id] : sites[n.regionalArt===undefined ? n.art : n.regionalArt+6];
  g.save();
  g.translate(n.x,n.y);
  g.fillStyle = '#12251bb0';
  g.beginPath();
  g.ellipse(0,1,90,30,0,0,Math.PI*2);
  g.fill();
  if (selected) {
    g.lineWidth=5;
    g.strokeStyle='#fff0a3';
    g.stroke();
  }
  g.scale(n.facing??1,1);
  drawSprite(g,image,frame,0,19,185,163,1);
  if (!image.naturalWidth) {
    g.fillStyle='#ffd575';
    g.beginPath(); g.arc(0,0,12,0,Math.PI*2); g.fill();
  }
  g.restore();

  const large = compact || camera.zoom<.52;
  const height = large ? 47 : 37;
  g.fillStyle = selected ? '#ffdfa1' : '#10261ff7';
  g.strokeStyle = selected ? '#fff6d3' : '#e0ba74';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(n.x-106,n.y+26,212,height,8);
  g.fill(); g.stroke();
  g.fillStyle = selected ? '#241e12' : '#fff0ca';
  g.textAlign='center';
  g.font = large ? 'bold 29px Georgia' : 'bold 22px Georgia';
  g.fillText(n.name,n.x,n.y+26+height*.71,198);
}
export function drawWorld(g,state,selected,travel,crown,time,gear={}){const {drawShield,drawHeldWeapon}=gear;
 g.fillStyle='#0a3a40';g.fillRect(0,0,1200,640);g.save();g.translate(600,320);g.scale(camera.zoom,camera.zoom);g.translate(-camera.x,-camera.y);
 if(mapImage.complete&&mapImage.naturalWidth)g.drawImage(mapImage,0,0,3000,1800);
 for(const [a,b]of roadsFor(state)){const p=NODES.find(n=>n.id===a),q=NODES.find(n=>n.id===b);g.strokeStyle='#362511cc';g.lineWidth=13;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);g.stroke();g.strokeStyle=FORTS[a]?.road[1]===b?'#68ffc0':'#ffe4a1';g.lineWidth=6;g.setLineDash([13,9]);g.stroke();g.setLineDash([]);}
 const preview=travel?.ids??(selected!==state.location?route(state.location,selected,state):[]);
 if(preview.length){g.strokeStyle=travel?'#8fffd0':'#fff395';g.lineWidth=travel?10:9;if(!travel)g.setLineDash([18,9]);g.beginPath();preview.forEach((id,i)=>{const n=NODES.find(n=>n.id===id);i?g.lineTo(n.x,n.y):g.moveTo(n.x,n.y);});g.stroke();g.setLineDash([]);}
 drawWorldLife(g,NODES,time);
 drawCamps(g,state,time,gear.drawSoldier);
 drawFront(g,state.war?.threat,time,gear.drawSoldier);
 for(const n of NODES){if(n.corrupted){const glow=g.createRadialGradient(n.x,n.y-35,8,n.x,n.y-35,100);glow.addColorStop(0,'#ea592733');glow.addColorStop(1,'#ea592700');g.fillStyle=glow;g.fillRect(n.x-110,n.y-150,220,220);for(let i=0;i<6;i++){const phase=(time*.3+i*.17)%1;g.fillStyle=`rgba(255,147,65,${(1-phase)*.6})`;g.fillRect(n.x-65+i*24+Math.sin(time+i)*6,n.y-20-phase*100,3,4);}}drawSite(g,n,n.id===selected,g.canvas.clientWidth<720);
 if(FORTS[n.id])drawBanner(g,n,state.owned.includes(n.id));
 else if(n.kind==='castle'||n.kind==='fortress'){g.strokeStyle='#e0d0a1';g.lineWidth=3;g.beginPath();g.moveTo(n.x+68,n.y-35);g.lineTo(n.x+68,n.y-104);g.stroke();g.fillStyle=n.battle&&!state.owned.includes(n.id)?'#b84d39':'#98be66';g.beginPath();g.moveTo(n.x+68,n.y-104);g.lineTo(n.x+98,n.y-94);g.lineTo(n.x+68,n.y-79);g.fill();}
 drawContractMarker(g,n,availableContracts(state,n));
 const active=QUESTS.some(q=>q.target===n.id&&state.quests[q.id]==='active'),ready=QUESTS.some(q=>q.board===n.id&&state.quests[q.id]==='ready');if(active||ready){const y=n.y-180+Math.sin(time*3)*7;g.fillStyle=ready?'#bbed91':'#ffe085';g.strokeStyle='#55431d';g.lineWidth=3;g.beginPath();g.moveTo(n.x,y-22);g.lineTo(n.x+20,y);g.lineTo(n.x,y+22);g.lineTo(n.x-20,y);g.closePath();g.fill();g.stroke();g.fillStyle='#263529';g.font='bold 25px Georgia';g.fillText(ready?'✓':'!',n.x,y+8);}}
 drawCampaigns(g,state,time,gear.drawSoldier);
 drawConvoys(g,state,time);
 drawCrossing(g,state,g.canvas.clientWidth<720||camera.zoom<.52);
 const {walk,drawSoldier}=gear;
 if(walk)drawExploration(g,walk,camera.zoom,time,drawSoldier);
 const moving=travel||walk?.moving;
 const loc=NODES.find(n=>n.id===state.location)||NODES[0],p=travel??walk??{x:loc.x+65,y:loc.y+3};g.fillStyle=walk?'#092f25bb':'#f6dda655';
 g.beginPath();g.ellipse(p.x,p.y+10,walk?28/camera.zoom:28,walk?10/camera.zoom:12,0,0,7);g.fill();
 if(walk){g.strokeStyle='#ffe793';g.lineWidth=3/camera.zoom;g.stroke();
   g.save();g.translate(p.x,p.y);g.scale(1/camera.zoom,1/camera.zoom);
   const top=-Math.min(87,142*camera.zoom)+Math.sin(time*3)*3;
   g.beginPath();g.moveTo(-10,top-11);g.lineTo(0,top);g.lineTo(10,top-11);g.closePath();
   g.fillStyle='#fff093';g.fill();g.lineWidth=2;g.strokeStyle='#553517';g.stroke();g.restore();}
 if(crown.complete&&crown.naturalWidth){const next=travel?NODES.find(n=>n.id===travel.ids[travel.index]):null,facing=walk?.facing??(next&&next.x<p.x?-1:1);const index=moving?(Math.floor(time*8)%2?1:3):0,pose=crown.renderSet?equippedPose(index,crown.renderSet):CROWN_POSES[index];g.save();g.translate(p.x,p.y);g.scale(facing,1);const bob=moving?Math.sin(time*16)*1.2:Math.sin(time*2)*.4;g.save();g.translate(0,10+bob);const size=Math.min(1,(walk ? .61 : .39)/camera.zoom);g.scale(size,size);
 if(walk){g.shadowColor='#251202';g.shadowBlur=5;}
 drawCrownFrame(g,crown,pose,.25);const sockets=pose;if(!crown.bakedGear){if(state.shield&&drawShield&&!crown.relics?.shield)drawShield(g,state.shield,...sockets.shield,.8);if(drawHeldWeapon&&!crown.relics?.weapon)drawHeldWeapon(g,state.weapon,...sockets.hand,.65);}g.restore();g.restore();}g.restore();

}
