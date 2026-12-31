import {dutyReason} from './duties.js';
import {OFFICERS,OFFICER_COOLDOWN,FAVORED_COUNT,officerName,officerAvailable,officerProgress,appointOfficer,
  officerPower,loyaltyFor,COMMENDATION,commendOfficer,OFFICER_SEATS} from './officers.js';
import {FORTS} from './forts.js';
import {commanderPortrait} from './commander-portraits.js';
import {REGIMENTS,regimentAt,regimentTrait} from './regional-troops.js';
import {drawSoldier,troopImages} from './troop-art.js';

function element(type,cls,text){
  const node=document.createElement(type);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
}

function loyaltyMeter(name,loyalty){
  const row=element('div','officer-loyalty');
  const {score,tier,modifier}=loyalty;
  row.dataset.tier=tier;
  const label=element('strong','',tier+' · '+score+'/100');
  const change=modifier?(modifier>0?'+':'')+modifier+'% power':'Base power';
  const meter=element('progress');
  meter.max=100;meter.value=score;
  meter.setAttribute('aria-label',name+' loyalty');
  row.append(label,element('span','',change),meter);
  return row;
}

function commendation(state,canEdit,update){
  const id=state.officer,name=officerName(id);
  const {score,commended,tier}=loyaltyFor(state,id);
  const {cost,gain}=COMMENDATION;
  const box=element('section','officer-commendation');
  const copy=element('div');
  const status=element('div','loyalty-status',tier+' · '+score+'/100 loyalty');
  status.setAttribute('role','status');
  copy.append(element('strong','',name+' · '+FORTS[OFFICER_SEATS[id]].name),status,
    element('p','','Earn 5 loyalty per victory or 15 for a successful defense. Losing this fort costs 20.'));
  const action=element('button');
  action.type='button';
  action.textContent=score===100?'Full loyalty':commended?'Win to commend again':
    'Commend +'+Math.min(gain,100-score)+' · '+cost+' gold';
  action.disabled=!canEdit||score===100||commended||state.gold<cost;
  action.onclick=()=>{if(commendOfficer(state,id,canEdit))update(id);};
  box.append(copy,action);
  return box;
}

function officerCard(state,id,deployed,canEdit,onChange){
  const spec=OFFICERS[id],name=officerName(id),canHire=officerAvailable(state,id);
  const serving=state.officer===id,hired=state.officers?.includes(id);
  const {rank,wins,next}=officerProgress(state,id);
  const matches=deployed.filter(r=>spec.regiments.includes(r)).length;
  const card=element('section','officer-card');
  card.dataset.officer=id;
  card.dataset.serving=serving;
  card.dataset.locked=!canHire;
  const header=element('header');
  const info=element('div');
  const duty=hired&&!serving?dutyReason(state,id):'';
  const title=duty||(serving?'In command':hired?'In reserve':canHire?'Available':'Rival');
  info.append(element('strong','',name),element('small','',title+' · '+spec.home));
  header.append(commanderPortrait(id),info);
  const detail=element('div','officer-detail');
  const level=element('strong','',spec.spell+' · '+['','I','II','III'][rank]);
  const progress=hired?(next?wins+' / '+next+' wins':'Mastered'):'';
  level.append(element('span','',progress));
  const favored=spec.regiments.map(r=>{
    const count=deployed.filter(regiment=>regiment===r).length;
    return REGIMENTS[r].name+(count?' × '+count:'');
  });
  const affinity=element('p','officer-match',favored.join(' / '));
  affinity.append(element('b','',matches>=FAVORED_COUNT?'✓ +25%':matches+' / '+FAVORED_COUNT));
  const loyalty=loyaltyFor(state,id);
  detail.append(level,element('p','',spec.detail(officerPower(id,rank,loyalty))),affinity);
  if(hired)detail.append(loyaltyMeter(name,loyalty));
  const button=element('button');
  button.type='button';
  button.textContent=!canHire?'Win at '+spec.home:!canEdit?'Visit a settlement':
    serving?'Stand down':duty?duty:hired?'Assign commander':'Recruit · '+spec.cost+' gold';
  button.disabled=!!duty||!canHire||!canEdit||(!hired&&state.gold<spec.cost);
  button.setAttribute('aria-label',button.textContent+' · '+name);
  button.onclick=()=>{
    if(appointOfficer(state,id,canEdit))onChange(id);
  };
  detail.append(button);
  card.append(header,detail);
  return card;
}

// Render the same regional soldiers as the battlefield, including a hire
// location for regiments that are absent from the player's current roster.
function regimentRoster(regiments,officer){
  const details=element('details','officer-roster');
  details.append(element('summary','','Seven regiments · Training and deployment'));
  const list=element('div','officer-list');
  for(const [origin,place] of [
    ['home','Crownhaven'],['outpost','Reedwatch'],['port','Tideharbor'],
    ['frostford','Frostford / Rimewall'],['cinderford','Cinderford'],['greenmere','Greenmere / Thornhold'],['sunspire','Sunspire']
  ]){
    const id=regimentAt(origin);
    const count=regiments.filter(r=>r===id).length;
    const deployed=regiments.slice(0,12).filter(r=>r===id).length;
    const row=element('div','officer-regiment');
    row.dataset.favored=OFFICERS[officer]?.regiments.includes(id)??false;
    const icon=element('canvas');
    icon.width=118;icon.height=120;icon.setAttribute('aria-hidden','true');
    const paint=()=>{
      const g=icon.getContext('2d');
      g.clearRect(0,0,118,120);
      drawSoldier(g,{x:59,y:113,id:0,origin,team:0,type:'guard'},0);
    };
    paint();
    for(const image of troopImages)if(!image.complete)image.addEventListener('load',paint,{once:true});
    const text=element('div');
    text.append(element('strong','',REGIMENTS[id].name),element('span','',regimentTrait(origin)),
      element('small','',place+' · '+deployed+' deployed · '+(count-deployed)+' reserve'));
    if(row.dataset.favored==='true')text.append(element('b','','Favored by '+officerName(officer)));
    row.append(icon,text);
    list.append(row);
  }
  details.append(list);
  return details;
}

export function renderOfficers(root,state,onChange,canEdit=true){
  const lineup=state.army.map((_,i)=>regimentAt(state.armyOrigins?.[i]));
  const deployed=lineup.slice(0,12);
  const box=element('div','officer-council');
  const brief=element('div','officer-brief',canEdit?
    'Hire once. Support casts after 3 seconds, then every '+OFFICER_COOLDOWN+' seconds. Field three favored soldiers for 25% faster recovery.':
    'Visit a settlement to hire or reassign commanders.');
  const cards=element('div','officer-grid');
  function update(id){
    const open=box.querySelector('details').open;
    onChange();
    const roster=root.querySelector('.officer-roster');
    if(roster)roster.open=open;
    root.querySelector('[data-officer="'+id+'"] button')?.focus({preventScroll:true});
  }
  for(const id of Object.keys(OFFICERS))cards.append(officerCard(state,id,deployed,canEdit,update));
  box.append(brief);
  if(state.officer)box.append(commendation(state,canEdit,update));
  box.append(cards,element('p','officer-rules','Shaken at 30 loyalty or less (−20% spell power). Sworn at 80 or more (+20%). Commanders improve after 2 and 5 victories. They sit out their own rematches and hold fire during retreat.'),
    regimentRoster(lineup,state.officer));
  root.replaceChildren(box);
}
