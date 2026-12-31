import {loadArt} from './atlas.js';

// The painted frames have different widths. Measure each row independently so
// neighboring effects never flash at a cell boundary. Anchors are in world space.
export const spellArt=['vanguard','tideblade','warden','ascend1','ascend2'].map(id=>loadArt('spell-'+id+'-v1.webp'));
const rows=[
  [66,320,0,323,705,1081,1448], [388,676,0,331,702,1085,1448], [684,1062,0,312,673,1100,1448],
  [8,359,0,313,663,1084,1448], [392,728,0,302,669,1102,1448], [742,1085,0,296,665,1090,1448],
  [55,329,0,334,714,1100,1448], [346,716,0,343,706,1095,1448], [732,1084,0,345,704,1085,1448],
  [0,371,0,347,707,1081,1448],[400,721,0,355,711,1082,1448],[757,1086,0,319,717,1080,1448],
  [0,334,0,330,712,1100,1448],[341,676,0,348,697,1097,1448],[680,1086,0,348,683,1093,1448]
];
const clamp=t=>Math.min(1,Math.max(0,t));
const ease=t=>1-(1-clamp(t))**3;
const mix=(a,b,t)=>a+(b-a)*t;
const motion=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)');
const colors=['#ffbc46','#77edff','#acff73'];

// A few luminous strokes run into the atlas gutters. Taper them once per
// cell, offscreen, so the glow never ends at a visible rectangular edge.
const glows=new Map();
export function glowCell(image,key,x,y,w,h){
  if(glows.has(key))return glows.get(key);
  const cell=document.createElement('canvas');
  cell.width=w;cell.height=h;
  const g=cell.getContext('2d');
  g.drawImage(image,x,y,w,h,0,0,w,h);
  g.globalCompositeOperation='destination-in';
  for(const [dx,dy] of [[w,0],[0,h]]){
    const mask=g.createLinearGradient(0,0,dx,dy);
    mask.addColorStop(0,'transparent');mask.addColorStop(.13,'black');
    mask.addColorStop(.87,'black');mask.addColorStop(1,'transparent');
    g.fillStyle=mask;g.fillRect(0,0,w,h);
  }
  glows.set(key,cell);
  return cell;
}

function frame(g,id,i,size,alpha,anchor){
  const image=spellArt[Math.floor(id/3)];
  if(!image.naturalWidth||alpha<=0)return;
  const [top,bottom,...columns]=rows[id];
  const w=columns[i+1]-columns[i],h=bottom-top;
  const scale=size/Math.max(w,h);
  g.globalAlpha=alpha;
  if(id>=9){
    const cell=glowCell(image,id*4+i,columns[i],top,w,h);
    g.drawImage(cell,-w*scale/2,-h*scale*anchor,w*scale,h*scale);
    return;
  }
  g.drawImage(image,columns[i],top,w,h,-w*scale/2,-h*scale*anchor,w*scale,h*scale);
}

export function ascensionIcon(id){
  const canvas=document.createElement('canvas');
  canvas.width=120;canvas.height=108;
  canvas.setAttribute('aria-hidden','true');
  const img=spellArt[Math.floor(id/3)];
  const paint=()=>{
    const g=canvas.getContext('2d');
    g.translate(60,54);
    frame(g,id,2,105,1,.5);
  };
  if(img.naturalWidth)paint();
  else img.addEventListener('load',paint,{once:true});
  return canvas;
}

function sprite(g,id,t,x,y,size,angle=0,alpha=1,anchor=.5){
  const still=motion?.matches;
  const progress=still?2:clamp(t*1.18)*3;
  const i=Math.floor(progress),p=progress-i;
  const fade=alpha*clamp(t*12)*clamp((1-t)*4);
  g.save();g.translate(x,y);g.rotate(angle);
  frame(g,id,i,size,fade*(1-p),anchor);
  if(p>0)frame(g,id,i+1,size,fade*p,anchor);
  g.restore();
}

// Phase and scatter depend only on the simulation clock. No new random
// positions between frames, and no independent timers during a paused fight.
function sparks(g,x,y,t,r,color,n=12){
  if(motion?.matches)return;
  g.save();g.fillStyle=color;
  for(let j=0;j<n;j++){
    const p=clamp((t-j%4*.06)*1.28);
    const theta=j*2.4,d=r*ease(p)*(.5+j%5*.12);
    const u=x+Math.cos(theta)*d,v=y+Math.sin(theta)*d*.4-58*p;
    g.globalAlpha=Math.sin(p*Math.PI);
    g.fillRect(u-1,v-2,2+(j%3),4+(j%4));
  }
  g.restore();
}

function ring(g,x,y,r,color,opacity=1){
  g.save();g.strokeStyle=color;g.lineWidth=2;g.globalAlpha=opacity;
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();g.restore();
}

function spell(g,e,hero,preview=false){
  const id=e.classFx,t=clamp(1-e.life/e.duration),dx=e.toX-e.x,dy=e.toY-e.y;
  const a=Math.atan2(dy,dx),reach=Math.hypot(dx,dy);
  const tint=colors[id<9?Math.floor(id/3):Math.floor((id-9)/2)],s=e.radius||150;
  switch(id){
    case 9:{
      const fall=motion?.matches?1:ease(t*4);
      const y=e.toY-(1-fall)*175;
      sprite(g,id,t,e.toX,y+18,211,0,.95,.88);
      if(fall===1)sparks(g,e.toX,e.toY-18,t,138,tint,24);
      break;
    }
    case 10:{
      const size=220+88*ease(t*2);
      sprite(g,id,t,e.x,e.y+18,size,0,.63,.9);
      sparks(g,e.x,e.y-50,t,150,'#ffec85',16);
      break;
    }
    case 11:{
      const fade=clamp(1-t*1.3);
      const steps=Math.max(2,Math.ceil(reach/21));
      g.save();g.translate(e.x,e.y-60);g.rotate(a);
      g.beginPath();g.moveTo(0,0);
      for(let i=1;i<steps;i++)g.lineTo(reach*i/steps,Math.sin(i*17+Math.floor(t*10))*10);
      g.lineTo(reach,0);
      g.strokeStyle='#0377cd';g.globalAlpha=fade;g.lineWidth=6;g.stroke();
      g.strokeStyle='#ecffff';g.lineWidth=2;g.stroke();g.restore();
      sprite(g,id,t,e.x+dx/2,e.y+dy/2-60,Math.max(74,reach),a,.76);
      sparks(g,e.toX,e.toY-48,t,55,'#a7ffff');
      break;
    }
    case 12:{
      const p=e.echo?1:clamp(t*e.duration/e.travelTime);
      sprite(g,id,t,e.x+dx*p,e.y+dy*p-58,e.echo?185:151,e.echo?0:a,.88);
      sparks(g,e.x+dx*p,e.y+dy*p,t,72,tint);
      break;
    }
    case 13:
      sprite(g,id,t,e.toX,e.toY-53,111+129*ease(t*2),0,.88);
      sparks(g,e.toX,e.toY-45,t,174,'#fff384',24);
      break;
    case 14:
      sprite(g,id,t,e.x,e.y+16,160+117*ease(t*2),0,.86,.92);
      sparks(g,e.x,e.y-55,t,150,tint,22);
      break;
    case 0:{
      // Grow the fault along the hit corridor, with the first crack at Crown.
      const length=reach*(.45+.55*ease(t*2.5));
      sprite(g,id,t,e.x+Math.cos(a)*length*.49,e.y+Math.sin(a)*length*.49,length,a,.96,.84);
      sparks(g,e.x+dx*ease(t*2),e.y+dy*ease(t*2),t,68,tint);
      break;
    }
    case 1:
      sprite(g,id,t,hero.x,hero.y+12,200+42*ease(t),0,.65,.92);
      sparks(g,hero.x,hero.y-58,t,120,tint);
      break;
    case 2:
    case 5:{
      const r=s*(id===2?ease(t*1.65):1-.65*ease(t));
      sprite(g,id,t,e.x,e.y,r*2,id===5?(t-.35)*.48:0,.86,id===2?.63:.5);
      sparks(g,e.x,e.y,t,r,tint,22);
      break;
    }
    case 3:{
      const p=clamp(t*e.duration/e.travelTime);
      const x=mix(e.x,e.toX,p),y=mix(e.y,e.toY,p)-55;
      sprite(g,id,t,x,y,175+48*ease(t),a,.96);
      sparks(g,x,y,t,95,tint);
      break;
    }
    case 4:
      sprite(g,id,t,e.toX,e.toY-62,e.counter||preview?212:144,0,e.counter||preview?1:.65);
      sparks(g,e.toX,e.toY-60,t,100,tint);
      break;
    case 6:{
      const p=clamp(t*2.6);
      sprite(g,id,t,mix(e.x,e.toX,p),mix(e.y,e.toY,p)-57-30*Math.sin(Math.PI*p),174,a);
      if(p>=1)sparks(g,e.toX,e.toY-53,(t-.38)*1.6,86,tint);
      break;
    }
    case 7:
    case 8:
      sprite(g,id,t,e.toX,e.toY+26,(id===7?242:320)*(.68+.32*ease(t*2)),0,.88,.84);
      sparks(g,e.toX,e.toY-38,t,s,tint,22);
      break;
  }
}

export function drawSpellGround(g,b){
  if(!b.loadout)return;
  if(b.grove){
    const {x,y,radius,life}=b.grove;
    ring(g,x,y,radius,'#c9ff8c',.8);
    sprite(g,14,.5,x,y+8,204,0,.48*clamp(life*3),.92);
    sparks(g,x,y-45,1-life%1,radius,'#ceff78');
  }
  if(b.mark){
    const {x,y,life}=b.mark;
    const r=b.loadout.x?.id==='bloom'?200:175;
    ring(g,x,y,r,'#adff87',.45);
    g.save();g.translate(x,y);g.lineWidth=4;g.strokeStyle='#124527';g.fillStyle='#bcff84';
    g.beginPath();g.moveTo(0,-21);g.lineTo(12,0);g.lineTo(0,21);g.lineTo(-12,0);
    g.closePath();g.stroke();g.fill();
    g.beginPath();g.arc(0,0,25,-Math.PI/2,Math.PI*(2*life/7-.5));g.strokeStyle='#c3ff72';g.stroke();g.restore();
  }
  if(b.hero.fireguard>0)ring(g,b.hero.x,b.hero.y,135,'#ffad31',.84);
  for(const e of b.effects)if(e.classFx===2||e.classFx===5)spell(g,e,b.hero);
}

export function drawSpellEffects(g,b){
  if(b.loadout){
    for(const u of b.units){
      if(u.hp<=0)continue;
      if(u.bastion?.hp){
        g.save();g.lineWidth=2;g.strokeStyle='#ffdd70';
        g.beginPath();g.ellipse(u.x,u.y-47,55,68,0,0,Math.PI*2);g.stroke();

        g.restore();
      }
      if(u.root>0||u.warHorn>0||u.parry>0){
        g.save();g.strokeStyle=u.root?'#52832b':u.parry?'#92f3ff':'#ffd147';
        g.lineWidth=3;
        g.beginPath();g.ellipse(u.x,u.y,31,11,0,0,Math.PI*2);g.stroke();g.restore();
      }
      if(u.root>0)sprite(g,8,.32,u.x,u.y+7,72,0,.9,.9);
    }
    const h=b.hero;
    if(h.fireguard>0)sprite(g,1,.44,h.x,h.y+8,182,0,.24,.94);
  }
  for(const e of b.effects){
    if(e.classFx!==undefined&&e.classFx!==2&&e.classFx!==5)spell(g,e,b.hero);
    if(e.potionFx){
      const hp=e.potionFx==='potion',t=1-e.life/e.duration;
      const color=hp?'#ff9987':'#85dcff';
      sparks(g,e.x,e.y-52,t,65,color,16);
      g.save();g.font='bold 21px Georgia';g.textAlign='center';g.lineWidth=4;
      g.strokeStyle='#101d27';g.fillStyle=color;g.globalAlpha=clamp((1-t)*4);
      const label='+'+Math.round(e.amount)+(hp?' HP':' MP');
      g.strokeText(label,e.x,e.y-108-48*t);g.fillText(label,e.x,e.y-108-48*t);g.restore();
    }
  }
}

// The class scroll reuses the in-game effect without creating a battle.
let sequence=0;
export function previewSpell(canvas,id,repaint){
  if(motion?.matches||!rows[id])return;
  const token=String(++sequence);
  canvas.dataset.animation=token;
  const image=spellArt[Math.floor(id/3)];
  const start=()=>{
    const begin=performance.now(),g=canvas.getContext('2d');
    const ranged=[0,3,4,6,9,11,12,13].includes(id);
    const e={classFx:id,x:277,y:315,toX:ranged?485:277,toY:ranged?270:315,
      duration:.85,travelTime:.45,radius:180};
    function draw(now){
      if(!canvas.isConnected||canvas.dataset.animation!==token)return;
      repaint();
      e.life=e.duration-(now-begin)/1000;
      if(e.life<=0){canvas.dataset.animation='';return;}
      spell(g,e,e,true);
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  };
  if(image.naturalWidth)start();else image.decode().then(start).catch(()=>{});
}
