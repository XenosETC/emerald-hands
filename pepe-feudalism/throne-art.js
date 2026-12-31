import {inDanger} from './commanders.js';
import {throneHint} from './throne-battle.js';

const tau=2*Math.PI;
const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const phaseNames=['','I · The Tithe','II · Mirrors','III · Diadem'];

function crown(g,x,y,scale){
  g.save();g.translate(x,y);g.scale(scale,scale);
  g.lineWidth=2;g.lineJoin='round';
  g.fillStyle='#ba782f';g.strokeStyle='#ffe29b';
  g.beginPath();
  for(const [a,b] of [[-17,10],[-23,-13],[-10,-4],[0,-19],[10,-4],[23,-13],[17,10]])g.lineTo(a,b);
  g.closePath();g.fill();g.stroke();
  g.fillStyle='#ffd779';g.fillRect(-16,13,32,3);
  g.rotate(Math.PI/4);g.fillStyle='#087457';g.strokeStyle='#7dffcf';
  g.fillRect(-5,-5,10,10);g.strokeRect(-5,-5,10,10);
  g.restore();
}

function trace(g,z){
  g.beginPath();
  if(z.shape==='band')g.rect(z.x-z.w/2,z.y-z.h/2,z.w,z.h);
  else{
    if(z.shape==='outside')g.rect(-10,185,1220,465);
    g.moveTo(z.x+z.r,z.y);
    g.arc(z.x,z.y,z.r,0,tau);
  }
}

// Render the collision zones themselves. Keep the outline above all units,
// including a ring around Crown's feet, so a crowded formation stays readable.
function marks(g,b,overlay){
  const t=b.throne,cast=t.cast??t.impact;
  if(!cast||(!t.cast&&b.time-cast.at>.42))return;
  const progress=Math.min(1,(b.time-cast.started)/cast.warning);
  g.save();g.beginPath();g.rect(0,196,1200,444);g.clip();
  if(!t.cast)g.globalAlpha=Math.max(0,1-(b.time-cast.at)/.42);
  for(const z of cast.zones){
    trace(g,z);
    if(overlay){
      g.strokeStyle='#4e132bea';g.lineWidth=5;g.stroke();
      g.strokeStyle=t.cast?'#ffce74':'#ffefbd';g.lineWidth=2.5;g.stroke();
      continue;
    }
    g.fillStyle=t.cast?'#9c13286e':'#ffe087c7';g.fill('evenodd');
    if(still)continue;
    g.save();
    g.setLineDash([12,8]);g.lineDashOffset=-68*progress;
    g.strokeStyle='#fff4c9';g.lineWidth=2;
    g.beginPath();
    if(z.shape==='band'){
      const f=.5*progress;
      g.rect(z.x-z.w*f,z.y-z.h*f,z.w*progress,z.h*progress);
    }else{
      const r=z.shape==='outside'?z.r+84*(1-progress):z.r*progress;
      g.arc(z.x,z.y,r,0,tau);
    }
    g.stroke();g.restore();
  }
  if(overlay&&t.cast){
    g.strokeStyle='#191328';g.lineWidth=8;
    g.beginPath();g.ellipse(b.hero.x,b.hero.y,39,16,0,0,tau);g.stroke();
    g.strokeStyle=inDanger(cast.zones,b.hero)?'#ff5940':'#72ffc4';g.lineWidth=4;g.stroke();
  }
  g.restore();
}

export function drawThroneGround(g,b){
  const t=b.throne;
  if(!t||b.siege)return;
  if(t.stage===0&&!t.summoned){
    g.save();
    for(const y of [244,576]){
      const x=136;
      g.strokeStyle='#ffcb83';g.fillStyle='#531414a6';g.lineWidth=3;
      g.beginPath();g.ellipse(x,y,45,17,0,0,tau);g.fill();g.stroke();
      g.beginPath();
      const dx=still?0:9*Math.sin(5*b.time);
      for(const i of [-12,0,12]){
        g.moveTo(x+i-6+dx,y-7);g.lineTo(x+i+dx,y);g.lineTo(x+i-6+dx,y+7);
      }
      g.stroke();
    }
    g.restore();
  }
  marks(g,b,false);
}

function ward(g,b,unit){
  g.save();g.translate(unit.x,unit.y-63);
  const angle=still?0:b.time*1.3;
  g.strokeStyle='#76fad8';g.fillStyle='#118b793d';g.lineWidth=2.5;
  g.beginPath();g.ellipse(0,0,57,69,0,0,tau);g.fill();g.stroke();
  g.fillStyle='#ffe191';
  for(let i=0;i<6;i++){
    const a=angle+i*tau/6;
    g.save();g.translate(57*Math.cos(a),69*Math.sin(a));g.rotate(a+Math.PI/4);
    g.fillRect(-4,-4,8,8);g.restore();
  }
  g.restore();
}

export function drawThroneHud(g,b){
  const t=b.throne;
  if(!t||b.siege)return;
  marks(g,b,true);
  const u=b.units.find(unit=>unit.id===t.caster);
  if(!u)return;
  const {cast}=t,warded=t.wardUntil>b.time&&u.hp>0;
  if(warded)ward(g,b,u);
  const danger=cast&&inDanger(cast.zones,b.hero);
  const tint=cast?(danger?'#ffab80':'#81ffb6'):'#ffe5a0';
  const title=cast?.name??u.captain;
  const remaining=cast?Math.max(0,cast.impact-b.time):0;
  g.save();g.translate(19,14);
  g.fillStyle='#092620f5';g.strokeStyle='#d1a663';g.lineWidth=1.5;
  g.beginPath();g.roundRect(0,0,373,99,8);g.fill();g.stroke();
  crown(g,33,31,.89);
  g.fillStyle=tint;g.font='bold 20px Georgia';g.textAlign='left';
  g.fillText(title,65,24,231);
  if(cast){
    g.textAlign='right';g.fillText(remaining.toFixed(1)+'s',361,24);
    g.fillRect(65,53,295*remaining/cast.warning,3);
  }
  g.textAlign='left';g.font='bold 16px Georgia';
  g.fillStyle=tint;g.fillText(throneHint(b),65,46,294);
  g.fillStyle='#ffedc7';g.font='bold 15px Georgia';
  g.fillText(t.stage===2?phaseNames[t.phase]:t.title,14,76,178);
  g.textAlign='right';
  g.fillStyle=warded?'#81ffda':'#ffedc7';
  g.fillText(warded?'Ward · Stagger mid-cast':Math.ceil(u.hp)+' / '+u.max+' HP',359,76,165);
  g.fillStyle='#633132';g.fillRect(14,82,345,8);
  g.fillStyle=warded?'#53f1b3':'#e8a059';g.fillRect(14,82,345*Math.max(0,u.hp/u.max),8);
  if(t.stage===2)for(const f of [.32,.68]){
    g.fillStyle='#1d1a12';g.fillRect(12+345*f,81,5,10);
    g.fillStyle='#fff2b0';g.fillRect(14+345*f,80,1.5,12);
  }
  g.restore();
}
