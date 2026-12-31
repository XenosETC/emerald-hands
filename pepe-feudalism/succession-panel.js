import {FORTS} from './forts.js';
import {HOUSE_NAMES} from './rivalries.js';
import {standard} from './war-art.js';
import {HOUSES,SUCCESSION,backHeir,reigningLeader,successionForecast,successionPaused} from './succession.js';

const titles={marshal:'Marshal',envoy:'Envoy'};
const heirs=Object.keys(titles);
const policy={
 marshal:'Future invasions from this house bring veterans.',
 envoy:'Each envoy to this house gains '+SUCCESSION.envoyBonus+' extra standing.'
};
const signed=n=>n>0?'+'+n:String(n);
const turns=n=>n+(n===1?' turn':' turns');

function add(parent,tag,text='',cls=''){
 const el=document.createElement(tag);
 el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}

function banner(parent,site,caption){
 const head=add(parent,'header');
 head.dataset.banner=site;
 const icon=standard(site);
 icon.setAttribute('aria-hidden','true');
 head.append(icon);
 const copy=add(head,'div');
 add(copy,'small',caption);
 add(copy,'h3',HOUSE_NAMES[site]);
 return copy;
}

function candidate(grid,ctx,choice,forecast,canEdit){
 const {state:s,act,body,button}=ctx;
 const {site,backed}=s.succession.contest;
 const leader=HOUSES[site][choice],terms=SUCCESSION[choice];
 const card=add(grid,'article');
 card.dataset.heir=choice;
 card.classList.toggle('favored-heir',forecast.winner===choice);
 const status=backed===choice?'Crown’s choice':forecast.winner===choice?'Favored':'';
 add(card,'small',titles[choice]+' · '+forecast[choice]+'/3 votes'+(status?' · '+status:''));
 add(card,'h4',leader.name);
 add(card,'b',leader.title);
 add(card,'p',leader.description);
 add(card,'strong',policy[choice]);
 if(backed){
  add(card,'span',backed===choice?'On accession · '+signed(terms.backed)+' standing':'Claim withdrawn');
  return;
 }
 add(card,'span','Standing on accession · '+signed(terms.independent)+' unbacked or '+signed(terms.backed)+' with Crown');
 button(card,'Back '+leader.name+' · '+SUCCESSION.cost+' gold',()=>{
  if(!backHeir(s,site,choice,canEdit))return;
  act.councilChanged(s.journal,'.succession-vote');
  body.querySelector('.succession-vote')?.focus({preventScroll:true});
 },!canEdit||s.gold<SUCCESSION.cost);
}

function contest(root,ctx,canEdit){
 const {state:s}=ctx;
 const {site,backed,left}=s.succession.contest;
 const box=add(root,'section','','succession-vote');
 box.tabIndex=-1;
 const head=banner(box,site,FORTS[site].name+' · '+turns(left)+' left');
 add(head,'span',reigningLeader(s,site).name+' is stepping down.');
 const grid=add(box,'div','','succession-choices');
 const forecast=successionForecast(s);
 for(const role of heirs)candidate(grid,ctx,role,forecast,canEdit);
 if(backed){
  add(box,'p','The royal seal guarantees '+HOUSES[site][backed].name+' the seat. The new reign begins in '+turns(left)+'.');
  return;
 }
 const electors=add(box,'div','','succession-electors');
 for(const vote of forecast.votes){
  const group=add(electors,'div');
  add(group,'small',vote.name);
  add(group,'strong',titles[vote.choice]);
  add(group,'span',vote.reason);
 }
 const rules=add(box,'details');
 add(rules,'summary','How to sway the vote');
 add(rules,'p','Captains favor the marshal at 9 strength or more. Landowners favor the marshal when the house has no camps. Guilds favor the envoy with a treaty or at least 10 standing. Votes follow the live campaign until accession.');
 const access=!canEdit?'Visit a settlement to pledge support.':s.gold<SUCCESSION.cost?
  'You need '+(SUCCESSION.cost-s.gold)+' more gold to pledge support.':'Backing one heir guarantees their reign. You cannot switch sides.';
 add(box,'p',access+' Without a pledge the majority wins for free.');
}

function lineage(grid,s,site){
 const leader=reigningLeader(s,site);
 const office=s.succession.reigns[site];
 const card=add(grid,'article');
 card.dataset.dynasty=site;
 const head=banner(card,site,FORTS[site].name);
 add(head,'span',office?titles[office]+' reign':s.succession.contest?.site===site?'Vote in progress':'Founding ruler');
 const detail=add(card,'section');
 add(detail,'strong',leader.name+' · '+leader.title);
 add(detail,'p',office?policy[office]:leader.description);
 if(!office&&s.succession.contest?.site!==site){
  const more=add(detail,'details');
  add(more,'summary','Claimants');
  for(const id of heirs){
   const next=HOUSES[site][id];
   add(more,'p',titles[id]+' · '+next.name+' · '+next.title);
  }
 }
}

export function renderSuccession(ctx,canEdit){
 const {body,state:s,act,button}=ctx;
 const court=s.succession,sites=Object.keys(HOUSES);
 const seats=Object.keys(court.reigns).length;
 const root=add(body,'section','','succession-board');
 const active=s.claims.length>0;
 if(court.contest)contest(root,ctx,canEdit);
 else if(seats===sites.length)add(root,'p','All four houses have crowned their heirs. Their policies now govern diplomacy and future invasions.');
 else if(successionPaused(s))add(root,'p','The houses have suspended new succession votes during the campaign for the Emerald Throne.');
 else{
  const clashes=2-court.round%2;
  add(root,'strong',active?'Next vote in '+clashes+(clashes===1?' border clash':' border clashes'):'Capture a fortress to begin the border wars.');
  add(root,'p','After every second border clash, the weakest remaining founding ruler steps down. You have three turns to back an heir or let the house decide.');
 }
 const actions=add(root,'div','','succession-actions');
 button(actions,'View treaties',()=>act.council('treaties'));
 button(actions,'View border wars',()=>act.council('rivals'));
 if(active){
  if(s.war.threat?.left===1)button(actions,'Respond to invasion',()=>act.council('fronts'));
  else button(actions,'Advance turn',act.waitTurn);
 }
 const grid=add(root,'div','','succession-houses');
 for(const site of sites)lineage(grid,s,site);
 if(court.log.length){
  const history=add(root,'section','','succession-record');
  add(history,'strong','Royal annals');
  for(const text of [...court.log].reverse())add(history,'p',text);
 }
 return 'Turn '+s.war.turn+' · '+s.gold+' gold · '+seats+'/4 new rulers';
}
