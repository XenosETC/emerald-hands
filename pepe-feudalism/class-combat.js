// Skills share the battle's fixed clock. All distances use the ground plane,
// including the origin and destination of each visual effect.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const foe=u=>u.team===1&&u.hp>0;
const leader=u=>u.captain||u.lord;
const ranges={faultLine:300,waveCut:260,jadeSpark:480,meteorHammer:380,stormSurge:360,echoStep:270,sunburst:440};
const radii={fireguard:135,warHorn:260,undertow:225,bloom:200,briarRing:175,
  meteorHammer:120,ironBastion:220,sunburst:160,sacredGrove:210};
const dashDuration=.22;
const retreatDuration=.24;
const remaining=(value,dt)=>value-dt>1e-8?value-dt:0;

function aim(b,range){
  let nearest=null,best=Infinity;
  for(const u of b.units){
    if(!foe(u))continue;
    const d=distance(b.hero,u);
    if(d>range)continue;
    if(u.id===b.targetId)return u;
    if(d<best){nearest=u;best=d;}
  }
  return nearest;
}

function skillTarget(b,id){
  // Sunburst can detonate a distant mark, but a deserted mark must not
  // waste a cast when a live target is in reach.
  if(id==='sunburst'&&b.mark&&b.units.some(u=>foe(u)&&distance(u,b.mark)<=radii.sunburst))return b.mark;
  return ranges[id]?aim(b,ranges[id]):null;
}

function inArea(b,id){
  const center=id==='undertow'?b.hero:b.mark;
  return b.units.filter(u=>{
    const eligible=id==='bloom'?u.team===0&&u.hp>0&&u.hp<u.max:foe(u);
    return eligible&&distance(u,center)<=radii[id];
  });
}

// Validation also powers the hotbar. Looking at a disabled skill never spends
// resources or changes targeting.
export function classCastHint(b,key){
  if(!b||b.result||b.hero.hp<=0)return 'Battle ended.';
  if(key!=='z'&&key!=='x'&&key!=='v')return 'Unknown skill.';
  const skill=b.loadout?.[key];
  if(!skill&&b.loadout&&key==='v')return 'Choose an ascension in town at level 4.';
  if(!skill)return b.loadout?'Choose a branch in town.':'Train a class in town.';
  if(b[key]>0)return skill.name+' recovers in '+b[key].toFixed(1)+'s.';
  if(b.hero.mp<skill.cost)return 'Need '+skill.cost+' MP.';
  if(b.dash)return b.dash.retreat?'Finish Echo Step first.':'Finish Wave Cut first.';
  const {id}=skill;
  if(ranges[id]&&!skillTarget(b,id))return 'Move within '+ranges[id]+' paces of an enemy.';
  if(id==='undertow'&&!inArea(b,id).length)return 'Move within 225 paces of an enemy.';
  if(id==='bloom'||id==='briarRing'){
    if(!b.mark)return 'Cast Jade Spark first.';
    if(!inArea(b,id).length)return id==='bloom'?'No wounded allies near the mark.':'No enemies near the mark.';
  }
  return '';
}

function fx(b,skill,end=b.hero,extra={}){
  const duration=skill.id==='waveCut' ? .5 : .7;
  b.effects.push({classFx:skill.icon,x:b.hero.x,y:b.hero.y,toX:end.x,toY:end.y,
    facing:b.hero.facing,radius:radii[skill.id]??0,life:duration,duration,...extra});
}

function heading(origin,target){
  const length=distance(origin,target);
  if(!length)return {x:origin.facing||1,y:0};
  return {x:(target.x-origin.x)/length,y:(target.y-origin.y)/length};
}

function offset(start,direction,length){
  return {
    x:Math.max(35,Math.min(1165,start.x+direction.x*length)),
    y:Math.max(230,Math.min(600,start.y+direction.y*length))
  };
}

function displace(hero,u,amount){
  if(u.structure||leader(u))return;
  // Pull to striking distance without dragging a soldier through Crown.
  const travel=amount<0 ? -Math.min(-amount,Math.max(0,distance(hero,u)-62)) : amount;
  if(!travel)return;
  const end=offset(u,heading(hero,u),travel);
  if(distance(end,u)>0)u.displacement={x:u.x,y:u.y,end,elapsed:0};
}

export function stepDisplacement(u,dt){
  const force=u.displacement;
  force.elapsed+=dt;
  const t=Math.min(1,force.elapsed/.2);
  const ease=t*(2-t);
  u.x=force.x+(force.end.x-force.x)*ease;
  u.y=force.y+(force.end.y-force.y)*ease;
  u.moving=true;
  if(t===1)u.displacement=null;
}

function shock(b,skill,target,damage){
  const dir=heading(b.hero,target);
  fx(b,skill,{x:b.hero.x+dir.x*ranges.faultLine,y:b.hero.y+dir.y*ranges.faultLine});
  for(const u of b.units){
    if(!foe(u))continue;
    const x=u.x-b.hero.x,y=u.y-b.hero.y,forward=x*dir.x+y*dir.y;
    if(forward<0||forward>ranges.faultLine+1e-8||Math.abs(x*dir.y-y*dir.x)>47)continue;
    damage(b,b.hero,u,skill.power);
    if(u.hp<=0||u.structure)continue;
    const duration=(skill.upgraded?1.5:1)*(leader(u) ? .5 : 1);
    u.stagger=Math.max(u.stagger??0,duration);
    u.moving=false;
  }
}

function beginDash(b,skill,target){
  const {hero}=b;
  const end=offset(hero,heading(hero,target),distance(hero,target)+62);
  b.dash={x:hero.x,y:hero.y,end,elapsed:0,hit:new Set(),power:skill.power};
  b.target=null;b.targetId=null;b.attack=false;
  fx(b,skill,end,{travelTime:dashDuration});
}

// Sweep each segment of the dash once. A short frame cannot cause extra hits
// and a long frame cannot skip a thin formation.
function advanceDash(b,dt,damage){
  const {hero,dash}=b;
  dash.elapsed+=dt;
  const t=Math.min(1,dash.elapsed/(dash.retreat?retreatDuration:dashDuration));
  const start={x:hero.x,y:hero.y};
  hero.x=dash.x+(dash.end.x-dash.x)*t;
  hero.y=dash.y+(dash.end.y-dash.y)*t;
  hero.moving=true;
  if(t===1)b.dash=null;
  if(dash.retreat)return;
  const dx=hero.x-start.x,dy=hero.y-start.y;
  for(const u of b.units){
    if(!foe(u)||dash.hit.has(u.id))continue;
    const projection=((u.x-start.x)*dx+(u.y-start.y)*dy)/(dx*dx+dy*dy||1);
    const along=Math.min(1,Math.max(0,projection));
    if(Math.hypot(u.x-start.x-along*dx,u.y-start.y-along*dy)>52)continue;
    dash.hit.add(u.id);
    damage(b,hero,u,dash.power);
  }
}

function heal(b,u,power){
  const amount=Math.min(power,u.max-u.hp);
  if(amount<=0)return;
  u.hp+=amount;
  b.effects.push({x:u.x,y:u.y-55,text:'+'+amount,healing:true,life:.6});
}

// Shield absorption applies after armor. Excess damage breaks through,
// and displaced or newly deployed allies never inherit an existing shield.
export function absorbBastion(target,damage){
  const barrier=target.bastion;
  if(!barrier)return damage;
  const blocked=Math.min(barrier.hp,damage);
  barrier.hp-=blocked;
  if(barrier.hp===0)target.bastion=null;
  return damage-blocked;
}

function blast(b,skill,center,damage){
  const hammer=skill.id==='meteorHammer';
  fx(b,skill,center);
  for(const u of b.units){
    if(!foe(u)||distance(u,center)>radii[skill.id])continue;
    const bonus=hammer?(u.stagger>0?22:0):(u.root>0?18:0);
    damage(b,b.hero,u,skill.power+bonus);
    if(hammer&&skill.augment===2&&u.hp>0&&!u.structure){
      u.stagger=Math.max(u.stagger??0,leader(u) ? .6 : 1.2);
      u.moving=false;
    }
  }
  if(!hammer&&skill.augment===2)b.mark={x:center.x,y:center.y,life:7};
}

function arc(b,target,damage){
  const storm=b.storm,skill=b.loadout.v;
  fx(b,skill,target,{x:storm.x,y:storm.y});
  damage(b,b.hero,target,skill.power);
  if(skill.augment===2)b.x=remaining(b.x,1);
  storm.x=target.x;storm.y=target.y;
  storm.hit.add(target.id);
  if(storm.hit.size>=4)b.storm=null;
}

function stepStorm(b,dt,damage){
  const storm=b.storm;
  storm.next-=dt;
  while(b.storm&&storm.next<=1e-8){
    let next=null,nearest=Infinity;
    for(const u of b.units){
      if(!foe(u)||storm.hit.has(u.id))continue;
      const d=distance(u,storm);
      if(d<=185&&d<nearest){next=u;nearest=d;}
    }
    if(!next){b.storm=null;return;}
    arc(b,next,damage);
    storm.next+=.11;
  }
}

function stepGrove(b,dt){
  const grove=b.grove,skill=b.loadout.v;
  const previous=grove.life;
  grove.life=remaining(previous,dt);
  const ticks=Math.ceil(previous-1e-8)-Math.ceil(grove.life-1e-8);
  if(ticks){
    for(const u of b.units){
      if(u.team!==0||u.hp<=0||distance(u,grove)>grove.radius)continue;
      heal(b,u,skill.power*ticks);
      if(u.hero&&skill.augment===2)u.mp=Math.min(u.maxMp,u.mp+6*ticks);
    }
  }
  if(!grove.life)b.grove=null;
}

export function castSkill(b,key,damage){
  if(classCastHint(b,key))return false;
  const skill=b.loadout[key],{id,power}=skill,{hero}=b;
  const target=skillTarget(b,id);
  if(target&&target.x!==hero.x)hero.facing=Math.sign(target.x-hero.x);
  switch(id){
    case 'faultLine':
      shock(b,skill,target,damage);
      break;
    case 'fireguard':
      hero.fireguard=4;
      fx(b,skill);
      break;
    case 'warHorn':
      for(const u of b.units){
        const d=distance(hero,u);
        if(u.team===0&&u.hp>0&&d<=radii.warHorn)u.warHorn=6;
        if(foe(u)&&d<=150)displace(hero,u,85);
      }
      fx(b,skill);
      break;
    case 'waveCut':
      beginDash(b,skill,target);
      break;
    case 'tripleRiposte':
      hero.parry=3;
      fx(b,skill);
      break;
    case 'undertow':
      for(const u of inArea(b,id)){
        damage(b,hero,u,power);
        if(u.hp>0)displace(hero,u,-165);
      }
      fx(b,skill);
      break;
    case 'jadeSpark':
      b.mark={x:target.x,y:target.y,life:7};
      damage(b,hero,target,power);
      fx(b,skill,target);
      break;
    case 'bloom':
      for(const u of inArea(b,id))heal(b,u,power);
      fx(b,skill,b.mark);
      break;
    case 'meteorHammer':
    case 'sunburst':
      blast(b,skill,target,damage);
      break;
    case 'ironBastion':
      for(const u of b.units){
        if(u.team!==0||u.hp<=0||distance(u,hero)>radii.ironBastion)continue;
        u.bastion={hp:Math.max(power,u.bastion?.hp??0),life:Math.max(5,u.bastion?.life??0)};
        if(skill.augment===2)heal(b,u,22);
      }
      fx(b,skill);
      break;
    case 'stormSurge':
      b.storm={x:hero.x,y:hero.y,hit:new Set(),next:.11};
      arc(b,target,damage);
      break;
    case 'echoStep':{
      const end=offset(hero,heading(hero,target),-170);
      b.dash={x:hero.x,y:hero.y,end,elapsed:0,retreat:true};
      b.target=null;b.targetId=null;b.attack=false;
      damage(b,hero,target,power);
      b.echo={target,next:.35};
      if(skill.augment===2)b.z=0;
      fx(b,skill,end,{travelTime:retreatDuration});
      break;
    }
    case 'sacredGrove':
      b.grove={x:hero.x,y:hero.y,radius:radii.sacredGrove,life:5};
      fx(b,skill);
      break;
    case 'briarRing':
      for(const u of inArea(b,id)){
        damage(b,hero,u,power);
        if(!u.structure&&u.hp>0)u.root=(skill.upgraded?3:2)*(leader(u) ? .5 : 1);
      }
      fx(b,skill,b.mark);
      break;
    default:return false;
  }
  hero.mp-=skill.cost;
  b[key]=skill.cooldown*Math.max(.5,1-(b.attributes?.WIS??0)*.02);
  hero.swing=.22;
  return true;
}

export function parryHit(b,attacker,damage){
  const {hero}=b,skill=b.loadout.x;
  hero.parry=0;
  hero.swing=.22;
  if(attacker.x!==hero.x)hero.facing=Math.sign(attacker.x-hero.x);
  b.riposte={target:attacker,next:.13,left:2};
  fx(b,skill,attacker,{counter:true});
  damage(b,hero,attacker,skill.power);
}

export function stepClassSkills(b,dt,damage){
  if(!b.loadout)return false;
  b.z=remaining(b.z,dt);
  b.x=remaining(b.x,dt);
  b.v=remaining(b.v,dt);
  const {hero}=b;
  if(b.storm)stepStorm(b,dt,damage);
  if(b.grove)stepGrove(b,dt);
  if(b.echo){
    b.echo.next=remaining(b.echo.next,dt);
    const target=b.echo.target;
    if(!b.echo.next&&foe(target)){
      fx(b,b.loadout.v,target,{echo:true});
      damage(b,hero,target,b.loadout.v.power);
    }
    if(!b.echo.next||!foe(target))b.echo=null;
  }
  if(b.mark){
    b.mark.life=remaining(b.mark.life,dt);
    if(!b.mark.life)b.mark=null;
  }
  if(hero.fireguard>0){
    const previous=hero.fireguard;
    hero.fireguard=remaining(previous,dt);
    // The count changes exactly four times, including at expiration.
    const ticks=Math.ceil(previous-1e-8)-Math.ceil(hero.fireguard-1e-8);
    if(ticks)for(const u of b.units){
      if(foe(u)&&distance(u,hero)<=radii.fireguard)damage(b,hero,u,b.loadout.x.power*ticks);
    }
  }
  if(hero.parry>0)hero.parry=remaining(hero.parry,dt);
  const counter=b.riposte;
  if(counter){
    counter.next-=dt;
    while(counter.left&&counter.next<=0&&foe(counter.target)){
      damage(b,hero,counter.target,b.loadout.x.power);
      hero.swing=.22;
      counter.next+=.13;
      counter.left--;
    }
    if(!counter.left||!foe(counter.target))b.riposte=null;
  }
  for(const u of b.units){
    if(u.bastion){
      u.bastion.life=remaining(u.bastion.life,dt);
      if(!u.bastion.life)u.bastion=null;
    }
    if(u.root>0)u.root=remaining(u.root,dt);
    if(u.warHorn>0)u.warHorn=remaining(u.warHorn,dt);
  }
  if(!b.dash)return false;
  advanceDash(b,dt,damage);
  return true;
}
