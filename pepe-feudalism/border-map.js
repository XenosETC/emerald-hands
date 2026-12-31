import {LANDS,conflict} from './rivalries.js';
import {loadArt,drawSprite} from './atlas.js';
import {crest} from './war-art.js';
import {BANDS} from './warfare.js';

export const camps=loadArt('border-camps-v1.webp');
const frames={wood:[3,3,612,590],fen:[630,32,620,566],ridge:[6,625,614,608],scar:[630,619,623,610]};

export function drawCampIcon(canvas,id){
 canvas.width=264;canvas.height=192;
 const draw=()=>drawSprite(canvas.getContext('2d'),camps,frames[id],132,96,264,192);
 if(camps.naturalWidth)draw();
 else camps.addEventListener('load',draw,{once:true});
}

export function campAt(state,point){
 if(!state.claims?.length)return null;
 return Object.keys(LANDS).find(id=>{
  const {x,y}=LANDS[id];
  return Math.abs(x-point.x)<94&&point.y>y-126&&point.y<y+36;
 })??null;
}

export function drawCamps(g,state,time,drawSoldier){
 if(!state.claims?.length)return;
 const fight=conflict(state);
 for(const [id,land] of Object.entries(LANDS)){
  const {x,y}=land,owner=state.rivals.owners[id],hot=fight?.land===id;
  g.save();
  g.translate(x,y);
  g.fillStyle='#25191155';
  g.beginPath();g.ellipse(0,-16,80,24,0,0,2*Math.PI);g.fill();
  g.lineWidth=4;g.strokeStyle=hot?'#ffb263':BANDS[owner].color;g.stroke();
  drawSprite(g,camps,frames[id],0,0,142,120,1);
  if(hot&&drawSoldier){
   for(const [i,side] of [fight.attacker,owner].entries()){
    const u={team:1,origin:side,type:BANDS[side].line[0],x:i?72:-72,y:-2,
     facing:i?-1:1,id:i+1,flash:0};
    drawSoldier(g,u,time,.62);
   }
  }
  crest(g,owner,hot?46:0,-102,58);
  if(hot){
   crest(g,fight.attacker,-46,-102,58);
   g.fillStyle='#762e21';g.strokeStyle='#ffd586';g.lineWidth=3;
   g.beginPath();g.arc(0,-103,19,0,Math.PI*2);g.fill();g.stroke();
   g.fillStyle='#fff3d3';g.font='bold 25px Georgia';g.textAlign='center';
   g.fillText(fight.left,0,-95);
  }
  g.fillStyle=hot?'#6d2417':'#202e2b';g.strokeStyle=hot?'#ffba68':BANDS[owner].color;g.lineWidth=2;
  g.beginPath();g.roundRect(-88,2,176,33,7);g.fill();g.stroke();
  g.fillStyle='#ffedbc';g.textAlign='center';g.font='bold 23px Georgia';
  g.fillText(land.name,0,26,160);
  g.restore();
 }
}
