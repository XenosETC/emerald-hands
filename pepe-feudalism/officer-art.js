import {OFFICERS,officerName,officerRematch,FAVORED_COUNT} from './officers.js';
import {drawPortrait} from './commander-portraits.js';
import {commanderMagic} from './commander-art.js';
import {drawSprite} from './atlas.js';

const styles={
  outpost:{cell:0,ink:'#ffbe66'},
  highpass:{cell:1,ink:'#9cebff'},
  jadeforest:{cell:2,ink:'#b4f38a'},
  keep:{cell:3,ink:'#e1aeff'}
};
const motion=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)');

function sigil(g,style,x,y,size){
  const w=commanderMagic.naturalWidth/2,h=commanderMagic.naturalHeight/2;
  drawSprite(g,commanderMagic,[style.cell%2*w,Math.floor(style.cell/2)*h,w,h],x,y,size,size);
}

// These marks are allied impacts. Keep enemy danger zones and health bars
// readable by keeping the sigils close to the ground and off the actors' faces.
function impacts(g,style,points,age){
  const t=motion?.matches ? .5 : age/.8;
  g.save();
  g.lineWidth=2;
  g.strokeStyle=style.ink;
  g.globalAlpha=Math.min(.95,(1-t)*2);
  for(const p of points){
    g.beginPath();
    g.ellipse(p.x,p.y,18+24*t,7+9*t,0,0,Math.PI*2);
    g.stroke();
    sigil(g,style,p.x,p.y-14-20*t,40+15*t);
  }
  g.restore();
}

export function drawOfficer(g,b){
  const o=b.officer;
  if(!o||(b.practice&&!b.practice.siege&&!b.practice.defense))return;
  const style=styles[o.id],spec=OFFICERS[o.id],boost=o.favored>=FAVORED_COUNT;
  const age=o.impact?b.time-o.impact.at:Infinity;
  const rematch=officerRematch(b,o.id);
  const status=rematch?'Sits out rematch':b.order==='retreat'?'Standing by':age<1?'Cast':
    o.cd<=0?'Ready':Math.ceil(o.cd/(boost?1.25:1))+'s';
  if(age<.8)impacts(g,style,o.impact.points,age);
  g.save();g.translate(252,581);
  g.fillStyle='#11291ff2';g.strokeStyle=style.ink;g.lineWidth=1;
  g.fillRect(0,0,255,48);g.strokeRect(0,0,255,48);
  if(age<1)sigil(g,style,24,24,43);
  else drawPortrait(g,o.id,24,24,43);
  g.fillStyle='#fff1c3';g.textAlign='left';g.font='bold 14px Georgia';
  g.fillText(officerName(o.id),52,17,140);
  g.fillStyle=style.ink;g.font='bold 13px Georgia';
  g.fillText(spec.spell,52,34,95);
  if(o.loyalty?.modifier&&!rematch&&b.order!=='retreat'){
    g.fillStyle=o.loyalty.modifier>0?'#adf68c':'#ffa584';
    g.fillText(o.loyalty.tier,153,34,62);
    g.fillStyle=style.ink;
  }
  g.textAlign='right';g.fillText(status,245,34,94);
  if(boost)g.fillText('+25%',245,17);
  g.fillStyle='#675934';g.fillRect(52,40,193,3);
  g.fillStyle=style.ink;g.fillRect(52,40,193*(1-o.cd/o.period),3);
  g.restore();
}
