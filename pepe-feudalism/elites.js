import {detachedCount} from './expedition-status.js';
import {ELITES} from './elite-regiments.js';
import {eliteUnlocked} from './oaths.js';
import {loadArt,drawSprite} from './atlas.js';
export {ELITES};

export const eliteImage=loadArt('oathguard-v1.webp');
export function drawElite(canvas,id){
 const paint=()=>drawSprite(canvas.getContext('2d'),eliteImage,ELITES[id].frame,
  canvas.width/2,canvas.height/2,canvas.width,canvas.height);
 if(eliteImage.naturalWidth)paint();
 else eliteImage.addEventListener('load',paint,{once:true});
}

export function eliteReason(s,id,inTown=false){
 if(!eliteUnlocked(s,id))return 'Complete the oath first';
 if(!inTown)return 'Visit a settlement';
 if(s.army.length+detachedCount(s)>=36)return 'Warband full';
 const cost=ELITES[id].cost;
 if(!Number.isSafeInteger(s.gold)||s.gold<0)return 'Treasury unavailable';
 return s.gold>=cost?'':'Need '+(cost-s.gold)+' more gold';
}

export function recruitElite(s,id,inTown=false){
 if(eliteReason(s,id,inTown))return false;
 const unit=ELITES[id];
 s.gold-=unit.cost;
 s.army.push(unit.base);
 s.armyOrigins.push(unit.origin);
 s.armyXp.push(0);
 s.journal='A soldier from the '+unit.name+' has joined your warband.';
 return true;
}
