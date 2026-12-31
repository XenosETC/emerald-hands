import {ULTIMATES,ultimateHint} from './ultimates.js';
export const ORDER_TEXT={follow:'Follow Crown’s march; fight nearby and regroup.',hold:'Defend assigned posts; return when enemies pull away.',attack:'Troops attack automatically. Click to move Crown or target an enemy.',retreat:'Fall back into spaced ranks without attacking.'};
function instruction(b){
 if(b.volley?.target)return 'Arrow volley on Crown! Move outside the red circle.';
 if(b.ultimate?.active)return ULTIMATES[b.ultimate.id].name+' · Active';
 if(b.breach&&b.time-b.breach.at<1.7)return 'Gate breached · Defeat the garrison';
 if(b.siege&&b.order==='attack'&&b.ultimate?.charge!==100)return b.siege.tower.hp>0?'Escort the ram for speed · Tap the tower to stop its fire':'Hit the gate or help the ram finish the breach';
 if(b.ultimate?.charge===100&&b.order==='attack'&&(!b.practice||b.practice.trainingG)){
   const name=ULTIMATES[b.ultimate.id].name;
   return 'G / '+name+' · '+(ultimateHint(b)||'Ready · Press G or tap the glowing skill');
 }
 if(b.defense&&b.order==='attack')return b.defense.cast?'Break the ram strike · Sweep (Q) or focus your attacks':'Your tower covers the left flank · Stop all three waves';
 if(!b.practice||b.practice.siege||b.order!=='attack')return ORDER_TEXT[b.order];
 const {used}=b.practice;
 if(b.loadout.v&&!used.includes('v'))return 'V / '+b.loadout.v.name+' · '+b.loadout.v.description;
 if(!used.includes('z'))return 'Z / '+b.loadout.z.name+' · Aim at the selected foe or the nearest in range';
 if(!used.includes('x')){
   const detail={fireguard:'Brace and scorch enemies close to Crown',warHorn:'Inspire allies and push enemies back',
     tripleRiposte:'Parry an incoming hit',undertow:'Pull the enemy line together',
     bloom:'Heal wounded allies near the jade mark',briarRing:'Bind enemies near the jade mark'};
   return 'X / '+b.loadout.x.name+' · '+detail[b.loadout.x.id];
 }
 return 'Practice · Clear the field or end practice to try another branch';
}
export function drawOrder(g,b){
 const split=b.commander||b.siege||b.defense||b.throne;
 g.save();g.textAlign='center';g.font='13px Georgia';
 const siegeTarget=b.siege&&b.targetId!==null;
 const text=instruction(b),x=siegeTarget?615:split?790:600;
 const width=Math.min(siegeTarget?388:split?752:1150,g.measureText(text).width+24);
 const y=b.targetId!==null?92:28;
 g.fillStyle=b.volley?.target?'#761b16ef':b.ultimate?.active||text.startsWith('G /')?'#573409ef':'#163027cf';
 g.fillRect(x-width/2,y-15,width,24);g.fillStyle='#f2dda8';g.fillText(text,x,y+2,width-20);g.restore();
}
