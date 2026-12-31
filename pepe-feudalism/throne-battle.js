import {TROOPS} from './campaign.js';
import {createBattle} from './combat.js';
import {inDanger} from './commanders.js';
import {trainRegiment} from './regional-troops.js';
import {configureSiege,siegeHint} from './siege.js';
import {addUltimateCharge} from './ultimates.js';

export const THRONE_STAGES=['The Gilded Ford','The Last Portcullis','The Emerald Throne'];
const terrain=['ford','volcanic','throne'];
const officers=[
  {captain:'Captain Yarrow',type:'archer',origin:'outpost',hp:205,damage:17},
  {captain:'Warden Edric',type:'holyKnight',origin:'sunspire',hp:320,damage:24},
  {captain:'Regent Malach',type:'shadowMage',origin:'keep',hp:780,damage:32}
];
const cohorts=[
  ['spearman','guard','spearman','archer','spearman','archer','guard'],
  ['holyKnight','spearman','guard','holyKnight','archer','archer','holyMage','holyMage'],
  ['shadowKnight','guard','shadowKnight','spearman','archer','shadowMage']
];
const waves=[
  {name:'Ford Cutters',type:'spearman',origin:'port',speed:140,damage:15},
  {name:'Bell Guard',type:'guard',origin:'sunspire',damage:18},
  {name:'Mirror Blades',type:'shadowKnight',origin:'keep',summonId:'keep'},
  {name:'Crown Hunters',type:'archer',origin:'rimewall',summonId:'highpass',damage:16,range:320}
];
const breaks=[.68,.32,0];
const disk=(x,y,r)=>({shape:'disk',x,y,r});
const band=(x,y,w,h)=>({shape:'band',x,y,w,h});
const outside=(x,y,r)=>({shape:'outside',x,y,r});

// Each pattern is a snapshot of Crown's feet. Inward offsets leave a safe
// destination even when the cast starts in a corner of the fighting space.
const spells=[
  {name:'Flood Arrows',damage:33,warning:1.85,hint:'Step up or down',
    zones:(x,y)=>[band(600,y,1200,112),disk(x-148,y,98),disk(x+148,y,98)]},
  {name:'Toll of Iron',damage:44,warning:1.8,hint:'Slip between the pillars',
    zones:x=>[-210,0,210].map(dx=>band(x+dx,416,114,450))},
  {name:'Royal Tithe',damage:42,warning:1.8,hint:'Leave the three seals',
    zones:(x,y)=>[-1,0,1].map(i=>disk(x+i*145,y+Math.abs(i)*70,90))},
  {name:'Mirror Edict',damage:52,warning:2.2,hint:'Reach the clear circle',
    zones:(x,y)=>[outside(x+(x<600?182:-182),y,78),disk(x,y,72)]},
  {name:'Shattered Diadem',damage:65,warning:2.15,hint:'Move diagonally into the ring',
    zones:(x,y)=>[outside(x,y,194),disk(x,y,106),band(x,415,96,450),band(600,y,1200,96)]}
];
const spellFor=t=>spells[t.stage+t.phase-1];
const floorFor=(t,u)=>t.stage===2?Math.floor(u.max*breaks[t.phase-1]):0;
const alive=u=>u.team===1&&u.hp>0;

function soldier(type,origin,id,x,y){
  const {hp,damage,speed,range}=TROOPS[type];
  const u={id,team:1,type,origin,x,y,hp,max:hp,damage,speed,range,cd:0,
    flash:0,swing:0,moving:false,facing:-1};
  trainRegiment(u,true);
  return u;
}

export function throneBattle(s,stage){
  if(!Number.isInteger(stage)||stage<0||stage>=THRONE_STAGES.length)return null;
  const b=createBattle(s,'hunt'),spec=officers[stage];
  b.destination='home';
  b.environment=terrain[stage];
  b.enemyOrigin=spec.origin;
  b.units=b.units.filter(u=>u.team===0);
  let id=1+Math.max(...b.units.map(u=>u.id),...b.reserves.map(u=>u.id));
  const leader=soldier(spec.type,spec.origin,id++,993,419);
  Object.assign(leader,{captain:spec.captain,hp:spec.hp,max:spec.hp,damage:spec.damage,
    lord:stage===2,pretender:true,guardStage:stage});
  b.units.push(leader);
  cohorts[stage].forEach((type,i)=>{
    const row=i%4;
    b.units.push(soldier(type,spec.origin,id++,i<4?795:909,267+row*97));
  });
  b.throne={stage,title:THRONE_STAGES[stage],captain:spec.captain,caster:leader.id,phase:1,
    next:1.25,cast:null,wardUntil:0,summoned:0,record:{hits:0,dodges:0,blocks:0,interrupts:0}};
  if(stage===1){
    configureSiege(b,'keep');
    const {gate,tower}=b.siege;
    gate.hp=gate.max=865;
    tower.hp=tower.max=224;
    // Clone the specification. Ordinary sieges share an immutable template.
    b.siege.spec={...b.siege.spec,shots:['icicles','thorns','bolt','salvo']};
  }
  return b;
}

// Clamp each damage event, including multi-hit attacks in a single frame.
// Only the simulation advances phases, so no wave can be skipped or repeated.
export function throneDamage(b,u,damage){
  const t=b.throne;
  if(!t||t.caster!==u.id)return damage;
  if(t.wardUntil>b.time)return 0;
  return Math.min(damage,Math.max(0,u.hp-floorFor(t,u)));
}

function notice(b,text){
  b.throne.feedback={text,until:b.time+1.6};
}

function reinforce(b,index){
  const t=b.throne,w=waves[index];
  let id=1+Math.max(...b.units.map(u=>u.id));
  // At most seven starting foes and four reinforcements in the throne room.
  // Both entries get fresh IDs even if Crown's reserves arrived this frame.
  for(const side of [-1,1]){
    const x=index===0?136:index===2?790:1080;
    const y=410+side*(index===0?166:132);
    const u=soldier(w.type,w.origin,id++,x,y);
    u.summonName=w.name;
    if(w.summonId)u.summonId=w.summonId;
    if(w.damage)u.damage=w.damage;
    if(w.speed)u.speed=w.speed;
    if(w.range)u.range=w.range;
    if(index===0)u.facing=1;
    b.units.push(u);
    // The HUD names the wave. Mark both entry points without covering the melee.
    b.effects.push({x,y,wardPulse:true,radius:74,life:.75});
    t.summoned++;
  }
  notice(b,w.name+' join the fight');
}

function openingWaves(b){
  const t=b.throne;
  if(t.stage===0&&!t.summoned&&(b.time>=3.5||!b.units.some(alive)))reinforce(b,0);
  if(t.stage===1&&!t.breached&&b.breach){
    t.breached=true;
    t.next=b.time+.75;
    if(b.breach.towerDestroyed)notice(b,'Bell silenced · No reinforcements');
    else reinforce(b,1);
  }
}

function resolveCast(b,leader,damage){
  const t=b.throne,cast=t.cast,h=b.hero;
  t.cast=null;
  t.impact={...cast,at:b.time};
  t.next=b.time+(cast.phase<t.phase?.35:t.phase===3?1.3:2.15);
  leader.swing=.22;
  if(!inDanger(cast.zones,h)){
    t.record.dodges++;
    addUltimateCharge(b,'dodge');
    notice(b,'Dodged');
    return;
  }
  const before=h.hp;
  damage(b,leader,h,cast.damage);
  if(h.hp===before){
    t.record.blocks++;
    notice(b,'Blocked');
  }else{
    t.record.hits++;
    const lost=before-h.hp;
    // The usurper steals only health Crown actually lost to the tithe.
    const drain=cast.tithe?Math.min(lost,leader.max-leader.hp):0;
    if(drain){
      leader.hp+=drain;
      b.effects.push({x:leader.x,y:leader.y-68,text:'+'+drain,healing:true,life:.7});
    }
    notice(b,'−'+lost+' HP'+(drain?' · Malach healed '+drain:''));
  }
}

export function stepThrone(b,dt,damage){
  const t=b.throne;
  if(!t||b.siege||b.result||b.hero.hp<=0)return;
  openingWaves(b);
  const leader=b.units.find(u=>u.id===t.caster);
  if(!leader||leader.hp<=0){
    t.cast=null;
    t.defeated=true;
    return;
  }
  if(leader.hp<=floorFor(t,leader)){
    reinforce(b,t.phase+1);
    t.phase++;
    // Finish an already marked cast. New marks always get a full warning.
    t.next=Math.max(b.time,t.cast?.impact??0)+.35;
    t.wardUntil=t.next+spellFor(t).warning+.12;
  }
  if(leader.stagger>0){
    if(t.cast){
      t.cast=null;
      t.wardUntil=0;
      t.next=b.time+2.4;
      t.record.interrupts++;
      addUltimateCharge(b,'interrupt');
      notice(b,'Cast interrupted');
    }
    return;
  }
  if(t.cast){
    if(b.time>=t.cast.impact)resolveCast(b,leader,damage);
    return;
  }
  if(b.time<t.next)return;
  const spell=spellFor(t),{x,y}=b.hero;
  t.cast={name:spell.name,hint:spell.hint,warning:spell.warning,damage:spell.damage,
    phase:t.phase,tithe:t.stage===2&&t.phase===1,zones:spell.zones(x,y),started:b.time,impact:b.time+spell.warning};
  leader.moving=false;
  leader.facing=x>leader.x?1:-1;
}

export function throneHint(b){
  if(!b?.throne)return '';
  if(b.siege)return siegeHint(b);
  const t=b.throne;
  if(t.cast)return inDanger(t.cast.zones,b.hero)?t.cast.hint:'Safe · Hold here';
  if(t.defeated)return 'Finish the remaining guard';
  if(t.feedback?.until>b.time)return t.feedback.text;
  if(t.stage===0&&!t.summoned)return 'Ambush at your rear';
  if(t.wardUntil>b.time)return 'Stagger Malach during the cast';
  return 'Next · '+spellFor(t).name;
}
