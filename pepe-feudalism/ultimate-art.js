import {loadArt} from './atlas.js';
import {glowCell} from './spell-art.js';

export const ultimateImage=loadArt('ultimates-v1.webp');
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
const clamp=x=>Math.max(0,Math.min(1,x));
const tau=2*Math.PI;
// The painted crest and tree grow wider across their respective rows.
const rows={
  vanguard:[0,370,0,333,687,1086,1448],
  tideblade:[380,698,0,310,669,1105,1448],
  warden:[702,1086,0,309,616,1098,1448]
};

function paint(g,id,frame,x,y,size,alpha=1,anchor=.93){
  if(!ultimateImage.naturalWidth||alpha<=0)return;
  const [top,bottom,...cols]=rows[id];
  const cell=glowCell(ultimateImage,id+frame,cols[frame],top,cols[frame+1]-cols[frame],bottom-top);
  const w=size,h=size*cell.height/cell.width;
  g.save();g.globalAlpha=clamp(alpha);
  g.drawImage(cell,x-w*.5,y-h*anchor,w,h);
  g.restore();
}

export function ultimateIcon(id){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=144;
  canvas.setAttribute('aria-hidden','true');
  const draw=()=>paint(canvas.getContext('2d'),id,2,72,74,140,1,.5);
  if(ultimateImage.naturalWidth)draw();
  else ultimateImage.addEventListener('load',draw,{once:true});
  return canvas;
}

function ripple(g,e,p,color){
  const r=e.radius;
  if(!r)return;
  const d=reduced?.matches?r:r*(1-(1-p)**3);
  g.save();g.translate(e.x,e.y);
  const fill=g.createRadialGradient(0,0,0,0,0,Math.max(1,d));
  fill.addColorStop(0,color+'00');fill.addColorStop(.83,color+'27');fill.addColorStop(1,color+'88');
  g.globalAlpha=(1-p)*.9;g.fillStyle=fill;
  g.strokeStyle=color;g.lineWidth=4;
  g.beginPath();g.arc(0,0,d,0,tau);g.fill();g.stroke();
  g.globalAlpha=(1-p)*.72;g.lineWidth=1.5;
  g.beginPath();g.arc(0,0,r,0,tau);g.stroke();
  g.restore();
}

function scatter(g,e,t,color){
  if(reduced?.matches)return;
  g.save();g.fillStyle=color;
  for(let i=0;i<23;i++){
    const p=clamp(1.22*t-(i%5)*.05);
    const a=i*2.4,d=(e.radius||90)*(.4+i%7/12)*p;
    const height=Math.sin(Math.PI*p)*(35+13*(i%6));
    const x=e.x+d*Math.cos(a),y=e.y-10+d*Math.sin(a)*.62-height;
    g.globalAlpha=Math.sin(Math.PI*p);
    g.beginPath();g.ellipse(x,y,2,5,i+3*p,0,tau);g.fill();
  }
  g.restore();
}

function lightning(g,e,p){
  const dx=e.toX-e.x,dy=e.toY-e.y,length=Math.hypot(dx,dy);
  g.save();g.translate(e.x,e.y-62);g.rotate(Math.atan2(dy,dx));
  const steps=Math.max(3,Math.round(length/15));
  g.globalAlpha=clamp((1-p)*1.5);
  g.beginPath();g.moveTo(0,0);
  for(let i=1;i<steps;i++)g.lineTo(length*i/steps,Math.sin(17*i+e.x)*12);
  g.lineTo(length,0);g.lineJoin='round';
  g.strokeStyle='#0268b7';g.lineWidth=8;g.stroke();
  g.strokeStyle='#e5ffff';g.lineWidth=3;g.stroke();g.restore();
  if(!reduced?.matches)paint(g,'tideblade',Math.min(2,Math.floor(p*4)),
    e.x+dx*clamp(p*2),e.y+dy*clamp(p*2)-5,138,1-p);
}

function draw(g,e,ground){
  const {ultimateFx:id,phase,x,y}=e,t=clamp(1-e.life/e.duration);
  const fade=clamp((1-t)*4);
  const still=reduced?.matches;
  const center=id==='vanguard'?x+(x>1020?-78:78):x;
  if(ground){
    if(phase==='tree'){
      // Place foliage behind the units and pulses in front at their feet.
      const p=still?2:Math.min(t*6,2)+clamp((t-.79)*5);
      const i=Math.floor(p),mix=p-i;
      paint(g,id,i,x,y+12,316,.9*fade*(1-mix));
      if(mix>0)paint(g,id,i+1,x,y+12,316,.9*fade*mix);
      return;
    }
    if(phase!=='windup'&&phase!=='arc')ripple(g,e,t,{vanguard:'#ff9a33',tideblade:'#63eaff',warden:'#a7ff8e'}[id]);
    return;
  }
  if(phase==='arc')return lightning(g,e,t);
  if(phase==='tree')return;
  if(phase==='windup'){
    if(!still){
      const h=210*(1-t*t);
      paint(g,id,0,center-80*(1-t),y+5-h,215,clamp(1-t*2));
      paint(g,id,1,center-80*(1-t),y+5-h,218,clamp(t*2));
    }
    return;
  }
  if(phase!=='pulse'){
    const size=phase==='aftershock'?360:phase==='burst'?270:306;
    const dissolve=still?0:clamp((t-.32)*2);
    paint(g,id,2,center,y+27,size,.92*fade*(1-dissolve));
    if(dissolve)paint(g,id,3,center,y+27,size,.85*fade*dissolve);
  }
  scatter(g,e,t,id==='tideblade'?'#e2ffff':'#ffe38b');
}

export function drawUltimateEffects(g,b,ground){
  for(const e of b.effects)if(e.ultimateFx)draw(g,e,ground);
}
