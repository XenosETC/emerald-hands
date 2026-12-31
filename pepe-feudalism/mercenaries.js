import {canSpendGoods,spendGoods} from './economy.js';

// Each sells their own time. Standing down preserves prepaid battles and
// a returning veteran remembers both their renown and their training.
export const MERCENARIES={
 brann:{
  slot:0,name:'Brann Redan',role:'Siegebreaker',origin:'rimewall',type:'guard',
  gold:45,goods:{stone:4},hp:212,damage:19,speed:86,range:62,
  spell:'Gatecrack',power:26,
  detail:p=>'Smash three nearby foes for '+p+'. Stun regular troops for 1 second and deal double damage to siege targets.',
  mastery:'Gatecrack hits up to five foes.'
 },
 vesper:{
  slot:1,name:'Vesper Hawkeye',role:'Sharpshooter',origin:'thornhold',type:'archer',
  gold:45,goods:{timber:4},hp:103,damage:17,speed:94,range:310,
  spell:'Three Flights',power:22,
  detail:p=>'Shoot three enemies for '+p+' each, picking off bowmen and mages first.',
  mastery:'Each arrow deals 16 extra damage to ranged troops.'
 },
 orchid:{
  slot:2,name:'Sister Orchid',role:'Battle healer',origin:'outpost',type:'holyMage',
  gold:50,goods:{grain:5},hp:114,damage:16,speed:82,range:244,
  spell:'Lotus Rain',power:26,
  detail:p=>'Heal the three most wounded allies nearby for '+p+' HP each, including Crown.',
  mastery:'Lotus Rain also restores 18 MP to Crown in range.'
 },
 nyx:{
  slot:3,name:'Nyx Emberveil',role:'Hex caster',origin:'keep',type:'shadowMage',
  gold:55,goods:{iron:5},hp:102,damage:22,speed:78,range:277,
  spell:'Black Sun',power:40,
  detail:p=>'Brand the strongest foe. After a second the mark bursts for '+p+' damage and half that to nearby enemies.',
  mastery:'Crown recovers half the damage dealt to the marked foe.'
 }
};
export const CONTRACT_LIMIT=6;
const known=id=>typeof id==='string'&&Object.hasOwn(MERCENARIES,id);
const bounded=(n,limit)=>Number.isInteger(n)&&n>=0&&n<=limit?n:0;
const rankFor=renown=>renown>=5?3:renown>=2?2:1;

export function hydrateMercenaries(s){
 const old=s.mercenaries,contracts={};
 for(const id of Object.keys(MERCENARIES)){
  const c=old?.contracts?.[id],renown=bounded(c?.renown,5);
  contracts[id]={left:bounded(c?.left,CONTRACT_LIMIT),renown,focus:renown>=2&&c?.focus==='focus'?'focus':'steel'};
 }
 const active=known(old?.active)&&contracts[old.active].left?old.active:null;
 return s.mercenaries={active,contracts};
}

export function mercenaryProgress(s,id){
 if(!known(id))return null;
 const spec=MERCENARIES[id],c=s.mercenaries.contracts[id];
 const rank=rankFor(c.renown),steel=rank>=2&&c.focus==='steel';
 return {...c,rank,next:rank===1?2:rank===2?5:null,active:s.mercenaries.active===id,
  hp:spec.hp+(rank-1)*15+(steel?35:0),damage:spec.damage+(rank-1)*2+(steel?4:0),
  power:spec.power+(rank-1)*5,period:c.focus==='focus'?4.5:6};
}

export function mercenaryQuote(s,id,term){
 if(!known(id)||!['single','company','barter'].includes(term))return null;
 const {gold,goods}=MERCENARIES[id],left=s.mercenaries.contracts[id].left;
 const battles=term==='company'?3:1;
 const price=term==='company'?gold*3-15:gold;
 const room=left+battles<=CONTRACT_LIMIT;
 if(term==='barter')return {battles,goods,room,available:room&&canSpendGoods(s,goods)};
 return {battles,gold:price,room,available:room&&Number.isSafeInteger(s.gold)&&s.gold>=price};
}

export function hireMercenary(s,id,term,inTown=false){
 if(!inTown)return false;
 const offer=mercenaryQuote(s,id,term);
 if(!offer?.available)return false;
 if(offer.goods){
  if(!spendGoods(s,offer.goods))return false;
 }else s.gold-=offer.gold;
 const m=s.mercenaries,c=m.contracts[id];
 const newHire=!c.left;
 c.left+=offer.battles;
 if(newHire&&!m.active)m.active=id;
 s.journal=MERCENARIES[id].name+(m.active===id?' marches with Crown. ':' waits in reserve. ')+remaining(c.left);
 return true;
}

export function fieldMercenary(s,id,inTown=false){
 const m=s.mercenaries;
 if(!inTown||!known(id)||!m.contracts[id].left)return false;
 m.active=m.active===id?null:id;
 s.journal=MERCENARIES[id].name+(m.active?' marches with Crown.':' stands down. All prepaid battles are saved.');
 return true;
}

export function trainMercenary(s,id,focus,inTown=false){
 if(!inTown||!known(id)||!['steel','focus'].includes(focus))return false;
 const c=s.mercenaries.contracts[id];
 if(c.renown<2||c.focus===focus)return false;
 c.focus=focus;
 s.journal=MERCENARIES[id].name+' · '+(focus==='steel'?'Steel grants 35 HP and 4 attack.':'Focus shortens the spell cooldown to 4.5 seconds.');
 return true;
}

// Volunteer post 2 sits between the allied house posts. The volunteer flag
// excludes this fighter from troop casualties, promotions and reserve limits.
export function musterMercenary(b,s){
 const id=s.mercenaries?.active;
 if(!known(id)||b.practice||b.trial||b.result||b.mercenary)return null;
 const p=mercenaryProgress(s,id);
 if(!p.left)return null;
 const {type,origin,speed,range}=MERCENARIES[id];
 const ally={id:1+Math.max(...b.units.map(u=>u.id)),mercenary:id,volunteer:2,team:0,type,origin,
  x:b.defense?224:60,y:420,hp:p.hp,max:p.hp,damage:p.damage,range,speed,
  facing:1,cd:0,flash:0,swing:0,moving:false};
 b.units.push(ally);
 b.mercenary={id,rank:p.rank,power:p.power,period:p.period,cd:2.5,casts:0,left:p.left,turn:s.war?.turn};
 return ally;
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function heal(b,target,points){
 const gain=Math.min(points,target.max-target.hp);
 if(gain<=0||target.hp<=0)return;
 target.hp+=gain;
 b.effects.push({x:target.x,y:target.y-56,text:'+'+gain,healing:true,life:.6});
}
function lotus(b,u,m){
 const targets=b.units.filter(t=>!t.team&&!t.structure&&t.hp>0&&t.hp<t.max&&distance(u,t)<=335)
  .sort((a,c)=>a.hp/a.max-c.hp/c.max).slice(0,3);
 const h=b.hero,mana=m.rank===3&&distance(u,h)<=335&&h.mp<h.maxMp;
 if(!targets.length&&!mana)return false;
 for(const t of targets){
  heal(b,t,m.power);
  b.effects.push({x:u.x,y:u.y-65,toX:t.x,toY:t.y-55,heal:true,life:.45});
 }
 if(mana){
  const gain=Math.min(18,h.maxMp-h.mp);
  h.mp+=gain;
  b.effects.push({x:h.x,y:h.y-94,text:'+'+Math.ceil(gain)+' MP',healing:true,life:.6});
 }
 return true;
}

function gatecrack(b,u,m,foes,damage){
 const targets=foes.filter(t=>distance(u,t)<=145).sort((a,c)=>distance(u,a)-distance(u,c)).slice(0,m.rank===3?5:3);
 for(const t of targets){
  damage(b,u,t,m.power*(t.structure?2:1));
  if(!t.structure&&!t.captain&&!t.commanderId&&t.hp>0)t.stagger=Math.max(t.stagger??0,1);
  b.effects.push({x:t.x,y:t.y-15,crush:true,life:.3});
 }
 return !!targets.length;
}

function flights(b,u,m,foes,damage){
 const targets=foes.filter(t=>!t.structure&&distance(u,t)<=465).sort((a,c)=>c.range-a.range).slice(0,3);
 for(const t of targets){
  damage(b,u,t,m.power+(m.rank===3&&t.range>=150?16:0));
  b.effects.push({x:u.x,y:u.y-57,toX:t.x,toY:t.y-52,arrow:true,life:.25});
 }
 return !!targets.length;
}

function mark(b,u,m,foes){
 const target=foes.filter(t=>!t.structure&&distance(u,t)<=405).sort((a,c)=>c.hp-a.hp)[0];
 if(!target)return false;
 m.brand={target:target.id,at:b.time+1};
 b.effects.push({x:u.x,y:u.y-68,toX:target.x,toY:target.y-55,spell:'shadow',life:.35});
 return true;
}

function explode(b,u,m,damage){
 const center=b.units.find(t=>t.id===m.brand.target);
 m.brand=null;
 if(!center)return;
 const hp=center.hp;
 for(const t of b.units){
  if(t.team!==1||t.structure||t.hp<=0||distance(center,t)>122)continue;
  damage(b,u,t,t===center?m.power:Math.floor(m.power/2));
 }
 if(m.rank===3)heal(b,b.hero,Math.floor((hp-center.hp)/2));
 b.effects.push({x:center.x,y:center.y,wardPulse:true,radius:122,life:.75});
}

export function stepMercenary(b,dt,damage){
 const m=b.mercenary;
 if(!m||b.result||b.practice||b.hero.hp<=0)return;
 const u=b.units.find(t=>t.mercenary===m.id);
 if(!u)return;
 // A launched hex still lands if Nyx falls or Crown orders a retreat.
 if(m.brand&&b.time>=m.brand.at)explode(b,u,m,damage);
 if(u.hp<=0||u.stagger>0||b.order==='retreat')return;
 m.cd=Math.max(0,m.cd-dt);
 if(m.cd>1e-8)return;
 const foes=b.units.filter(t=>t.team===1&&t.hp>0);
 const cast=m.id==='orchid'?lotus(b,u,m):m.id==='nyx'?mark(b,u,m,foes):
  m.id==='brann'?gatecrack(b,u,m,foes,damage):flights(b,u,m,foes,damage);
 if(!cast)return;
 m.cd=m.period;
 m.casts++;
 u.swing=.22;
 b.effects.push({x:u.x,y:u.y-128,text:MERCENARIES[m.id].spell,life:.7});
}

function remaining(left){
 return left?left+(left===1?' battle left.':' battles left.'):'Contract ended. Renew in Mercenaries.';
}

export function settleMercenary(s,b,won){
 const m=b.mercenary;
 if(!m||m.settled||b.practice||b.trial||s.mercenaries?.active!==m.id||m.turn!==s.war?.turn)return '';
 const c=s.mercenaries.contracts[m.id];
 if(!c.left||m.left!==c.left)return '';
 m.settled=true;
 c.left--;
 if(!c.left)s.mercenaries.active=null;
 if(won)c.renown=Math.min(5,c.renown+1);
 const {name,spell}=MERCENARIES[m.id],rank=rankFor(c.renown);
 const promotion=rank>m.rank?(rank===2?' · Rank II unlocked. Choose Steel or Focus':' · Rank III mastery unlocked'):'';
 return name+' · '+spell+' × '+m.casts+promotion+' · '+remaining(c.left);
}
