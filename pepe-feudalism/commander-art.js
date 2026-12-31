import {STAGES} from './commander-phases.js';
import {drawPortrait,commanderImage} from './commander-portraits.js';
import {COMMANDERS,commanderSpell,inDanger} from './commanders.js';
import {drawSprite,loadArt} from './atlas.js';

export const commanderMagic=loadArt('commander-magic-v1.webp');
const elements={
  outpost:{cell:0,edge:'#ffaf4d',core:'#a3330a'},
  highpass:{cell:1,edge:'#95edff',core:'#114d88'},
  jadeforest:{cell:2,edge:'#c3ff68',core:'#285e1c'},
  keep:{cell:3,edge:'#ddb3ff',core:'#64258f'}
};
const tau=Math.PI*2;
const clamp=x=>Math.max(0,Math.min(1,x));
const motion=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)');

function icon(g,style,x,y,size){
  if(!commanderMagic.naturalWidth)return;
  const w=commanderMagic.naturalWidth/2,h=commanderMagic.naturalHeight/2;
  const frame=[style.cell%2*w,Math.floor(style.cell/2)*h,w,h];
  drawSprite(g,commanderMagic,frame,x,y,size,size,.5);
}

function trace(g,z){
  g.beginPath();
  if(z.shape==='band')g.rect(z.x-z.w/2,z.y-z.h/2,z.w,z.h);
  else{
    if(z.shape==='outside')g.rect(-8,192,1216,456);
    g.moveTo(z.x+z.r,z.y);
    g.arc(z.x,z.y,z.r,0,tau);
  }
}

// Use the exact collision shapes on the ground. Only the dashed countdown
// moves; the solid boundary remains the authoritative safe/danger edge.
function warning(g,z,style,t){
  trace(g,z);
  g.globalAlpha=.21+.12*t;
  g.fillStyle=style.core;
  g.fill('evenodd');
  if(motion?.matches)return;
  g.save();
  g.globalAlpha=.8;
  g.strokeStyle='#fff2ba';g.lineWidth=2;
  g.setLineDash([10,8]);g.lineDashOffset=-50*t;
  g.beginPath();
  if(z.shape==='band'){
    const width=z.w<z.h?z.w*(1-t):z.w,height=z.h<z.w?z.h*(1-t):z.h;
    g.rect(z.x-width/2,z.y-height/2,width,height);
  }else{
    g.arc(z.x,z.y,z.r*(z.shape==='outside'?1.8-.8*t:1-t),0,tau);
  }
  g.stroke();g.restore();
}

export function drawCommanderGround(g,b){
  const c=b.commander;
  if(!c||c.defeated)return;
  const style=elements[c.id];
  g.save();
  g.beginPath();g.rect(0,196,1200,444);g.clip();
  if(c.cast){
    const {started,warning:duration,zones}=c.cast;
    const t=clamp((b.time-started)/duration);
    for(const zone of zones)warning(g,zone,style,t);
  }
  const landing=c.landing;
  if(landing&&b.time-landing.at<.36){
    g.fillStyle=style.edge;
    g.globalAlpha=.37*(1-(b.time-landing.at)/.36);
    for(const z of landing.zones){trace(g,z);g.fill('evenodd');}
  }
  g.restore();
  // Resolve spell art on the ground before drawing the units and health bars.
  if(landing&&b.time-landing.at<.52)impact(g,style,landing,(b.time-landing.at)/.52);
}

function burst(g,style,x,y,t,size){
  if(t<=0||t>=1)return;
  const launch=motion?.matches?1:1-(1-t)**3;
  g.save();g.globalAlpha=Math.min(t*8,1,2*(1-t));
  icon(g,style,x,y-size*(.1+.22*launch),size*(.52+.48*launch));
  g.fillStyle=style.edge;
  for(let i=0;!motion?.matches&&i<11;i++){
    const angle=i*2.4,range=(.25+i%3*.09)*launch*size;
    const px=x+Math.cos(angle)*range,py=y+Math.sin(angle)*range*.35-size*(.35*t+.36*Math.sin(t*Math.PI));
    g.fillRect(px,py,3,6);
  }
  g.restore();
}

function impact(g,style,landing,t){
  const {origin,zones}=landing;
  const sweep=motion?.matches?1:1-(1-t)**2;
  g.save();
  g.globalAlpha=.85*(1-t);
  g.lineCap='round';g.strokeStyle=style.edge;
  for(const z of zones){
    if(z.shape==='band'){
      const vertical=z.h>z.w;
      g.save();g.translate(origin.x,origin.y);
      if(vertical)g.rotate(Math.PI/2);
      // Two flaring rays spreading from the original target, never from
      // Crown's current position after a successful dodge.
      for(const side of [-1,1]){
        const limit=vertical?(side>0?640-origin.y:origin.y-196):(side>0?1200-origin.x:origin.x);
        const reach=side*sweep*limit;
        for(let lane=-1;lane<=1;lane++){
          g.lineWidth=lane?3:8;
          g.beginPath();g.moveTo(0,0);g.lineTo(reach,lane*24);g.stroke();
        }
        if(!motion?.matches)burst(g,style,reach,10,t,78);
      }
      g.restore();
    }else if(z.shape==='outside'){
      g.lineWidth=7;
      g.beginPath();g.arc(z.x,z.y,z.r+52*(1-sweep),0,tau);g.stroke();
      for(let i=0;i<8;i++){
        const angle=tau*i/8,r=z.r+80-33*sweep;
        burst(g,style,z.x+r*Math.cos(angle),z.y+r*Math.sin(angle),t,62);
      }
    }else burst(g,style,z.x,z.y,t,z.r*2);
  }
  if(zones[0].shape==='band')burst(g,style,origin.x,origin.y,t,172);
  g.restore();
}

function focus(g,u,style,t){
  const x=u.x+u.facing*38,y=u.y-68;
  g.save();g.translate(x,y);
  g.strokeStyle=style.edge;g.lineWidth=2;
  for(let i=0;i<3;i++){
    const a=i*tau/3+t*6;
    g.beginPath();g.arc(0,0,17+14*t,a,a+1.65);g.stroke();
  }
  icon(g,style,0,0,32+36*t);
  g.restore();
}

function ward(g,unit,style,time){
  const angle=motion?.matches?0:time*1.8;
  g.save();g.translate(unit.x,unit.y-59);
  g.strokeStyle=style.edge;g.fillStyle=style.core;g.lineWidth=2.5;
  g.globalAlpha=.19;
  g.beginPath();g.ellipse(0,0,55,70,0,0,tau);g.fill();
  g.globalAlpha=.96;g.stroke();
  g.fillStyle='#ffecac';
  for(let i=0;i<4;i++){
    const a=angle+i*tau/4;
    g.save();g.translate(55*Math.cos(a),70*Math.sin(a));g.rotate(Math.PI/4);
    g.fillRect(-4,-4,8,8);g.restore();
  }
  g.restore();
}

function stageMeter(g,b,c,style,unit){
  const stages=STAGES[c.id];
  const remaining=Math.max(0,c.wardUntil-b.time);
  const stage=c.stage;
  const summon=stages[stage-2]?.summon;
  const text=remaining?'Ward '+remaining.toFixed(1)+'s · Stagger mid-cast':
    summon?summon.name+' × '+c.summoned:'Wave at '+Math.round(stages[0].threshold*100)+'% HP';
  g.save();g.translate(19,77);
  g.fillStyle='#0b1b1afa';g.fillRect(0,0,373,43);
  g.fillStyle=style.edge;g.font='bold 15px Georgia';g.textAlign='left';
  g.fillText(['','I','II','III'][stage]+' · '+c.stageName,10,19,137);
  g.textAlign='right';g.fillStyle=remaining?'#ffda78':'#f4e1c3';
  g.fillText(text,363,19,206);
  g.fillStyle='#4d3434';g.fillRect(10,27,353,8);
  g.fillStyle=remaining?'#ffd876':style.edge;
  g.fillRect(10,27,353*clamp(unit.hp/unit.max),8);
  for(const {threshold} of stages){
    const x=10+Math.floor(threshold*353);
    g.fillStyle='#161a1d';g.fillRect(x-2,26,5,10);
    g.fillStyle='#fff0bc';g.fillRect(x,24,1.5,14);
  }
  g.restore();
}

function banner(g,b,c,style){
  const spec=COMMANDERS[c.id];
  const cast=c.cast,remaining=cast?Math.max(0,cast.impact-b.time):0;
  const danger=cast&&inDanger(cast.zones,b.hero);
  const result=c.feedback?.until>b.time?c.feedback.text:null;
  if(c.defeated&&!result)return;
  const spell=cast??commanderSpell(c);
  const title=cast?spell.name:spec.name;
  const detail=cast?(danger?spell.hint:'Safe · hold your position'):
    result??('Next · '+spell.name);
  const tail=cast?remaining.toFixed(1)+'s':'';
  g.save();g.translate(19,14);
  g.fillStyle='#112021ee';g.strokeStyle=style.edge;g.lineWidth=1.5;
  g.beginPath();g.roundRect(0,0,373,64,7);g.fill();g.stroke();
  if(!cast&&commanderImage.naturalWidth)drawPortrait(g,c.id,33,32,57);
  else icon(g,style,33,31,58);
  g.fillStyle=style.edge;g.font='bold 19px Georgia';g.textAlign='left';
  g.fillText(title,66,24,244);
  g.fillStyle='#ffefe2';g.textAlign='right';g.fillText(tail,360,24);
  g.textAlign='left';g.font='bold 16px Georgia';g.fillStyle=cast&&!danger?'#92ffb4':'#fff1ca';
  g.fillText(detail,66,46,296);
  if(cast){
    g.fillStyle=danger?'#ff685c':'#88ffaa';
    g.fillRect(66,53,294*clamp(remaining/cast.warning),4);
  }
  g.restore();
}

export function drawCommanderEffects(g,b){
  const c=b.commander;
  if(!c)return;
  const style=elements[c.id];
  if(c.cast){
    // Draw the edge over the units so a close formation cannot hide it.
    g.save();
    g.beginPath();g.rect(0,196,1200,444);g.clip();
    g.globalAlpha=.78;
    for(const zone of c.cast.zones){
      trace(g,zone);
      g.strokeStyle='#381823';g.lineWidth=5;g.stroke();
      g.strokeStyle=style.edge;g.lineWidth=3;g.stroke();
    }
    g.globalAlpha=1;
    g.beginPath();g.ellipse(b.hero.x,b.hero.y,41,18,0,0,tau);
    g.strokeStyle='#162124';g.lineWidth=7;g.stroke();
    g.strokeStyle=inDanger(c.cast.zones,b.hero)?'#ff5043':'#6dfba6';g.lineWidth=4;g.stroke();
    g.restore();
    const u=b.units.find(unit=>unit.id===c.caster);
    if(u)focus(g,u,style,motion?.matches ? .5 : clamp((b.time-c.cast.started)/c.cast.warning));
  }
  if(!c.defeated){
    const unit=b.units.find(u=>u.id===c.caster);
    if(unit){
      if(c.wardUntil>b.time)ward(g,unit,style,b.time);
      stageMeter(g,b,c,style,unit);
    }
  }
  banner(g,b,c,style);
}
