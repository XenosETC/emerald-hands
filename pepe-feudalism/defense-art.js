import {drawSprite} from './atlas.js';
import {siegeImage} from './siege-art.js';
import {dominionImage,bannerFrame} from './dominion-art.js';
import {defenseHint} from './defense.js';

const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)');
const homeBanner=bannerFrame(true);
const gate=[7,7,612,600],ram=[6,779,648,448],tower=[725,626,405,621];

function fort(g,b,d){
  if(!siegeImage.naturalWidth)return;
  const t=b.time-d.hitAt;
  const shake=!still?.matches&&t<.33?Math.sin(t*55)*(1-t/.33)*5:0;
  g.save();
  g.translate(shake,0);
  g.fillStyle='#21190855';
  g.fillRect(0,232,112,408);
  for(let y=218;y<640;y+=32){
    for(let x=0;x<97;x+=51)g.drawImage(siegeImage,850,1046,90,58,x,y,52,33);
  }
  g.fillStyle='#23130680';
  g.fillRect(0,235,103,405);
  g.save();g.translate(75,0);g.scale(-1,1);
  drawSprite(g,siegeImage,tower,0,279,106,163,1);
  g.restore();
  drawSprite(g,siegeImage,gate,76,457,172,174,1);
  drawSprite(g,siegeImage,gate,28,665,190,190,1);
  drawSprite(g,dominionImage,homeBanner,68,207,52,64);
  drawSprite(g,dominionImage,homeBanner,89,583,51,65);
  drawSprite(g,dominionImage,homeBanner,17,387,43,54);
  drawSprite(g,dominionImage,homeBanner,134,387,43,54);
  drawSprite(g,dominionImage,homeBanner,76,359,32,35);
  if(d.gate<=d.max/2){
    g.beginPath();
    for(const [x,y] of [[73,376],[55,397],[70,402],[59,421],[67,417],[55,446]])g.lineTo(x,y);
    g.lineWidth=5;g.strokeStyle='#29130d';g.stroke();
    g.lineWidth=1.25;g.strokeStyle='#ea9859';g.stroke();
  }
  g.restore();
}

export function drawDefenseRam(g,b,r){
  const d=b.defense;
  const elapsed=b.time-d.hitAt;
  const wind=d.cast?(b.time-d.cast.started)/d.cast.warning:0;
  const lean=still?.matches?0:wind>0?Math.sin(wind*Math.PI)*16:
    elapsed<.4?-20*Math.sin(elapsed*Math.PI/.4):0;
  g.save();
  if(r.moving){
    g.strokeStyle='#eeb05fb5';g.lineWidth=3;
    g.setLineDash([10,12]);g.lineDashOffset=still?.matches?0:b.time*40;
    g.beginPath();g.moveTo(191,420);g.lineTo(r.x,r.y);g.stroke();
    g.setLineDash([]);
  }
  // Put the name directly beneath this unit’s health, out of the way of
  // adjacent soldier bars and the pursuit marker above a selected target.
  g.fillStyle='#4e1712ee';g.fillRect(r.x-23,r.y-149,46,17);
  g.fillStyle='#ffedc8';g.font='bold 13px Georgia';g.textAlign='center';
  g.fillText('RAM',r.x,r.y-136);
  g.translate(r.x+lean,r.y);
  g.fillStyle=d.cast?'#a02818ba':'#251c1166';
  g.beginPath();g.ellipse(0,0,71,15,0,0,Math.PI*2);g.fill();
  if(d.cast){
    g.strokeStyle='#ffd794';g.lineWidth=2.4;g.stroke();
    g.beginPath();g.arc(0,-57,74,-Math.PI/2,Math.PI*(wind*2-.5));
    g.lineWidth=5;g.strokeStyle='#ff863d';g.stroke();
  }
  const bob=still?.matches||!r.moving?0:Math.sin(r.x/10)*1.5;
  g.scale(-1,1);
  if(r.flash>0){g.shadowColor='#ffd587';g.shadowBlur=9;}
  drawSprite(g,siegeImage,ram,0,5+bob,151,107,1);
  g.restore();
}

export function drawDefenseGround(g,b){
  const d=b.defense;
  if(!d)return;
  fort(g,b,d);
}

export function drawDefenseHud(g,b){
  const d=b.defense;
  if(!d)return;
  const color=d.cast?'#ffae77':d.gate<=d.max/3?'#ffce94':'#aaf4c0';
  g.save();g.translate(19,14);
  g.fillStyle='#102222f2';g.strokeStyle=color;g.lineWidth=1.5;
  g.beginPath();g.roundRect(0,0,373,97,7);g.fill();g.stroke();
  drawSprite(g,dominionImage,homeBanner,35,34,53,58);
  g.textAlign='left';g.fillStyle=color;g.font='bold 18px Georgia';
  g.fillText('Wave '+d.wave+' / 3',69,25);
  g.textAlign='right';g.fillStyle='#ffd983';g.font='bold 15px Georgia';
  g.fillText(d.cast?'RAM STRIKE':d.veteran?'Veteran assault':'Assault',360,25);
  g.textAlign='left';g.fillStyle='#ffebc4';g.font='15px Georgia';
  g.fillText(defenseHint(b),69,47,289);
  if(d.cast){
    g.fillStyle='#fda776';
    g.fillRect(69,54,289*Math.max(0,(d.cast.impact-b.time)/d.cast.warning),3);
  }
  g.font='bold 15px Georgia';
  g.fillText(d.tower.crew?'Gate · Posted crew':'Castle gate',14,77);
  g.textAlign='right';g.fillText(d.gate+' / '+d.max+' HP',360,77);
  g.fillStyle='#6a3830';g.fillRect(14,82,345,7);
  g.fillStyle=color;g.fillRect(14,82,345*d.gate/d.max,7);
  g.restore();
}
