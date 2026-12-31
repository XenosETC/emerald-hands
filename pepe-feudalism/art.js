import {crest} from './war-art.js';
import {CAPITALS} from './capitals.js';
import {drawSprite,loadArt} from './atlas.js';
import {CROWN_POSES} from './crown-poses.js';
export {drawSoldier} from './troop-art.js';
import {drawSnow} from './atmosphere.js';
import {drawTownLife} from './town-life.js';
import {settlementTheme,settlementLandmarks} from './settlements.js';
// Rendering only: art never changes combat or campaign state.
export const armorImage=loadArt('armory-armor-v3.webp');
export const shieldImage=loadArt('armory-shields-v3.webp');
export const equipmentImage=loadArt('armory-weapons-v3.webp');
const scenes = new Map();
export function townScene(node) {
  if(node?.id==='outpost'||node?.id==='thornhold'){
    if(!scenes.has('courts'))scenes.set('courts',loadArt('capital-courts-v1.webp'));
    return scenes.get('courts');
  }
  const theme = settlementTheme(node);
  if (!scenes.has(theme)) scenes.set(theme, loadArt('town-' + theme + '-v3.webp'));
  return scenes.get(theme);
}
export function drawTown(g,hover,selected,time,node={id:'home',kind:'town'},state=null,crown=null,townHero=null){
  g.fillStyle='#283c2e';g.fillRect(0,0,1200,640);
  const theme=settlementTheme(node);
  const scene = townScene(node);
  if (scene.complete && scene.naturalWidth) {
    if(scene===scenes.get('courts'))g.drawImage(scene,0,node.id==='outpost'?0:629,1254,625,0,0,1200,640);
    else g.drawImage(scene,0,0,1200,640);
  }
  if(CAPITALS[node.id]){
    for(const x of [486,714])crest(g,node.id,x,118,78);
  }
  const vignette=g.createRadialGradient(600,320,170,600,320,720);vignette.addColorStop(0,'#0000');vignette.addColorStop(1,'#071b2666');g.fillStyle=vignette;g.fillRect(0,0,1200,640);
  if(theme.startsWith('winter'))drawSnow(g,time);
  drawTownLife(g,node,time,state,crown,townHero,(g,index,pose)=>{const sockets=pose??CROWN_POSES[[0,1,3][index]];if(state?.shield&&!crown.relics?.shield)drawShield(g,state.shield,...sockets.shield,.8);if(state?.weapon&&!crown.relics?.weapon)drawHeldWeapon(g,state.weapon,...sockets.hand,.65);});
  // Use short service names when the original lettering would be under 9px.
  const compact = Math.min(g.canvas.clientWidth,g.canvas.clientHeight*1200/640) < 720;
  const services = {castle:'Hall',barracks:'Barracks',forge:'Forge',market:'Quests',gate:'Gate'};
  const places = settlementLandmarks(node);
  for(const p of places){
    const active=hover===p.id||selected===p.id;
    g.save();g.translate(p.x,p.y);
    g.strokeStyle=active?'#ffe1a1':'#ebdba088';g.lineWidth=active?3:1;
    g.beginPath();g.ellipse(0,12,65,26,0,0,Math.PI*2);g.stroke();
    g.fillStyle=active?'#e0bf74':'#102820f5';g.strokeStyle='#d6bb77';g.lineWidth=compact?3:1;
    g.beginPath();g.roundRect(-83,37,166,compact?44:30,5);g.fill();g.stroke();
    g.fillStyle=active?'#15261e':'#fff1c8';g.font=compact?'bold 31px Georgia':'15px Georgia';
    g.textAlign='center';g.fillText(compact?services[p.id]:p.name,0,compact?70:57,156);
    g.restore();
  }
  if(theme==='port'){g.strokeStyle='#dbf2e466';g.lineWidth=2;for(let i=0;i<3;i++){g.beginPath();g.ellipse(36+i*39,572+Math.sin(time*1.3+i)*6,25,3,0,0,Math.PI);g.stroke();}}
  const forge = places.find(place => place.id === 'forge');
  for(let i=0;i<5;i++){const phase=(time*.5+i*.2)%1;g.fillStyle=`rgba(255,180,73,${1-phase})`;g.fillRect(forge.x+Math.sin(i*4)*12,forge.y-8-phase*35,2,3);}
}
// Keep grips aligned to the animated hand sockets regardless of icon size.
const weapons = {
  sword:  {frame:[47,16,263,717], height:95, grip:.82},
  spear:  {frame:[396,16,125,717], height:130, grip:.75},
  axe:    {frame:[582,17,342,716], height:95, grip:.75},
  mace:   {frame:[926,16,281,717], height:85, grip:.75},
  dagger: {frame:[1260,196,183,537], height:62, grip:.79}
};
const shields = {oak:[13,104,406,411],jade:[435,89,428,435],holy:[883,11,336,599]};
const armor = {leather:[15,10,359,397],jade:[408,8,404,400],basalt:[831,9,404,399]};

export function drawWeaponIcon(g,id,x,y,height=110) {
  g.save();
  g.translate(x,y);
  g.rotate(-.22);
  drawSprite(g,equipmentImage,weapons[id]?.frame,0,0,72,height);
  g.restore();
}
export function drawShield(g,id,x,y,size=1) {
  drawSprite(g,shieldImage,shields[id],x,y,92,(id==='holy'?78:58)*size);
}
export function drawArmor(g,id,x,y,width=70,height=75) {
  drawSprite(g,armorImage,armor[id],x,y,width,height);
}
export function drawHeldWeapon(g,id,x,y,angle) {
  const weapon = weapons[id];
  if (!weapon) return;
  g.save();
  g.translate(x,y);
  g.rotate(angle);
  drawSprite(g,equipmentImage,weapon.frame,0,0,weapon.height,weapon.height,weapon.grip);
  g.restore();
}
