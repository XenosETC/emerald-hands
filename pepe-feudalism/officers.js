import {dutyReason,disperseFollowers} from './duties.js';
import {COMMANDERS} from './commanders.js';
import {trainRegiment} from './regional-troops.js';

// One permanent commission per defeated rival. Active support is a separate
// slot from Crown and the 12 soldiers deployed on the field.
export const OFFICERS={
  outpost:{
    home:'Reedwatch',cost:100,relic:'forgehammer',quests:['crossing'],
    spell:'Cinder Rain',power:[24,30,36],regiments:['river','sun'],
    detail:n=>'Deal '+n+' damage to the selected foe or the nearest enemy and up to three others within 140 paces.'
  },
  highpass:{
    home:'Highpass Shrine',cost:110,relic:'crescentsaber',quests:['pass','pearlpass'],
    spell:'Rime Volley',power:[16,21,26],regiments:['winter','coast'],
    detail:n=>'Strike the three longest-range foes for '+n+' damage. Stun ordinary soldiers for 1.5 seconds.'
  },
  jadeforest:{
    home:'Jadefall Forest',cost:110,relic:'wildscepter',quests:['jade','river'],
    spell:'Grove Pact',power:[22,28,34],regiments:['jade','crown'],
    detail:n=>'Restore up to '+n+' HP to each of the three most wounded allies, including Crown.'
  },
  keep:{
    home:'Ashfang Keep',cost:160,relic:'furnaceshield',quests:['crown'],
    spell:'Night Harvest',power:[48,60,72],regiments:['frontier','sun'],
    detail:n=>'Hit the foe with the most HP for '+n+' damage. Crown recovers half the HP taken from living foes.'
  }
};

const ids=Object.keys(OFFICERS);
const isOfficer=id=>typeof id==='string'&&Object.hasOwn(OFFICERS,id);
const has=(list,id)=>Array.isArray(list)&&list.includes(id);
export const OFFICER_MARKS=[0,2,5];
export const officerName=id=>isOfficer(id)?COMMANDERS[id].name:'';
export const OFFICER_COOLDOWN=10;
export const FAVORED_COUNT=3;
export const COMMENDATION={cost:40,gain:15};
export const OFFICER_SEATS={outpost:'outpost',highpass:'rimewall',jadeforest:'thornhold',keep:'keep'};
export const officerRematch=(b,id)=>id===b.commander?.id||id===b.siege?.commander?.id;

// Old campaigns may have claimed these quests before legendary drops existed.
export function officerAvailable(state,id){
  if(!isOfficer(id))return false;
  const {relic,quests}=OFFICERS[id];
  return has(state.owned,id)||has(state.claims,id)||has(state.legends,relic)||
    quests.some(q=>['ready','completed'].includes(state.quests?.[q]));
}

function retained(state,id){
  return officerAvailable(state,id)&&has(state.officers,id);
}

// Regional losses, service, campaign outcomes and edicts can change loyalty.
// There is no real-time decay and a shaken commander still casts and earns XP.
export function loyaltyFor(state,id){
  const item=retained(state,id)?state.officerLoyalty?.[id]:null;
  const score=Number.isInteger(item?.score)?Math.max(0,Math.min(100,item.score)):50;
  const tier=score<=30?'Shaken':score>=80?'Sworn':'Steady';
  const modifier=tier==='Shaken'?-20:tier==='Sworn'?20:0;
  return {score,tier,modifier,commended:item?.commended===true};
}

export function officerPower(id,rank,loyalty){
  return Math.round(OFFICERS[id].power[rank-1]*(100+loyalty.modifier)/100);
}

function changeLoyalty(state,id,amount,commended){
  const before=loyaltyFor(state,id);
  const score=Math.max(0,Math.min(100,before.score+amount));
  state.officerLoyalty??={};
  state.officerLoyalty[id]={score,commended:commended??before.commended};
  const change=score-before.score;
  const delta=change?' ('+(change>0?'+':'')+change+')':'';
  return 'Loyalty '+score+delta+' · '+loyaltyFor(state,id).tier;
}

export function adjustLoyalty(state,id,amount){
 if(!retained(state,id)||!Number.isSafeInteger(amount))return '';
 return changeLoyalty(state,id,amount);
}

export function officerLoss(state,site){
  const id=ids.find(key=>OFFICER_SEATS[key]===site);
  if(!id||!retained(state,id))return '';
  return officerName(id)+' · '+changeLoyalty(state,id,-20);
}

export function commendOfficer(state,id,inTown=false){
  if(!inTown||state.officer!==id||!retained(state,id))return false;
  const {score,commended}=loyaltyFor(state,id);
  if(commended||score>=100||!Number.isInteger(state.gold)||state.gold<COMMENDATION.cost)return false;
  state.gold-=COMMENDATION.cost;
  state.journal=officerName(id)+' commended · '+changeLoyalty(state,id,COMMENDATION.gain,true);
  return true;
}

export function officerProgress(state,id){
  const count=state.officerWins?.[id];
  const wins=retained(state,id)&&Number.isSafeInteger(count)&&count>0
    ? Math.min(count,OFFICER_MARKS.at(-1)):0;
  const rank=OFFICER_MARKS.filter(mark=>wins>=mark).length;
  return {wins,rank,next:OFFICER_MARKS[rank]??null};
}

export function hydrateOfficers(state){
  state.officers=ids.filter(id=>retained(state,id));
  state.officerWins=Object.fromEntries(state.officers.map(id=>[id,officerProgress(state,id).wins]));
  state.officerLoyalty=Object.fromEntries(state.officers.map(id=>{
    const {score,commended}=loyaltyFor(state,id);
    return [id,{score,commended}];
  }));
  if(!state.officers.includes(state.officer))state.officer=null;
  return state;
}

// A first appointment hires the commander. Reassigning or standing down is free.
export function appointOfficer(state,id,inTown=false){
  if(!inTown||!officerAvailable(state,id)||(id!==state.officer&&dutyReason(state,id)))return false;
  const hired=retained(state,id);
  if(!hired){
    const cost=OFFICERS[id].cost;
    if(!Number.isInteger(state.gold)||state.gold<cost)return false;
    hydrateOfficers(state);
    state.gold-=cost;
    state.officers.push(id);
    state.officerWins[id]=0;
    state.officerLoyalty[id]={score:50,commended:false};
  }
  state.officer=hired&&state.officer===id?null:id;
  if(state.officer)disperseFollowers(state,id);
  state.journal=officerName(id)+(state.officer?' now supports Crown with '+OFFICERS[id].spell+'.':' stands down.');
  return true;
}

export function advanceOfficer(state,b){
  const id=b.officer?.id;
  if(b.practice||b.result==='defeat'||!retained(state,id)||officerRematch(b,id))return '';
  const before=officerProgress(state,id);
  state.officerWins??={};
  state.officerWins[id]=Math.min(OFFICER_MARKS.at(-1),before.wins+1);
  const {rank,wins,next}=officerProgress(state,id);
  const promo=rank>before.rank?'Promoted to rank '+rank:next?wins+' / '+next+' victories':'Rank III';
  const loyalty=changeLoyalty(state,id,b.defense?15:5,false);
  return officerName(id)+' · '+OFFICERS[id].spell+' × '+b.officer.casts+' · '+promo+' · '+loyalty;
}

export function initOfficers(b,campaign){
  for(const unit of [...b.units,...b.reserves])trainRegiment(unit);
  const id=campaign.officer;
  if(!retained(campaign,id))return;
  const {rank}=officerProgress(campaign,id);
  const loyalty=loyaltyFor(campaign,id);
  b.officer={id,rank,loyalty,power:officerPower(id,rank,loyalty),cd:3,period:3,casts:0,favored:0,impact:null};
}

function restore(b,ally,amount){
  const gain=Math.min(ally.max-ally.hp,amount);
  if(gain<=0)return;
  ally.hp+=gain;
  b.effects.push({x:ally.x,y:ally.y-70,text:'+'+gain,healing:true,life:.6});
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function cast(b,damage){
  const o=b.officer;
  const power=o.power;
  const friends=b.units.filter(u=>u.team===0&&u.hp>0&&!u.structure);
  const foes=b.units.filter(u=>u.team===1&&u.hp>0&&!(u.commanderId&&b.time<b.commander?.wardUntil));
  let targets;
  if(o.id==='jadeforest'){
    targets=friends.filter(u=>u.hp<u.max).sort((a,c)=>a.hp/a.max-c.hp/c.max).slice(0,3);
    for(const u of targets)restore(b,u,power);
  }else{
    if(!foes.length)return;
    if(o.id==='outpost'){
      const center=foes.find(u=>u.id===b.targetId)??foes.sort((a,c)=>distance(a,b.hero)-distance(c,b.hero))[0];
      const nearby=foes.filter(u=>u!==center&&distance(u,center)<=140);
      targets=[center,...nearby.sort((a,c)=>distance(a,center)-distance(c,center)).slice(0,3)];
    }else if(o.id==='highpass'){
      targets=foes.sort((a,c)=>c.range-a.range).slice(0,3);
    }else{
      targets=[foes.sort((a,c)=>c.hp-a.hp)[0]];
    }
    for(const u of targets){
      const hp=u.hp;
      damage(b,o,u,power);
      if(o.id==='highpass'&&u.hp>0&&!u.captain&&!u.commanderId&&!u.structure)u.stagger=Math.max(u.stagger??0,1.5);
      if(o.id==='keep'&&!u.structure)restore(b,b.hero,Math.floor((hp-u.hp)/2));
    }
  }
  if(!targets.length)return;
  o.impact={at:b.time,points:targets.map(({x,y})=>({x,y}))};
  o.casts++;
  o.cd=o.period=OFFICER_COOLDOWN;
}

export function stepOfficer(b,dt,damage){
  const o=b.officer;
  if(!o||b.result||(b.practice&&!b.practice.siege&&!b.practice.defense)||b.hero.hp<=0||officerRematch(b,o.id))return;
  const {regiments}=OFFICERS[o.id];
  o.favored=0;
  for(const u of b.units)if(u.team===0&&u.hp>0&&regiments.includes(u.regiment))o.favored++;
  if(b.order==='retreat')return;
  o.cd=Math.max(0,o.cd-dt*(o.favored>=FAVORED_COUNT?1.25:1));
  if(o.cd<=1e-8)cast(b,damage);
}
