import {RANKS} from './campaign.js';
import {FORTS} from './forts.js';
import {officerName,officerProgress,loyaltyFor} from './officers.js';
import {troopIdentity} from './regional-troops.js';
import {commanderPortrait} from './commander-portraits.js';
import {dutyReason} from './duties.js';
import {warningText} from './warfare.js';
import {detachedCount,dispatchGeneral,dispatchReason,forecastCampaign,MISSIONS,recallGeneral,SUPPLIES,troopAt} from './generals.js';

function add(parent,tag,text,cls){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  parent.append(el);
  return el;
}
const turns=n=>n+(n===1?' turn':' turns');
const troopName=t=>troopIdentity(t.type,t.origin).troopName;
const strength=(s,id)=>'Rank '+officerProgress(s,id).rank+' · '+loyaltyFor(s,id).score+' loyalty';

function outlook(parent,state,expedition){
  const f=forecastCampaign(state,expedition);
  const losses=f.casualties.map(i=>troopName(expedition.troops[i]));
  const line=add(parent,'div',null,'march-outlook');
  line.classList.toggle('at-risk',!f.won);
  add(line,'strong',(f.won?'Victory':'Defeat')+' forecast · '+f.attack+' vs '+f.defense);
  add(line,'span',losses.length?'Expected losses · '+losses.join(', '):'No losses expected');
  add(line,'small','Command '+f.command+' · Mixed formation +'+f.formation+' · Favored troops +'+f.favored+(expedition.mission==='relief'?' · Fortifications +'+f.walls:''));
}

function campaign(ctx,parent,e){
  const {state,button,act}=ctx;
  const card=add(parent,'article',null,'march-card');
  card.dataset.general=e.id;
  const head=add(card,'header');
  head.append(commanderPortrait(e.id));
  const title=add(head,'div');
  add(title,'small',officerName(e.id)+' · '+e.troops.length+' troops');
  add(title,'h3',(e.mission==='raid'?'Raid near ':e.mission==='relief'?'Relieve ':'Liberate ')+FORTS[e.site].name);
  const copy=add(card,'section');
  add(copy,'strong',MISSIONS[e.mission].stages[e.total-e.left]+' · '+turns(e.left)+' left');
  const bar=add(copy,'div',null,'march-steps');
  for(let i=0;i<e.total;i++)add(bar,'i',null,i<=e.total-e.left?'reached':'');
  outlook(copy,state,e);
  const roster=add(copy,'details');
  add(roster,'summary','View detachment');
  for(const t of e.troops)add(roster,'span',RANKS[t.xp]+' '+troopName(t));
  const menu=add(copy,'footer');
  button(menu,'Show campaign',()=>act.showCampaign(e.id));
  button(menu,'Recall '+officerName(e.id),()=>{
    if(recallGeneral(state,e.id))act.councilChanged();
  });
}

function selectField(parent,title,choices){
  const label=add(parent,'label',title);
  const list=add(label,'select');
  list.setAttribute('aria-label',title);
  for(const [value,name] of choices)list.add(new Option(name,value));
  return list;
}

function plan(ctx,parent,canEdit){
  const {state:s,act,button}=ctx;
  const form=add(parent,'section',null,'march-plan');
  const fields=add(form,'div',null,'march-fields');
  add(fields,'strong','Commission a campaign');
  const officers=s.officers.map(id=>[id,officerName(id)]);
  const officer=selectField(fields,'General',officers);
  officer.value=s.officers.find(id=>!dutyReason(s,id))??s.officers[0];
  const mission=selectField(fields,'Mission',Object.entries(MISSIONS).map(([id,m])=>[id,m.name+' · '+turns(m.turns)]));
  const sites=Object.keys(FORTS);
  const target=selectField(fields,'Target',sites.map(id=>[id,FORTS[id].name]));
  const valid=id=>!s.expeditions.some(e=>e.site===id)&&!s.diplomacy[id].pact;
  const occupied=sites.find(id=>valid(id)&&s.claims.includes(id)&&!s.owned.includes(id));
  if(s.war.threat?.left>1&&!s.expeditions.some(e=>e.site===s.war.threat.site))mission.value='relief';
  else if(occupied)mission.value='liberate';
  const pickTarget=()=>{
    const pick=mission.value==='relief'?s.war.threat?.site:mission.value==='liberate'?occupied:
      sites.find(id=>valid(id)&&!s.owned.includes(id)&&s.rivals.power[id]>4)??sites.find(id=>valid(id)&&s.rivals.power[id]>4);
    target.value=pick??occupied??sites[0];
  };
  pickTarget();
  const roster=add(fields,'details',null,'march-pick');
  const summary=add(roster,'summary');
  const checkboxes=s.army.map((_,i)=>{
    const t=troopAt(s,i),label=add(roster,'label');
    const check=add(label,'input');
    check.type='checkbox';
    check.disabled=!t;
    check.checked=!!t&&i>=s.army.length-4;
    add(label,'span',(i+1)+' · '+(t?troopName(t)+' / '+RANKS[t.xp]:'Unknown soldier'));
    return check;
  });
  const preview=add(form,'div',null,'march-preview');
  const selection=()=>({id:officer.value,mission:mission.value,site:target.value,
    indices:checkboxes.flatMap((box,i)=>box.checked?[i]:[])});
  const refresh=()=>{
    const order=selection(),{id,indices}=order;
    const troops=indices.map(i=>troopAt(s,i));
    summary.textContent='Choose 2–6 soldiers · '+troops.length+' selected';
    checkboxes.forEach((box,i)=>{box.disabled=!troopAt(s,i)||(!box.checked&&troops.length>=6);});
    const blocked=dispatchReason(s,order,canEdit);
    preview.replaceChildren();
    const head=add(preview,'header');
    head.append(commanderPortrait(id));
    const title=add(head,'div');
    add(title,'small',strength(s,id));
    add(title,'h3',officerName(id));
    const detail=add(preview,'section');
    add(detail,'p',order.mission==='relief'?'Send relief before the final turn. A win drives off the invaders. A defeat leaves their march on schedule.':order.mission==='raid'?'Cut enemy supplies. House strength falls by up to 3, affecting border battles.':
      'Recover a lost fort, reopen its road and free its garrison. Crown must lead the first conquest.');
    if(troops.length>=2&&(order.mission!=='relief'||s.war.threat?.site===order.site))outlook(detail,s,{...order,troops});
    add(detail,'p',troops.length+' march · '+(s.army.length-troops.length)+' stay with Crown');
    if(blocked)add(detail,'strong',blocked,'march-block');
    button(detail,'Dispatch · '+SUPPLIES+' gold',()=>{
      if(dispatchGeneral(s,selection(),canEdit))act.councilChanged();
    },!!blocked);
    if(s.officer===id)button(detail,'Manage commanders',()=>act.council('officers'));
  };
  fields.addEventListener('change',e=>{
    if(e.target===mission)pickTarget();
    refresh();
  });
  refresh();
}

export function renderGenerals(ctx,canEdit){
  const {state:s,body,act,button}=ctx;
  const root=add(body,'section',null,'march-ledger');
  const top=add(root,'div',null,'march-summary');
  add(top,'p','Up to two generals can march while Crown fights elsewhere. Battles and Advance turn move both armies. Recall returns soldiers, with supplies spent.');
  if(s.war.threat)add(top,'strong',warningText(s.war.threat));
  if(s.claims.length){
    if(s.war.threat?.left===1)button(top,'Respond to invasion',()=>act.council('fronts'));
    else button(top,'Advance turn',act.waitTurn);
  }
  if(s.campaignLog.length){
    const recent=add(root,'p',s.campaignLog.at(-1),'march-recent');
    recent.setAttribute('role','status');
  }
  if(s.expeditions.length){
    const grid=add(root,'div',null,'march-active');
    for(const e of s.expeditions)campaign(ctx,grid,e);
  }
  if(!s.claims.length||!s.officers.length){
    add(root,'p','Capture a fort and hire a commander. Officers in reserve can lead campaigns.');
    button(root,'Manage commanders',()=>act.council('officers'));
  }else if(s.expeditions.length<2)plan(ctx,root,canEdit);
  const rules=add(root,'details',null,'march-rules');
  add(rules,'summary','How campaigns resolve');
  add(rules,'p','Each soldier brings 3 strength plus rank and training. Combine close and ranged troops for +2. Each soldier from a regiment favored by the general adds 1. House strength, territory and loyalty can change the forecast.');
  add(rules,'p','Relief forces gain 1 strength per 75 bonus gate HP and 1 for a garrison. Regular invaders have 20 strength. Veterans add 5 and border reinforcements add 2. If Crown ends the invasion first, the detachment returns without a fight.');
  add(rules,'p','Ties favor your general. Lead by 3 to avoid casualties. The least experienced regulars fall first. Victory promotes survivors, raises loyalty by 5 and costs 10 standing with the enemy. Defeat costs 5 loyalty. Only Crown earns battle gold, gear and contract progress.');
  if(s.campaignLog.length>1){
    const log=add(root,'section',null,'march-history');
    add(log,'strong','Field reports');
    for(const msg of s.campaignLog.slice(0,-1).reverse())add(log,'p',msg);
  }
  return s.gold+' gold · '+s.army.length+' with Crown · '+detachedCount(s)+' on campaign · '+s.expeditions.length+'/2 armies';
}
