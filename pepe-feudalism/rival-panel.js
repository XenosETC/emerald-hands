import {PEACE_COST,mediate,mediationReason} from './mediation.js';
import {drawCampIcon} from './border-map.js';
import {LANDS,HOUSE_NAMES,conflict,holdings,rivalArmySize} from './rivalries.js';
import {standard} from './war-art.js';
import {claimCount} from './kingdom.js';
import {warningText} from './warfare.js';

function add(parent,tag,text='',cls=''){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  el.textContent=text;
  parent.append(el);
  return el;
}

function forces(ctx,b,field,site){
  const {button,act}=ctx;
  const column=add(field,'div','','border-force');
  const attacking=site===b.attacker;
  const info=add(column,'div');
  info.append(standard(site));
  const name=add(info,'div');
  add(name,'small',attacking?'Attacking':'Defending');
  add(name,'strong',HOUSE_NAMES[site]);
  add(info,'b',attacking?b.attack:b.defense);
  add(column,'span','3 volunteers against '+rivalArmySize(b,site)+' enemies');
  const reason=act.rivalReason(site);
  button(column,'Aid '+HOUSE_NAMES[site],()=>act.joinRival(site),!!reason);
  if(reason)add(column,'span',reason);
}

function battleground(ctx,box,b){
  const land=LANDS[b.land];
  const header=add(box,'header');
  drawCampIcon(add(header,'canvas'),b.land);
  header.style.backgroundImage='linear-gradient(90deg,#15110ff5,#271b12c9 52%,#241d1c44),url("assets/battle-'+land.environment+'-v3.webp")';
  add(header,'small','Border war · '+(b.left===1?'Last turn':b.left+' turns left'));
  add(header,'h3',land.name);
  add(header,'span',b.condition+' · '+HOUSE_NAMES[b.attack>b.defense?b.attacker:b.defender]+
    (b.attack===b.defense?' hold on a tie':' favored'));
  const field=add(box,'div','','border-forces');
  forces(ctx,b,field,b.attacker);
  forces(ctx,b,field,b.defender);
  const {state,canEdit,act,button}=ctx;
  const peace=add(box,'div','','border-peace');
  const note=add(peace,'div');
  add(note,'strong','Negotiate a ceasefire');
  add(note,'span','The defender keeps the camp and gains 5 standing with Crown. Both armies stand down. Costs one turn.');
  const reason=mediationReason(state,canEdit);
  if(reason)add(note,'small',reason);
  button(peace,'Mediate · '+PEACE_COST+' gold',()=>{
    if(mediate(state,canEdit))act.councilChanged(state.journal,'.border-war');
  },!!reason);
  add(box,'p','The stronger army wins unless you intervene. A loss or withdrawal gives the land to your opponent. The volunteers return home. Crown keeps battle rewards and losses.');
  add(box,'p','Standing with the side you aid rises by 30 for victory or 10 for defeat. Their enemy loses 15 standing. Capturing a castle costs 10 standing with its house.');
}

function standings(body,state,b){
  const grid=add(body,'div','','border-houses');
  for(const [site,name] of Object.entries(HOUSE_NAMES)){
    const card=add(grid,'article');
    card.append(standard(site));
    const details=add(card,'div');
    add(details,'strong',name);
    const n=holdings(state,site);
    add(details,'small','Strength '+state.rivals.power[site]+'/12'+(n>=2?' · Reinforced':''));
    if(!n)add(details,'span','In exile · Regrouping');
    for(const [id,land] of Object.entries(LANDS)){
      if(state.rivals.owners[id]!==site)continue;
      add(details,'span',land.name+(b?.land===id?' · Contested':''));
    }
  }
}

export function renderRivals(ctx){
  const {state,body,act,button}=ctx;
  const b=conflict(state),r=state.rivals,threat=state.war?.threat;
  const active=claimCount(state)>0;
  const box=add(body,'section','','border-war');
  if(b)battleground(ctx,box,b);
  else{
    add(box,'h3',active?'Armies regroup':'Four rival kingdoms');
    add(box,'p',active?'The next clash begins in one turn. Displaced houses try to reclaim their homeland.':
      'Capture your first fort to start the border wars. The four kingdoms will fight one another while you campaign.');
  }
  if(active){
    if(threat)add(box,'p',warningText(threat),'border-warning');
    const actions=add(box,'div','','border-actions');
    if(b)button(actions,'Show battle',act.showRival);
    if(threat?.left===1)button(actions,'Respond to invasion',()=>act.council('fronts'));
    else button(actions,'Advance turn',act.waitTurn);
  }
  add(body,'p','Holding at least two lands reinforces the next invasion with two extra soldiers on the road and one more escort per siege wave.','border-rule');
  standings(body,state,b);
  add(body,'p','Fighting wears armies down. Rest restores strength. Home ground and field conditions affect the forecast. Each extra holding stretches the army thinner.','border-rule');
  if(r.log.length){
    const dispatch=add(body,'section','','border-records');
    add(dispatch,'strong','Border dispatches');
    for(const msg of [...r.log].reverse())add(dispatch,'p',msg);
  }
  return 'Turn '+(state.war?.turn??0)+' · '+r.round+(r.round===1?' clash':' clashes')+' resolved';
}
