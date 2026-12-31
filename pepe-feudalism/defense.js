import {stepIncursion} from './incursion-battle.js';
import {gateStrength} from './fortifications.js';
import {TROOPS} from './campaign.js';
import {trainRegiment} from './regional-troops.js';
import {addUltimateCharge} from './ultimates.js';
import {reliefSource,sendRelief,reliefReport} from './relief.js';

// Each column joins the units from the previous waves. The gate stays out
// of the soldier list so it cannot be healed, promoted or counted as a loss.
const columns={
  outpost:[['spearman','spearman','archer'],['guard'],['spearman','guard']],
  rimewall:[['spearman','archer','archer'],['guard'],['holyKnight','archer']],
  thornhold:[['guard','spearman','archer'],['holyMage'],['frogGuardian','spearman']],
  keep:[['guard','archer','spearman'],['shadowKnight'],['shadowMage','guard']]
};
const lanes=[338,505,420];
const waves=lanes.length;
const living=u=>u.team===1&&u.hp>0;
const gateX=191;
const gateY=420;

function sendWave(b){
  const d=b.defense,index=d.wave++;
  d.next=null;
  let id=Math.max(...b.units.map(u=>u.id))+1;
  const roster=columns[d.site].slice(0,d.wave).flat();
  if(d.veteran)roster.push('guard');
  if(d.reinforced)roster.push('spearman');
  for(const [i,type] of roster.entries()){
    const {speed,range,hp,damage}=TROOPS[type];
    const u={id:id++,type,team:1,origin:d.site,x:915+Math.floor(i/4)*115,y:255+(i%4)*100,
      facing:-1,speed,range,hp,max:hp,damage,cd:0,swing:0,flash:0,moving:false};
    trainRegiment(u,true);
    b.units.push(u);
  }
  const hp=295+index*90+(d.veteran?95:0);
  d.ram={id,team:1,type:'guard',origin:d.site,structure:'ram',siege:true,name:'Battering ram',
    x:1118,y:lanes[index],facing:-1,hp,max:hp,damage:d.veteran?100:80,speed:74+index*9,
    cd:0,swing:0,flash:0,range:0,moving:true};
  b.units.push(d.ram);
  if(d.wave===2)sendRelief(b);
  if(b.incursion)stepIncursion(b);
}

export function configureDefense(b,state,site=b.destination){
  if(b.defense||b.siege||b.breach||b.result||!Object.hasOwn(columns,site))return false;
  const post=state.garrison?.[site];
  const max=gateStrength(state,site);
  b.destination=site;
  b.enemyOrigin=site;
  b.enemyReserves=[];
  b.units=b.units.filter(u=>u.team===0);
  b.commander=null;
  b.defense={
    site,wave:0,gate:max,max,ramsLost:0,hits:0,interrupts:0,cast:null,
    relief:b.practice?null:reliefSource(state,site),
    veteran:state.war?.threat?.strength===2,reinforced:!!state.war?.threat?.reinforced,
    tower:{next:0,power:post?20+2*(post.xp??0):14,period:post?1.8:2.6,crew:!!post}
  };
  sendWave(b);
  return true;
}

function fireTower(b,d,damage){
  if(b.time<d.tower.next)return;
  const target=d.ram?.hp>0&&d.ram.x<=680?d.ram:
    b.units.filter(u=>living(u)&&u.x<=680).sort((a,c)=>a.x-c.x)[0];
  if(!target)return;
  d.tower.next=b.time+d.tower.period;
  b.effects.push({arrow:true,x:85,y:151,toX:target.x,toY:target.y-52,life:.25});
  damage(b,d.tower,target,d.tower.power);
}

function advanceRam(b,d,dt){
  const r=d.ram;
  const distance=r.x-gateX;
  if(distance>0){
    const step=Math.min(distance,dt*r.speed);
    r.y+=(gateY-r.y)*step/distance;
    r.x=Math.max(gateX,r.x-step);
    r.moving=r.x>gateX;
    return;
  }
  if(b.time<r.cd)return;
  if(!d.cast){
    const warning=1.9;
    d.cast={started:b.time,impact:b.time+warning,warning,startHp:r.hp,required:d.veteran?80:65};
    return;
  }
  const {impact,startHp,required}=d.cast;
  if(startHp-r.hp>=required){
    d.interrupts++;
    addUltimateCharge(b,'interrupt');
    b.effects.push({x:r.x,y:r.y-125,text:'RAM STOPPED',life:.7});
    r.cd=b.time+2;
  }else if(b.time>=impact){
    d.hits++;
    d.gate=Math.max(0,d.gate-r.damage);
    d.hitAt=b.time;
    b.effects.push({x:119,y:378,crush:true,life:.3});
    b.effects.push({x:98,y:345,text:'−'+r.damage+' gate',life:.7});
    r.cd=b.time+1.15;
  }else return;
  d.cast=null;
}

// Own victory and defeat in this mode. A gap between assaults is not the
// end of the fight, even when no enemies remain on the field.
export function stepDefense(b,dt,damage){
  const d=b.defense;
  if(!d||b.result)return;
  if(b.hero.hp<=0){b.result='defeat';return;}
  if(d.next!=null){
    if(b.time>=d.next)sendWave(b);
    return;
  }
  fireTower(b,d,damage);
  if(d.ram?.hp<=0){
    d.ramsLost++;
    b.effects.push({x:d.ram.x,y:d.ram.y-52,siegeBreak:'ram',life:.82});
    d.cast=null;
    d.ram=null;
  }
  if(d.ram)advanceRam(b,d,dt);
  if(d.gate<=0){b.result='defeat';return;}
  if(b.units.some(living))return;
  if(d.wave===waves)b.result='victory';
  else d.next=b.time+2.2;
}

export function defenseHint(b){
  const d=b.defense;
  if(!d)return '';
  if(d.next!=null)return 'Wave '+(d.wave+1)+' in '+Math.max(0,d.next-b.time).toFixed(1)+'s · '+
    (d.relief&&d.wave===1?'Allies on the way':'Regroup');
  if(!d.ram)return 'Ram destroyed · Clear the escort';
  if(d.cast){
    const needed=Math.min(d.ram.hp,d.cast.required-(d.cast.startHp-d.ram.hp));
    return 'Stop ram · Deal '+needed+' damage in '+Math.max(0,d.cast.impact-b.time).toFixed(1)+'s';
  }
  if(d.ram.x<=gateX)return 'Ram at the gate · Strike now';
  return 'Target the ram before it reaches your gate';
}

export function defenseReport(b){
  const d=b.defense;
  if(!d)return '';
  const condition=d.gate<=0?'Gate breached':b.result==='victory'?'Gate held':b.hero.hp<=0?'Crown fell':'Defense abandoned';
  return condition+' · '+d.gate+'/'+d.max+' HP · '+d.ramsLost+'/'+waves+' rams destroyed · '+d.interrupts+' interrupted'+reliefReport(d);
}
