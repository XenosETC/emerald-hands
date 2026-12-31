import {loadArt,drawSprite} from './atlas.js';
import {LEGENDS} from './legendary.js';
import {findMantle} from './legendary-armor.js';

export const legendImage=loadArt('legends-v1.webp');
export const evolutionImage=loadArt('evolution-v1.webp');
export const mantleImage=loadArt('mantles-v1.webp');
// Rank III has taller hems and its own flare. Keep all nine clasp anchors.
const mantles=[
  [26,27,378,339,357,66],[431,25,378,344,775,65],[850,24,395,344,1198,66],
  [11,409,395,349,357,445],[424,402,389,362,775,445],[845,402,404,364,1198,445],
  [0,783,409,471,357,823],[411,780,408,474,775,823],[825,780,429,474,1198,823]
];
const mantleFrame=item=>mantles[(item.rank-1)*3+item.icon];

// Coordinates in Crown's local, right-facing pose. The body occludes the
// clasp so neither the shield nor Crown's face needs extra clipping.
export function drawMantle(g,item,pose){
  if(!mantleImage.complete||!mantleImage.naturalWidth)return;
  const [x,y,w,h,cx,cy]=mantleFrame(item);
  const [chestX,chestY]=pose.chest;
  const scale=(-chestY+18)*[.77,.86,1.045][item.rank-1]/(h-(cy-y));
  g.save();
  g.translate(chestX-10,chestY-10);
  g.rotate((item.rank===3 ? .33 : .21)+pose.armorAngle*.5);
  g.drawImage(mantleImage,x,y,w,h,(x-cx)*scale,(y-cy)*scale,w*scale,h*scale);
  g.restore();
}
const evolutions=[
  [129,0,332,504],[656,0,228,504],[1086,0,312,504],
  [117,511,356,507],[630,511,278,507],[1080,511,321,507]
];

function weaponSprite(g,icon,rank,x,y,w,h,grip=.5){
  const evolved=icon<3&&rank>1&&evolutionImage.naturalWidth;
  const rect=evolved?evolutions[(rank-2)*3+icon]:frames[icon];
  drawSprite(g,evolved?evolutionImage:legendImage,rect,x,y,w,h,grip);
}

const frames=[
  [124,1,296,508],[683,1,170,507],[1155,1,250,507],
  [58,512,422,506],[532,512,472,486],[1081,512,397,500]
];
// Pivot near the bottom of each grip. On the jade strike frame Crown's
// hand is only 21px ahead of his face, so longer tails cross his mouth.
const weapons=[
  {height:103,grip:.81},
  {height:106,grip:.84},
  {height:111,grip:.84}
];
export function drawLegend(g,id,x,y,w=78,h=110,rank=1){
  const mantle=findMantle(id);
  if(mantle)return drawSprite(g,mantleImage,mantleFrame(mantle.forms[rank-1]),x,y,w,h);
  weaponSprite(g,LEGENDS[id].icon,rank,x,y,w,h);
}
export function drawEquippedLegends(g,relics,pose,angle,rank=1){
  if(relics.shield)drawLegend(g,relics.shield,...pose.shield,58,65);
  if(!relics.weapon)return;
  const index=LEGENDS[relics.weapon].icon;
  const {height,grip}=weapons[index];
  g.save();
  g.translate(...pose.hand);g.rotate(angle);
  weaponSprite(g,index,rank,0,0,74,height,grip);
  g.restore();
}
