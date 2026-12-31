import {companyImage,companyFrames} from './mercenary-art.js';
import {guardFrames,guardImage} from './throne-guard.js';
import {eliteId,ELITES} from './elite-regiments.js';
import {eliteImage} from './elites.js';
import {commanderImage,commanderFrames} from './commander-portraits.js';
import {loadArt} from './atlas.js';
import {troopIdentity} from './regional-troops.js';
import {drawTroopFrame} from './troop-motion.js';

// Preserve the original Pepe roster. Bounds include tips, boots and shields.
// Only the overlapping frames need masks, cached on their first draw.
export const soldiers=loadArt('soldiers-v3.png');
export const castleSoldiers=loadArt('castle-troops-v1.png');
export const environmentSoldiers=loadArt('environment-troops-v1.png');
export const orderSoldiers=loadArt('orders-v1.png');
export const summonImage=loadArt('summons-v1.webp');
const summonFrames={outpost:[72,0,460,602],highpass:[668,64,473,539],jadeforest:[55,617,511,627],keep:[640,623,517,621]};
export const troopImages=[companyImage,guardImage,eliteImage,summonImage,soldiers,castleSoldiers,environmentSoldiers,orderSoldiers,commanderImage];
const sheets={
  guard:{image:soldiers,frames:[
    [54,7,367,505],[570,61,422,451],[1056,63,419,449],
    [71,551,438,439],[560,528,440,463],[1034,558,478,437]
  ]},
  courts:{image:castleSoldiers,frames:[
    [31,7,481,505],[590,1,416,511],[1052,65,431,447],
    [33,512,474,501],[571,515,434,500],[1078,535,429,480]
  ]},
  regional:{image:environmentSoldiers,frames:[
    [58,7,262,357,[[294,358,26,6]]],[421,35,261,331],[750,40,290,324],
    [60,357,258,369,[[60,357,234,7],[296,713,22,13]]],[411,386,272,342],[775,365,267,361],
    [43,712,277,364,[[43,712,253,14],[298,1046,22,30]]],[419,742,269,335],[758,739,296,337],
    [56,1045,284,386,[[56,1045,242,31]]],[410,1085,269,346],[731,1076,311,356]
  ]},
  orders:{image:orderSoldiers,frames:[
    [18,6,528,496],[573,6,368,496],[1002,39,522,464],
    [12,522,469,485],[495,522,547,487,[[1022,522,20,316]]]
  ]}
};
const cutouts = new Map();
function frameSource(image,frame) {
  const [x,y,w,h,holes] = frame;
  if (!holes) return [image,x,y,w,h];
  if (!cutouts.has(frame)) {
    const cell=document.createElement('canvas');
    cell.width=w;
    cell.height=h;
    const g=cell.getContext('2d');
    g.drawImage(image,x,y,w,h,0,0,w,h);
    for (const [left,top,width,height] of holes) g.clearRect(left-x,top-y,width,height);
    cutouts.set(frame,cell);
  }
  return [cutouts.get(frame),0,0,w,h];
}
const regiments = {
  sun:['courts',0],river:['courts',3],winter:['regional',0],
  coast:['regional',3],jade:['regional',6],frontier:['regional',9]
};
const elite = {holyKnight:0,holyMage:1,shadowKnight:2,shadowMage:3,frogGuardian:4};
const roles = {spearman:0,archer:1,guard:2};

export function drawSoldier(g,u,time,scale=1,motion=null) {
  const rank = elite[u.type];
  const region = regiments[troopIdentity(u.type,u.origin).regiment];
  const [name,row] = region ?? ['guard',u.team ? 3 : 0];
  const sheet = sheets[rank===undefined ? name : 'orders'];
  const hired=u.team===0&&companyImage.naturalWidth&&companyFrames[u.mercenary];
  const royal=u.team===1&&u.pretender&&guardImage.naturalWidth&&guardFrames[u.guardStage];
  const boss=u.team===1&&commanderImage.naturalWidth&&commanderFrames[u.commanderId];
  const summon=u.team===1&&summonImage.naturalWidth&&summonFrames[u.summonId];
  const oath=u.team===0&&ELITES[eliteId(u.type,u.origin)];
  const image=hired?companyImage:royal?guardImage:oath?eliteImage:boss?commanderImage:summon?summonImage:sheet.image;
  if (!image.complete || !image.naturalWidth) return;
  const frame = hired || royal || oath?.frame || boss || summon || sheet.frames[rank ?? (row+(roles[u.type]??0))];
  const [source,sx,sy,w,h] = frameSource(image,frame);
  const phase = motion?.phase ?? time*9+u.id;
  const bob = motion?.bob ?? (u.moving ? Math.abs(Math.sin(phase))*2 : Math.sin(time*2+u.id)*.6);
  const height = hired ? 122 : royal ? 114 : oath ? 116 : boss ? 114 : summon ? 110 : rank===undefined ? 106 : 119;
  const fit = Math.min((hired?116:boss?106:100)/w,height/h);
  g.save();
  g.translate(u.x,u.y+bob);
  g.scale((u.facing??1)*scale,scale);
  if (u.flash>0) {
    g.shadowColor='#fff5b0';
    g.shadowBlur=12*u.flash/.18;
  }
  drawTroopFrame(g,source,sx,sy,w,h,u,time,w*fit,h*fit,motion);
  // Regional troops can fight on either side. Put their allegiance on the
  // shield side so the marker leaves their face and weapon readable.
  if (u.volunteer || summon || (!royal && !boss && u.team && region && rank===undefined)) {
    g.fillStyle=hired?'#c38c17':u.volunteer?'#167886':summon?'#8c1849':'#b82926';
    g.strokeStyle='#ffe4ae';
    g.lineWidth=1.5;
    g.beginPath();
    g.moveTo(-46,-52);g.lineTo(-38,-62);g.lineTo(-30,-52);g.lineTo(-38,-42);
    g.closePath();g.fill();g.stroke();
  }
  g.restore();
}
