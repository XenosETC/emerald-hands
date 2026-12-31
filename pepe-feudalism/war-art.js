import {loadArt,drawSprite} from './atlas.js';
import {BANDS} from './warfare.js';
import {NODES} from './world-data.js';

export const standards=loadArt('standards-v1.webp');
const frames=[[70,6,517,602],[666,7,522,601],[69,615,520,619],[664,614,524,619]];
export function crest(g,id,x,y,height){
 drawSprite(g,standards,frames[BANDS[id].frame],x,y,height,height);
}
export function standard(id){
 const c=document.createElement('canvas');
 c.width=126;c.height=144;
 const paint=()=>crest(c.getContext('2d'),id,63,72,140);
 if(standards.naturalWidth)paint();
 else standards.addEventListener('load',paint,{once:true});
 return c;
}

const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
const point=id=>NODES.find(n=>n.id===id);
// The column advances along a single road at each campaign turn. Keep the
// origin, destination banners and quest markers free at overview zoom.
export function armyPoint(t){
 const from=point(BANDS[t.site].from),to=point(t.site);
 const f=.29+.42*(t.total-t.left)/(t.total-1);
 const roadX=from.x+(to.x-from.x)*f,roadY=from.y+(to.y-from.y)*f;
 // Reedwatch has an oblique approach. The other roads have their clear
 // space below both labels. Anchor the marching army off the travel lane.
 const [dx,dy]=t.site==='outpost'?[78,-143]:[0,157];
 return {x:roadX+dx,y:roadY+dy,roadX,roadY};
}

export function drawFront(g,t,time,drawSoldier){
 if(!t)return;
 const {x,y,roadX,roadY}=armyPoint(t);
 const goal=point(t.site),from=point(BANDS[t.site].from);
 g.save();
 g.beginPath();g.moveTo(from.x,from.y);g.lineTo(goal.x,goal.y);
 g.strokeStyle='#581613';g.lineWidth=17;g.stroke();
 g.strokeStyle='#ff9665';g.lineWidth=8;g.setLineDash([19,12]);
 g.lineDashOffset=still?.matches?0:-time*36;
 g.stroke();g.setLineDash([]);
 g.beginPath();g.ellipse(goal.x,goal.y,104,33,0,0,Math.PI*2);
 g.strokeStyle='#ffe4ba';g.lineWidth=11;g.stroke();
 g.strokeStyle='#dc4225';g.lineWidth=7;g.stroke();
 g.beginPath();g.moveTo(roadX,roadY);g.lineTo(x,y-20);g.strokeStyle='#511c13';g.lineWidth=5;g.stroke();
 g.strokeStyle='#ffc478';g.lineWidth=2;g.stroke();
 g.fillStyle='#ff7853';g.beginPath();g.arc(roadX,roadY,10,0,Math.PI*2);g.fill();g.stroke();
 const army=BANDS[t.site];
 if(drawSoldier){
  for(const [i,offset] of [-46,60].entries()){
   const unit={type:army.line[i],team:1,origin:t.site,id:i+1,x:x+offset,y:y+17,
    facing:from.x>goal.x?-1:1,flash:0,moving:!still?.matches};
   drawSoldier(g,unit,still?.matches?0:time,.69);
  }
 }
 g.fillStyle='#251512f5';
 g.beginPath();g.arc(x,y-19,39,0,Math.PI*2);g.fill();
 g.strokeStyle='#ffc478';g.lineWidth=3;g.stroke();
 crest(g,t.site,x,y-21,66);
 g.fillStyle='#892315';g.beginPath();g.arc(x+28,y+8,20,0,Math.PI*2);g.fill();g.stroke();
 g.fillStyle='#ffefc2';g.font='bold 28px Georgia';g.textAlign='center';g.fillText(t.left,x+28,y+17);
 g.restore();
}
