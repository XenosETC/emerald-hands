// Charge belongs to this battle only. Hits on secondary targets and damage
// over time must not count as separate player inputs.
export const ULTIMATE_LEVEL=5;
export const ULTIMATE_GAIN={strike:15,skill:25,support:15,dodge:25,interrupt:30};
export const ULTIMATES={
  vanguard:{
    name:'Anvilfall',
    description:'Shield Crown for 90 damage over 6 seconds. Two hammer blows stagger foes for 78 damage within 245 paces, then 56 within 300.'
  },
  tideblade:{
    name:'Tempest Chain',
    description:'Strike a foe within 400 paces. Lightning deals 72 damage to up to six foes, then bursts for 55 damage within 145 paces of the last strike.'
  },
  warden:{
    name:'Worldroot',
    description:'Plant a tree at Crown’s feet. Each of three pulses heals allies for 24 HP and hits foes for 32 damage within 285 paces.'
  }
};

export function initUltimate(b,campaign){
  const id=b.loadout?.id??campaign.classId;
  b.ultimate=campaign.level>=ULTIMATE_LEVEL&&typeof id==='string'&&Object.hasOwn(ULTIMATES,id)
    ?{id,charge:0,spent:false,active:null}:null;
}

export function addUltimateCharge(b,event){
  const u=b.ultimate;
  if(!u||u.spent||u.charge>=100||b.result||b.hero.hp<=0||!Object.hasOwn(ULTIMATE_GAIN,event))return false;
  u.charge=Math.min(100,u.charge+ULTIMATE_GAIN[event]);
  return true;
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const foe=u=>u.team===1&&u.hp>0;

// Respect the selected enemy for the initial strike. Each subsequent bolt
// finds a fresh target from the previous impact point, even if that foe died.
function chainTarget(b,chain){
  const origin=chain??b.hero,range=chain?240:400;
  let nearest=null,best=Infinity;
  for(const unit of b.units){
    if(!foe(unit)||chain?.hit.includes(unit.id))continue;
    const d=distance(origin,unit);
    if(d>range)continue;
    if(!chain&&unit.id===b.targetId)return unit;
    if(d<best){nearest=unit;best=d;}
  }
  return nearest;
}

export function ultimateHint(b){
  if(!b||b.result||b.hero.hp<=0)return 'Battle ended.';
  const u=b.ultimate;
  if(!u)return 'Train a class and reach level '+ULTIMATE_LEVEL+'.';
  if(u.spent)return 'Ultimate used this battle.';
  if(u.charge<100)return 'Charge '+u.charge+'/100 · Strike, cast, dodge or interrupt.';
  if(b.dash)return 'Finish your dash first.';
  if(u.id==='tideblade'&&!chainTarget(b))return 'Move within 400 paces of an enemy.';
  return '';
}

function effect(b,phase,from,duration,radius,to=from){
  b.effects.push({ultimateFx:b.ultimate.id,phase,x:from.x,y:from.y,
    toX:to.x,toY:to.y,life:duration,duration,radius});
}

function arc(b,chain,unit,damage){
  effect(b,'arc',chain,.43,0,unit);
  chain.x=unit.x;chain.y=unit.y;
  chain.hit.push(unit.id);
  damage(b,b.hero,unit,72);
  chain.next+=.15;
}

export function castUltimate(b,damage){
  if(ultimateHint(b))return false;
  const {ultimate,hero}=b;
  ultimate.charge=0;
  ultimate.spent=true;
  hero.swing=.22;
  // Pin the origin. Casting never moves Crown or changes a troop order.
  const active=ultimate.active={x:hero.x,y:hero.y,next:0};
  switch(ultimate.id){
    case 'vanguard':
      hero.bastion={hp:Math.max(90,hero.bastion?.hp??0),life:6};
      active.next=.4;
      effect(b,'windup',active,.4,245);
      break;
    case 'tideblade':
      active.hit=[];
      arc(b,active,chainTarget(b),damage);
      break;
    case 'warden':
      active.next=.35;
      active.pulses=0;
      effect(b,'tree',active,3.2,285);
      break;
  }
  return true;
}

function hammerBlow(b,origin,damage){
  const final=origin.aftershock,radius=final?300:245;
  effect(b,final?'aftershock':'impact',origin,.65,radius);
  for(const u of b.units){
    if(!foe(u)||distance(u,origin)>radius)continue;
    damage(b,b.hero,u,final?56:78);
    if(u.hp<=0||u.structure)continue;
    // As with Fault Line, commanders can be interrupted but recover faster.
    const stagger=(final ? .8 : 1.2)*(u.captain||u.lord ? .5 : 1);
    u.stagger=Math.max(u.stagger??0,stagger);
    u.moving=false;
  }
  if(final)b.ultimate.active=null;
  else{origin.aftershock=true;origin.next+=.7;}
}

function advanceChain(b,chain,damage){
  const next=chain.hit.length<6&&chainTarget(b,chain);
  if(next)return arc(b,chain,next,damage);
  effect(b,'burst',chain,.68,145);
  for(const u of b.units)if(foe(u)&&distance(u,chain)<=145)damage(b,b.hero,u,55);
  b.ultimate.active=null;
}

function rootPulse(b,tree,damage){
  effect(b,'pulse',tree,.78,285);
  for(const u of b.units){
    if(u.hp<=0||distance(u,tree)>285)continue;
    if(foe(u))damage(b,b.hero,u,32);
    else if(u.team===0&&!u.structure&&u.hp<u.max){
      const amount=Math.min(24,u.max-u.hp);
      u.hp+=amount;
      b.effects.push({x:u.x,y:u.y-55,text:'+'+amount,healing:true,life:.6});
    }
  }
  if(++tree.pulses===3)b.ultimate.active=null;
  else tree.next+=1.2;
}

// Carry the fractional time into each pending stage. The main combat clock
// ages the visual effects separately and stops both clocks while paused.
export function stepUltimate(b,dt,damage){
  const u=b.ultimate;
  if(!u?.active||b.result||b.hero.hp<=0)return;
  u.active.next-=dt;
  while(u.active&&u.active.next<=1e-8){
    switch(u.id){
      case 'vanguard':hammerBlow(b,u.active,damage);break;
      case 'tideblade':advanceChain(b,u.active,damage);break;
      case 'warden':rootPulse(b,u.active,damage);break;
    }
  }
}
