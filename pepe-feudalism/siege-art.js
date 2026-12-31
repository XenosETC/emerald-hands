import {drawSprite,loadArt} from './atlas.js';
import {inDanger} from './commanders.js';
import {siegeHint} from './siege.js';

export const siegeImage=loadArt('siege-v1.webp');
const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
const tau=2*Math.PI;
const frames=[[7,7,612,600],[630,7,617,611],[6,779,648,448],[725,626,405,621]];

function sprite(g,cell,x,y,width,height){
  drawSprite(g,siegeImage,frames[cell],x,y,width,height,1);
}

// Assemble the rampart from the same masonry and pennants as the gatehouse.
function wall(g,breached){
  const blit=(sx,sy,sw,sh,x,y,w,h)=>g.drawImage(siegeImage,sx,sy,sw,sh,x,y,w,h);
  g.save();
  const shade=g.createLinearGradient(845,0,1200,0);
  shade.addColorStop(0,'#21130f80');shade.addColorStop(1,'#22140d12');
  g.fillStyle=shade;g.fillRect(845,216,355,424);
  const turret=(x,y,w,h)=>{
    blit(8,8,207,94,x,y,w*207/169,h*94/592);
    blit(8,102,184,74,x,y+h*94/592,w*184/169,h*75/592);
    blit(8,176,161,424,x,y+h*168/592,w*161/169,h*424/592);
  };
  for(let x=867;x<1200;x+=83){
    for(let y=216;y<310;y+=32){
      blit(864,1047,54,57,x,y,42,33);
      blit(864,1047,54,57,x+41,y,43,33);
    }
    blit(191,177,108,39,x,178,84,31);
    blit(195,214,77,31,x,207,84,16);
  }
  g.fillStyle='#2a211c52';g.fillRect(866,219,334,94);
  turret(1012,110,60,208);
  turret(1138,100,60,218);
  for(let y=222;y<640;y+=29){
    if(breached&&y>315&&y<454)continue;
    blit(819,1046,84,58,849,y,45,30);
    blit(971,1046,77,58,893,y,44,30);
  }
  turret(841,458,102,252);
  g.restore();
}

function gatehouse(g,b,s){
  if(!siegeImage.naturalWidth)return;
  wall(g,!s);
  if(!s||s.tower.hp<=0)g.drawImage(siegeImage,774,781,354,462,844,154,90,116);
  if(!s){
    sprite(g,1,887,469,230,182);
    return;
  }
  const {gate,tower,ram}=s;
  if(tower.hp>0)sprite(g,3,tower.x+13,tower.y+5,176,161);
  sprite(g,0,gate.x+22,gate.y+13,230,182);
  if(gate.hp/gate.max<=.65)cracks(g,gate);
  const t=ram.next-b.time;
  let recoil=0;
  if(!still?.matches&&t>1.76)recoil=14*Math.sin((2.1-t)/.34*Math.PI);
  if(!still?.matches&&t>0&&t<.36)recoil=-18*Math.sin(t/.36*Math.PI);
  g.save();
  g.fillStyle='#10111366';g.beginPath();g.ellipse(ram.x,ram.y,78,14,0,0,tau);g.fill();
  if(!ram.escorted){
    g.strokeStyle='#fff2b4';g.lineWidth=2;g.setLineDash([8,8]);
    g.beginPath();g.arc(ram.x,ram.y,165,0,tau);g.stroke();
  }
  g.restore();
  sprite(g,2,ram.x+recoil,ram.y+6,165,115);
}

function barrage(g,s,t){
  const cast=s.cast??s.landing;
  if(!cast||t>cast.impact+.36)return;
  const flight=1-(cast.impact-t)/.52;
  const hit=t>=cast.impact;
  g.save();
  g.beginPath();g.rect(0,196,1200,444);g.clip();
  for(const z of cast.zones){
    g.beginPath();
    if(z.shape==='band')g.rect(z.x-z.w/2,z.y-z.h/2,z.w,z.h);
    else g.arc(z.x,z.y,z.r,0,tau);
    g.fillStyle=hit?'#ffd6828c':'#8a180c66';g.fill();
    g.lineWidth=5;g.strokeStyle='#5d110a';g.stroke();
    g.lineWidth=2;g.strokeStyle='#ffd497';g.stroke();
  }
  g.restore();
  if(still?.matches||hit||flight<0)return;
  for(const z of cast.zones){
    const x=cast.type==='bolt'?cast.x:z.x,y=cast.type==='icicles'?cast.y:z.y;
    const point=f=>[s.tower.x+(x-s.tower.x)*f,s.tower.y-112+(y-s.tower.y+112)*f-300*f*(1-f)];
    g.save();
    g.beginPath();g.moveTo(...point(Math.max(0,flight-.11)));g.lineTo(...point(flight));
    g.strokeStyle=cast.type==='icicles'?'#0070c9':cast.type==='thorns'?'#38aa46':'#ff8926';
    g.lineWidth=6;g.shadowColor=g.strokeStyle;g.shadowBlur=11;g.stroke();
    g.strokeStyle='#fff3b2';g.lineWidth=2;g.stroke();g.restore();
  }
}

function cracks(g,gate){
  g.save();
  g.translate(gate.x+22,gate.y-34);
  const split=[[0,-30],[-9,-16],[-4,-13],[-12,0],[-5,1],[-16,14],[-14,25]];
  for(const side of gate.hp/gate.max>.32?[1]:[1,-1]){
    g.save();g.scale(side,1);
    g.beginPath();
    for(const [x,y] of split)g.lineTo(x,y);
    g.lineWidth=4;g.strokeStyle='#351801';g.stroke();
    g.lineWidth=1.2;g.strokeStyle='#ffd982';g.stroke();g.restore();
  }
  g.restore();
}

// Use the battle clock for every shard and cinder, so pausing freezes the
// impact. Keep the flash localized and skip debris in reduced motion.
export function drawSiegeImpact(g,b){
  if(still?.matches)return;
  for(const e of b.effects){
    if(!e.siegeBreak)continue;
    const age=.82-e.life,gate=e.siegeBreak==='gate',r=(gate?115:82);
    g.save();g.translate(e.x,e.y);
    const glow=g.createRadialGradient(0,0,1,0,0,r);
    glow.addColorStop(0,'#fffac7');glow.addColorStop(.28,'#ffb540c9');glow.addColorStop(1,'#f8680800');
    g.globalAlpha=Math.max(0,1-age*2.8);g.fillStyle=glow;g.fillRect(-r,-r,2*r,2*r);
    for(let i=1;i<=(gate?38:22);i++){
      const angle=i*2.4,speed=140+(i*53%170),t=age*1.32;
      const x=Math.cos(angle)*speed*t;
      const y=-(96+Math.abs(Math.sin(angle))*speed)*t+425*t*t;
      if(y>(gate?60:110))continue;
      g.save();g.translate(x,y);g.rotate(angle+age*(i%3+2)*4);
      g.globalAlpha=Math.min(.94,e.life*2.6);
      const length=4+(i*7%13);
      g.fillStyle=i%3?'#804628':'#ffbb4c';g.fillRect(-length/2,-2,length,5);
      g.fillStyle=i%3?'#efc778':'#fff6c7';g.fillRect(-length/2,-2,length,1.6);
      g.restore();
    }
    g.restore();
  }
}

export function drawSiegeGround(g,b){
  if(!b.siege&&!b.breach)return;
  const elapsed=b.breach?b.time-b.breach.at:0;
  if(elapsed>=.85)return;
  g.save();
  if(!b.siege)g.globalAlpha=Math.min(1,(.85-elapsed)*2);
  gatehouse(g,b,b.siege);
  if(b.siege)barrage(g,b.siege,b.time);
  g.restore();
}

export function drawSiegeHud(g,b){
  const s=b.siege;
  if(!s)return;
  const {cast,gate,ram}=s;
  const danger=cast&&inDanger(cast.zones,b.hero);
  const tint=cast?(danger?'#ff9679':'#a2f4be'):'#ffd690';
  g.save();g.translate(19,14);
  g.fillStyle='#102222f2';g.strokeStyle=tint;g.lineWidth=1.5;
  g.beginPath();g.roundRect(0,0,373,97,7);g.fill();g.stroke();
  sprite(g,cast?3:2,39,61,60,53);
  g.font='bold 19px Georgia';g.textAlign='left';g.fillStyle=tint;
  g.fillText(cast?.name??(ram.escorted?'Ram escorted':'Ram stalled'),75,25);
  if(cast){
    g.textAlign='right';g.fillText((cast.impact-b.time).toFixed(1)+'s',359,25);
    g.fillRect(75,53,284*(cast.impact-b.time)/cast.warning,3);
  }
  g.font='15px Georgia';g.textAlign='left';g.fillStyle='#fff0cd';
  g.fillText(siegeHint(b),75,45,289);
  g.font='bold 15px Georgia';
  g.fillText('Outer gate',14,77);g.textAlign='right';
  g.fillText(Math.ceil(gate.hp)+' / '+gate.max+' HP',359,77);
  g.fillStyle='#643936';g.fillRect(14,82,345,7);
  g.fillStyle='#edac57';g.fillRect(14,82,345*gate.hp/gate.max,7);
  g.restore();
}
