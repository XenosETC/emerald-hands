import {inDanger} from './commanders.js';

// A castle has an outer wall and a courtyard. Use ordinary enemy structures
// for the wall so melee, ranged attacks, spells and click targeting all work.
const forts={
  outpost:{gate:420,tower:120,damage:24,shots:['shot','bolt']},
  rimewall:{gate:530,tower:145,damage:26,shots:['icicles','bolt']},
  thornhold:{gate:565,tower:145,damage:28,shots:['thorns','shot']},
  keep:{gate:700,tower:195,damage:36,shots:['salvo','bolt','salvo']}
};

function structure(id,origin,kind,name,y,hp){
  return {id,team:1,origin,type:'guard',siege:true,structure:kind,name,x:865,y,
    hp,max:hp,damage:0,range:0,speed:0,cd:0,flash:0,swing:0,moving:false,facing:-1};
}

export function configureSiege(b,destination=b.destination){
  if(b.practice||b.siege||b.breach||b.result)return false;
  const garrison=b.units.filter(u=>u.team===1);
  if(!garrison.length)return false;
  if(!Object.hasOwn(forts,destination))return false;
  const spec=forts[destination];
  const id=1+Math.max(...b.units.map(u=>u.id));
  const gate=structure(id,b.enemyOrigin,'gatehouse','Castle gate',456,spec.gate);
  const tower=structure(id+1,b.enemyOrigin,'ballista','Ballista tower',266,spec.tower);
  b.siege={gate,tower,spec,ram:{x:350,y:482,escorted:true,next:0},ramHits:0,
    hits:0,dodges:0,cast:null,next:b.time+1.25,shot:0,started:b.time,
    garrison,commander:b.commander,reserves:b.enemyReserves,reserveCd:b.enemyReinforcementCd};
  b.units=[...b.units.filter(u=>u.team===0),gate,tower];
  b.commander=null;
  b.enemyReserves=[];
  return true;
}

function breach(b,s){
  b.effects.push({siegeBreak:'gate',x:s.gate.x+21,y:s.gate.y-47,life:.82});
  // Keep all allied positions, injuries, ability timers, orders and XP. Only
  // the untouched defenders get a fresh entrance clock and a short approach.
  b.units=[...b.units.filter(u=>!u.siege),...s.garrison];
  for(const u of s.garrison)u.x=Math.min(1150,u.x+110);
  b.enemyReserves=s.reserves;
  b.enemyReinforcementCd=s.reserveCd;
  b.commander=s.commander;
  if(b.commander)b.commander.next+=b.time-s.started;
  if(b.targetId===s.tower.id||b.targetId===s.gate.id){
    b.targetId=null;b.attack=false;
  }
  b.breach={at:b.time,duration:b.time-s.started,ramHits:s.ramHits,
    towerDestroyed:s.tower.hp<=0,dodges:s.dodges,hits:s.hits};
  b.siege=null;
}

// Any nearby soldier can drive the ram. Guiding it with Crown speeds it up.
// If left behind, both the tower and the gate can still be attacked directly.
function escort(b,s,dt,damage){
  const {ram,gate}=s;
  const nearby=u=>u.team===0&&u.hp>0&&Math.hypot(u.x-ram.x,u.y-ram.y)<=165;
  ram.escorted=b.units.some(nearby);
  if(!ram.escorted)return;
  const stop=gate.x-92;
  ram.x=Math.min(stop,ram.x+dt*(nearby(b.hero)?109:75));
  if(ram.x<stop||b.time<ram.next)return;
  ram.next=b.time+2.1;
  s.ramHits++;
  damage(b,ram,gate,105);
  b.effects.push({x:gate.x,y:gate.y-48,crush:true,life:.35});
}

function warn(b,s){
  const {x,y}=b.hero;
  const type=s.spec.shots[s.shot++%s.spec.shots.length];
  const disk=(x,y,r)=>({shape:'disk',x,y,r});
  const lanes=[-151,0,151];
  const [name,hint,zones]={
    shot:['Siege shot','Leave the red circle',[disk(x,y,88)]],
    bolt:['Piercing bolt','Step up or down',[{shape:'band',x:600,y,w:1200,h:112}]],
    icicles:['Rime stakes','Sidestep into a gap · Drains MP',[-220,0,220].map(dx=>({shape:'band',x:x+dx,y:415,w:102,h:440}))],
    thorns:['Briar bloom','Step up or down · Heals gate',lanes.map(dx=>disk(x+dx,y,78))],
    salvo:['Cinder salvo','Step left or right',lanes.map(dy=>disk(x,y+dy,78))]
  }[type];
  const warning=1.65;
  s.cast={type,name,hint,zones,x,y,started:b.time,warning,impact:b.time+warning};
}

export function stepSiege(b,dt,damage){
  const s=b.siege;
  if(!s||b.result||b.hero.hp<=0)return;
  // The wall stops walking, dash displacement and formation separation alike.
  for(const u of b.units)if(u.team===0)u.x=Math.min(u.x,s.gate.x-24);
  if(!s.towerBroken&&s.tower.hp<=0){
    s.towerBroken=true;
    b.effects.push({siegeBreak:'tower',x:s.tower.x+14,y:s.tower.y-111,life:.82});
  }
  if(s.gate.hp>0)escort(b,s,dt,damage);
  if(s.gate.hp<=0)return breach(b,s);
  if(s.tower.hp<=0){s.cast=null;return;}
  if(!s.cast){
    if(b.time>=s.next)warn(b,s);
    return;
  }
  if(b.time<s.cast.impact)return;
  if(inDanger(s.cast.zones,b.hero)){
    const before=b.hero.hp;
    damage(b,s.tower,b.hero,s.spec.damage);
    if(b.hero.hp<before&&s.cast.type==='icicles'){
      b.hero.mp=Math.max(0,b.hero.mp-25);
    }else if(b.hero.hp<before&&s.cast.type==='thorns'){
      const heal=Math.min(40,s.gate.max-s.gate.hp);
      s.gate.hp+=heal;
      if(heal)b.effects.push({x:s.gate.x,y:s.gate.y-120,text:'+'+heal,healing:true,life:.7});
    }
    s.hits++;
  }else s.dodges++;
  s.landing=s.cast;
  s.cast=null;
  s.next=b.time+1.85;
}

export function siegeHint(b){
  const s=b.siege;
  if(!s)return '';
  if(s.cast)return inDanger(s.cast.zones,b.hero)?s.cast.hint:'Safe · Hold here';
  if(!s.ram.escorted)return 'Move near the ram to escort it';
  return s.tower.hp>0?'Break the gate or silence the tower':'Tower down · Break the gate';
}

export function siegeReport(b){
  const s=b.breach??b.siege;
  if(!s)return '';
  const result=b.breach?'Gate breached in '+s.duration.toFixed(1)+'s':'Gate held';
  const silenced=b.breach?s.towerDestroyed:s.tower.hp<=0;
  return result+' · '+s.ramHits+' ram blows · '+s.dodges+' shots dodged'+(silenced?' · Tower silenced':'');
}
