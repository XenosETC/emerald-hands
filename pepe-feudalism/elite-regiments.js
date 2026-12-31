// The origin travels with the soldier through the ranks, reserves and posts.
// Retain the base unit's targeting, formation, movement and rendering pose.
export const ELITES={
 outpost:{name:'Heron Phalanx',base:'spearman',origin:'elite-outpost',region:'river',cost:105,
  frame:[80,5,509,607],hp:48,damage:5,
  detail:'Long pikes reach 50 paces farther. Bronze shields absorb 3 damage per hit.'},
 highpass:{name:'Glacier Longbows',base:'archer',origin:'elite-highpass',region:'winter',cost:120,
  frame:[650,9,506,601],hp:24,damage:5,
  detail:'Every third arrow stuns an ordinary enemy for 1 second.'},
 jadeforest:{name:'Orchid Keepers',base:'holyMage',origin:'elite-jadeforest',region:'jade',cost:155,
  frame:[53,616,539,634],hp:32,damage:2,
  detail:'Restore up to 24 HP to a wounded ally every 4 seconds within 240 paces.'},
 keep:{name:'Ashen Vanguard',base:'shadowKnight',origin:'elite-keep',region:'frontier',cost:165,
  frame:[640,610,542,644],hp:45,damage:4,
  detail:'Every third sword strike deals 14 fire damage to two more foes within 105 paces.'}
};
const origins=new Map(Object.entries(ELITES).map(([id,e])=>[e.origin,id]));
export const eliteId=(type,origin)=>{
 const id=origins.get(origin);
 return id&&ELITES[id].base===type?id:null;
};
export const eliteRegion=origin=>ELITES[origins.get(origin)]?.region;
export function trainElite(u){
 const id=eliteId(u.type,u.origin);
 if(!id||u.team!==0||u.elite)return;
 u.elite=id;
 u.hp+=ELITES[id].hp;u.max+=ELITES[id].hp;u.damage+=ELITES[id].damage;
 if(id==='outpost'){u.range+=50;u.armorReduction=(u.armorReduction??0)+3;}
}

export function eliteStrike(b,u,t,dealDamage){
 if(u.elite!=='highpass'&&u.elite!=='keep')return;
 u.strikes=(u.strikes??0)+1;
 if(u.strikes%3)return;
 if(u.elite==='highpass'){
  if(t.hp<=0||t.commanderId||t.captain||t.structure)return;
  t.stagger=Math.max(t.stagger??0,1);
  b.effects.push({x:t.x,y:t.y-84,text:'FROST',life:.55});
 }else{
  const distance=v=>Math.hypot(v.x-t.x,v.y-t.y);
  const nearby=b.units.filter(v=>v!==t&&v.team===1&&v.hp>0&&!v.structure&&distance(v)<=105);
  for(const v of nearby.sort((a,c)=>distance(a)-distance(c)).slice(0,2)){
   dealDamage(b,u,v,14);
   b.effects.push({x:v.x,y:v.y-38,crush:true,life:.28});
  }
 }
}
