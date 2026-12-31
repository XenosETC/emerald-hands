// The catalog is tuning data. Saves store only Crown's choices, so balance
// changes and revised descriptions reach existing campaigns on reload.
export const CLASS_LEVELS={branch:2,mastery:3,ascension:4,both:5,augment:6};

function skill(id,name,icon,cost,cooldown,base,improved,description,upgrade){
  return {id,name,icon,cost,cooldown,base,improved,description,upgrade};
}

function ascension(id,name,icon,cost,cooldown,base,improved,description,power,utility){
  return {id,name,icon,cost,cooldown,base,improved,description,
    augments:[power,utility].map(([name,description])=>({name,description}))};
}

export const CLASSES=[
  {
    id:'vanguard',name:'Vanguard',role:'Break enemy lines and protect the warband.',
    skills:[
      skill('faultLine','Fault Line',0,22,5,52,74,
        'Strike a 300-pace line for 52 damage and stagger enemies for 1 second.',
        '74 damage and 1.5 seconds of stagger.'),
      skill('fireguard','Fireguard',1,28,8,12,19,
        'Halve incoming damage for 4 seconds. Burn enemies within 135 paces for 12 damage each second.',
        'Burn for 19 damage each second.'),
      skill('warHorn','War Horn',2,30,10,6,10,
        'Push back foes within 150 paces. Crown and allies within 260 paces gain 6 attack damage for 6 seconds.',
        'Grant 10 extra attack damage.')
    ],
    ascensions:[
      ascension('meteorHammer','Meteor Hammer',9,36,9,64,90,
        'Smash a foe within 380 paces and enemies within 120 of it for 64 damage. Staggered enemies take 22 extra.',
        ['Molten Core','Raise the base hit to 90 damage.'],
        ['Tremor','Stagger survivors for 1.2 seconds. Captains recover twice as fast.']),
      ascension('ironBastion','Iron Bastion',10,34,11,44,70,
        'Shield Crown and allies within 220 paces. Each absorbs up to 44 damage for 5 seconds.',
        ['Rampart','Each shield absorbs 70 damage.'],
        ['Relief','Heal shielded allies, including Crown, for 22 HP on cast.'])
    ]
  },
  {
    id:'tideblade',name:'Tideblade',role:'Dash through the ranks and punish an opening.',
    skills:[
      skill('waveCut','Wave Cut',3,20,4,56,80,
        'Dash through a target within 260 paces. Slash enemies along the way for 56 damage.',
        'Deal 80 damage along the dash.'),
      skill('tripleRiposte','Triple Riposte',4,25,8,26,38,
        'Parry the next hit within 3 seconds and strike back three times for 26 damage each.',
        'Each counter deals 38 damage.'),
      skill('undertow','Undertow',5,28,7,32,48,
        'Drag enemies within 225 paces toward Crown for 32 damage.',
        'Deal 48 damage during the pull.')
    ],
    ascensions:[
      ascension('stormSurge','Storm Surge',11,36,9,45,67,
        'Hit a foe within 360 paces, then arc to three more within 185 of each other. Each hit deals 45 damage.',
        ['Thunderhead','Deal 67 damage per hit.'],
        ['Crosscurrent','Each hit cuts 1 second from the current X cooldown.']),
      ascension('echoStep','Echo Step',12,30,8,46,68,
        'Strike a foe within 270 paces for 46 damage and dash back 170. An echo strikes the same foe again.',
        ['Razor Wind','Deal 68 damage per strike.'],
        ['Reversal','Immediately refresh Wave Cut.'])
    ]
  },
  {
    id:'warden',name:'Warden',role:'Mark the ground, then heal allies or bind foes.',
    skills:[
      skill('jadeSpark','Jade Spark',6,18,4,50,75,
        'Hit a target within 480 paces for 50 damage. Mark the ground there for 7 seconds.',
        'Deal 75 damage on impact.'),
      skill('bloom','Bloom',7,26,7,55,80,
        'Restore 55 HP to allies within 200 paces of the Jade Spark mark.',
        'Restore 80 HP to each ally.'),
      skill('briarRing','Briar Ring',8,28,7,36,54,
        'Root enemies within 175 paces of the Jade Spark mark for 2 seconds and deal 36 damage.',
        '54 damage and 3 seconds of root.')
    ],
    ascensions:[
      ascension('sunburst','Sunburst',13,34,8,56,80,
        'Deal 56 damage within 160 paces of a populated jade mark or a foe within 440. Rooted enemies take 18 extra.',
        ['Solar Flare','Raise the base hit to 80 damage.'],
        ['Dawn Sigil','Leave a fresh 7-second jade mark at the blast.']),
      ascension('sacredGrove','Sacred Grove',14,38,12,14,22,
        'Plant a grove at Crown’s feet for 5 seconds. Each second, heal allies within 210 paces for 14 HP.',
        ['Deep Roots','Each pulse restores 22 HP.'],
        ['Wellspring','Each pulse restores 6 MP while Crown is inside the grove.'])
    ]
  }
];

const validChoice=index=>index===1||index===2;
const findClass=id=>CLASSES.find(c=>c.id===id);

function choices(state){
  const classId=findClass(state.classId)?.id??null;
  const branch=classId&&state.level>=CLASS_LEVELS.branch&&validChoice(state.branch)?state.branch:0;
  const mastery=branch&&state.level>=CLASS_LEVELS.mastery&&state.level<CLASS_LEVELS.both&&validChoice(state.mastery)
    ? state.mastery : 0;
  const ascension=classId&&state.level>=CLASS_LEVELS.ascension&&validChoice(state.ascension)?state.ascension:0;
  const augment=ascension&&state.level>=CLASS_LEVELS.augment&&validChoice(state.augment)?state.augment:0;
  return {classId,branch,mastery,ascension,augment};
}

export function hydrateClass(state){
  const current=choices(state);
  if(!current.classId||state.classLook!==true)delete state.classLook;
  // Leave legacy saves untouched until they have a choice to persist.
  if(!('ascension' in state)&&!('augment' in state)){
    delete current.ascension;
    delete current.augment;
  }
  return Object.assign(state,current);
}

// The caller checks settlement access. Class training is independent of
// attribute points, held equipment, gold and the inventory.
export function chooseClass(state,id){
  if(!findClass(id)||state.classId===id)return false;
  delete state.classLook;
  if('ascension' in state||'augment' in state)state.ascension=state.augment=0;
  Object.assign(state,{classId:id,branch:0,mastery:0});
  return true;
}

export function chooseBranch(state,index){
  if(!validChoice(index)||!findClass(state.classId)||!(state.level>=CLASS_LEVELS.branch)||state.branch===index)return false;
  // Mastery belongs to the hotkey slot. Changing X keeps that choice intact.
  state.branch=index;
  return true;
}

export function chooseMastery(state,index){
  const current=choices(state);
  if(!current.branch||!validChoice(index)||state.level<CLASS_LEVELS.mastery||
    state.level>=CLASS_LEVELS.both||current.mastery===index)return false;
  state.mastery=index;
  return true;
}

export function chooseAscension(state,index){
  const current=choices(state);
  if(!current.classId||!validChoice(index)||!(state.level>=CLASS_LEVELS.ascension)||current.ascension===index)return false;
  state.ascension=index;
  // Unlike Z/X mastery, the augment belongs to one specific spell.
  state.augment=0;
  return true;
}

export function chooseAugment(state,index){
  const current=choices(state);
  if(!current.ascension||!validChoice(index)||!(state.level>=CLASS_LEVELS.augment)||current.augment===index)return false;
  state.augment=index;
  return true;
}

// Return fresh objects so a running battle owns its cooldown and skill data.
export function classLoadout(state){
  const {classId,branch,mastery,ascension,augment}=choices(state);
  if(!classId)return null;
  const {id,name,skills,ascensions}=findClass(classId);
  const both=!!branch&&state.level>=CLASS_LEVELS.both;
  function prepare(index,slot){
    const {base,improved,...skill}=skills[index];
    const upgraded=both||mastery===slot;
    return {...skill,upgraded,power:upgraded?improved:base};
  }
  let v=null;
  if(ascension){
    const {base,improved,augments,...spell}=ascensions[ascension-1];
    v={...spell,augment,power:augment===1?improved:base,upgraded:!!augment,
      upgrade:augments[augment-1]?.description??'',augments:augments.map(a=>({...a}))};
  }
  return {id,name,z:prepare(0,1),x:branch?prepare(branch,2):null,v};
}
