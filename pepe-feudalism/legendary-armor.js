// Winning a class weapon unlocks the matching mantle, including on old saves.
// Mantles fit over ordinary body armor and evolve independently of the weapon.
const marks=[0,2,5];
const maxWins=marks.at(-1);
const ranks={
  vanguard:[
    ['Cinder Mantle','+1 armor and 15 HP.',{armor:1,health:15}],
    ['Embercrest Mantle','+2 armor and 30 HP.',{armor:2,health:30}],
    ['Caldera Mantle','+2 armor and 30 HP. Forge Ward grants a 65-point barrier for 5 seconds.',{armor:2,health:30}]
  ],
  tideblade:[
    ['Moonwake Mantle','+1 armor and 6 speed.',{armor:1,speed:6}],
    ['Riptide Mantle','+2 armor and 12 speed.',{armor:2,speed:12}],
    ['Tempest Mantle','+2 armor and 12 speed. Second Wind restores 30 MP and readies Z and X.',{armor:2,speed:12}]
  ],
  warden:[
    ['Wildroot Mantle','+1 armor and 1 Wisdom.',{armor:1,wisdom:1}],
    ['Verdant Mantle','+2 armor and 2 Wisdom.',{armor:2,wisdom:2}],
    ['Worldtree Mantle','+2 armor and 2 Wisdom. Lifebloom heals Crown and allies within 250 paces for 40 HP.',{armor:2,wisdom:2}]
  ]
};

function mantle(classId,weapon,icon){
  const id=classId+'Mantle';
  const forms=ranks[classId].map(([name,description,bonus],i)=>({
    id,classId,weapon,icon,rank:i+1,name,bonus,description
  }));
  return {...forms[0],forms};
}

export const MANTLES={
  forgehammer:mantle('vanguard','forgehammer',0),
  crescentsaber:mantle('tideblade','crescentsaber',1),
  wildscepter:mantle('warden','wildscepter',2)
};
const catalog=Object.values(MANTLES);
export const findMantle=id=>catalog.find(item=>item.id===id);
const owned=(s,item)=>item&&Array.isArray(s.legends)&&s.legends.includes(item.weapon);
const equipped=(s,item)=>Array.isArray(s.mantles)&&s.mantles.includes(item.id);

function winsFor(state,item){
  const wins=state.mantleWins?.[item.id];
  return owned(state,item)&&Number.isSafeInteger(wins)&&wins>0?Math.min(wins,maxWins):0;
}

export function hydrateMantles(state){
  state.mantles=catalog.filter(item=>owned(state,item)&&equipped(state,item)).map(item=>item.id);
  state.mantleWins=Object.fromEntries(catalog.map(item=>[item.id,winsFor(state,item)]).filter(([,wins])=>wins));
}

export function toggleMantle(state,id){
  const item=findMantle(id);
  if(!owned(state,item)||state.classId!==item.classId)return false;
  state.mantles??=[];
  if(equipped(state,item))state.mantles=state.mantles.filter(key=>key!==id);
  else state.mantles.push(id);
  return true;
}

export function mantleProgress(state,id){
  const item=findMantle(id);
  if(!owned(state,item))return null;
  const wins=winsFor(state,item);
  const rank=marks.filter(mark=>wins>=mark).length;
  return {rank,wins,next:marks[rank]??null,current:item.forms[rank-1],upcoming:item.forms[rank]??null};
}

export function activeMantle(state){
  const item=catalog.find(m=>m.classId===state.classId&&equipped(state,m));
  return item?mantleProgress(state,item.id)?.current??null:null;
}

export function advanceMantle(state){
  const worn=activeMantle(state);
  if(!worn)return null;
  const {id}=worn;
  state.mantleWins??={};
  state.mantleWins[id]=Math.min(maxWins,winsFor(state,worn)+1);
  const {current,rank,wins,next}=mantleProgress(state,id);
  return {id,name:current.name,rank,wins,next,upgraded:rank>worn.rank};
}

export function loanMantle(loan,weapon,rank){
  const item=MANTLES[weapon];
  if(!item)return;
  loan.mantles=[item.id];
  loan.mantleWins={[item.id]:[2,3].includes(rank)?marks[rank-1]:0};
}

// A rank III emergency skill fires only after a surviving hit. Keep its spent
// flag on the battle, never on the shared item definition or campaign.
export function triggerMantle(b){
  const {hero,mantle}=b;
  if(mantle?.rank!==3||b.mantleUsed||b.result||hero.hp<=0||hero.hp>hero.max/2)return false;
  let text,ring=85;
  if(mantle.classId==='vanguard'){
    hero.bastion={hp:Math.max(65,hero.bastion?.hp??0),life:Math.max(5,hero.bastion?.life??0)};
    text='Forge Ward';
  }else if(mantle.classId==='tideblade'){
    hero.mp=Math.min(hero.maxMp,hero.mp+30);
    b.z=b.x=0;
    text='Second Wind';
  }else{
    ring=250;
    for(const ally of b.units){
      if(ally.team!==0||ally.structure||ally.hp<=0||ally.hp>=ally.max||
        Math.hypot(ally.x-hero.x,ally.y-hero.y)>ring)continue;
      const amount=Math.min(40,ally.max-ally.hp);
      ally.hp+=amount;
      b.effects.push({x:ally.x,y:ally.y-50,healing:true,text:'+'+amount,life:.6});
    }
    text='Lifebloom';
  }
  b.mantleUsed=true;
  b.effects.push({x:hero.x,y:hero.y,text,ring,life:.7});
  return true;
}
