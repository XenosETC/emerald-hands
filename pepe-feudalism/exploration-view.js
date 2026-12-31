import {loadArt} from './atlas.js';
import {FORD,fordOpen,fordVisible,distance} from './exploration.js';

export const fordImage=loadArt('willow-ford-v1.webp');

export function fordAt(point,state) {
  return fordVisible(state) && Math.abs(point.x-FORD.x)<102 &&
    point.y>=FORD.y-108 && point.y<=FORD.y+70;
}

export function patrolAt(point,walk,zoom) {
  return walk.patrols.find(p=>distance(point,{x:p.x,y:p.y-33/zoom})<42/zoom);
}

export function drawCrossing(g,state,compact) {
  if(!fordVisible(state))return;
  const open=fordOpen(state),color=open?'#c6ff9b':'#ffda78';
  g.save();
  g.translate(FORD.x,FORD.y);
  g.fillStyle='#10261f99';
  g.beginPath();g.ellipse(0,1,86,25,0,0,2*Math.PI);g.fill();
  if(fordImage.naturalWidth)g.drawImage(fordImage,-96,-108,192,128);
  g.strokeStyle=color;g.lineWidth=3;g.fillStyle=open?'#15452d':'#651e16';
  g.beginPath();g.roundRect(-98,22,196,compact?46:39,9);g.fill();g.stroke();
  g.font=compact?'bold 28px Georgia':'bold 23px Georgia';
  g.textAlign='center';g.fillStyle=color;
  g.fillText(open?'✓ Willow Ford':'Willow Ford',0,compact?54:50,180);
  g.restore();
}

export function drawExploration(g,walk,zoom,time,drawSoldier) {
  const target=walk.target;
  g.save();
  if(target){
    g.strokeStyle='#fff7c8';g.lineWidth=2.5/zoom;
    g.shadowColor='#211507';g.shadowBlur=3;
    g.setLineDash([6/zoom,6/zoom]);g.lineDashOffset=-time*18/zoom;
    g.beginPath();g.moveTo(walk.x,walk.y);g.lineTo(target.x,target.y);g.stroke();
    g.setLineDash([]);
    g.beginPath();g.ellipse(target.x,target.y,16/zoom,8/zoom,0,0,Math.PI*2);g.stroke();
    g.shadowBlur=0;
  }
  for(const p of walk.patrols){
    const near=distance(walk,p)<170;
    g.fillStyle='#611315bb';g.strokeStyle=near?'#ffc259':'#ff9073';g.lineWidth=2/zoom;
    g.beginPath();g.ellipse(p.x,p.y,26/zoom,10/zoom,0,0,Math.PI*2);g.fill();g.stroke();
    drawSoldier(g,{x:p.x,y:p.y,id:p.index,team:1,type:p.id==='scouts'?'archer':'guard',
      facing:Math.sign(Math.cos(p.phase)*p.speed),moving:true},time,.60/zoom);
    g.save();
    g.translate(p.x,p.y-72/zoom);g.scale(1/zoom,1/zoom);
    g.fillStyle='#7b1817';g.lineWidth=1.5;
    g.beginPath();g.arc(0,0,11,0,Math.PI*2);g.fill();g.stroke();
    g.fillStyle='#fff3bc';g.font='bold 18px Georgia';g.textAlign='center';g.fillText('!',0,5);
    g.restore();
  }
  g.restore();
}
