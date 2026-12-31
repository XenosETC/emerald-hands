import {guardPortrait} from './throne-guard.js';
import {FORTS} from './forts.js';
import {reigningName,HOUSES} from './succession.js';
import {standard} from './war-art.js';
import {THRONE_STAGES} from './throne-battle.js';
import {LAST_STAGE,LAWS,swornHouses,endorsement,throneBlock,proclaimLaw} from './throne.js';

const chapters=[
 {enemy:'Captain Yarrow',tactic:'Guard your rear against the Ford Cutters. Step out of the captain’s Flood Arrows before they land.'},
 {enemy:'Warden Edric',tactic:'Escort the ram through four tower attacks. Break the tower before the gate to prevent the Bell Guard from joining Edric.'},
 {enemy:'Regent Malach',tactic:'Stagger Malach as he casts to break his ward. Expect fresh guards at both phase changes. Watch for shelter and move inside it.'}
];
function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}

export function royalBanner(body,kind,caption,title){
 const banner=add(body,'header',null,'royal-banner '+kind+'-banner');
 add(banner,'small',caption);
 add(banner,'h3',title);
}

function coronation(ctx,root,canEdit){
 const {state:s,button,act}=ctx,t=s.throne;
 const law=LAWS[t.law];
 const decree=add(root,'section',null,'royal-decree');
 add(decree,'small','Victory on turn '+t.wonTurn+' · '+t.seals.length+' seals · '+t.losses+' withdrawals');
 add(decree,'h3',law?.name??'Your first law');
 add(decree,'p',law?.ending??'The regent is defeated. The houses await your decree. Choose one permanent benefit for the reign ahead.');
 if(law){
  add(decree,'strong',law.effect);
  add(decree,'p','Your army, territories and contracts remain in play.');
  button(decree,'Return to the court',()=>act.council('court'));
  if(canEdit)button(decree,'Campaign chronicle',()=>act.service('chronicle'));
  return;
 }
 const choices=add(decree,'div',null,'law-options');
 for(const [id,spec] of Object.entries(LAWS)){
  const box=add(choices,'div');
  add(box,'strong',spec.name);
  add(box,'p',spec.effect);
  button(box,'Proclaim '+spec.name,()=>{
   if(confirm('Proclaim '+spec.name+'? This law is permanent.')&&proclaimLaw(s,id,canEdit))
    act.councilChanged(s.journal,'.royal-decree');
  },!canEdit);
 }
 if(!canEdit)add(decree,'p','Visit a settlement to issue your decree.');
}

export function renderThrone(ctx,canEdit){
 const {state:s,body,button,act}=ctx,t=s.throne,stage=t.stage,seals=swornHouses(s),complete=stage===LAST_STAGE;
 royalBanner(body,'throne',complete?'Regent Malach defeated':'The final campaign',complete?'The reign of Crown':'The Emerald Throne');
 const root=add(body,'section',null,'throne-campaign');
 const path=add(root,'ol',null,'throne-path');
 for(const [i,name] of THRONE_STAGES.entries()){
  const step=add(path,'li',null,i<stage?'won':i===stage?'current':'');
  step.append(guardPortrait(i));
  add(step,'small',i<stage?'✓ Won':'Act '+(i+1));
  add(step,'strong',name);
  if(i===stage)step.setAttribute('aria-current','step');
 }
 if(complete)coronation(ctx,root,canEdit);
 else{
  const block=throneBlock(s,canEdit);
  const box=add(root,'section',null,'throne-muster');
  const brief=add(box,'div');
  add(brief,'small','Act '+(stage+1)+' · '+chapters[stage].enemy);
  add(brief,'h3',THRONE_STAGES[stage]);
  add(brief,'p',chapters[stage].tactic);
  const orders=add(box,'div');
  if(block)add(orders,'strong',block);
  else add(orders,'small',s.army.length+' with Crown · '+s.gold+' gold');
  button(orders,'Fight · '+THRONE_STAGES[stage],act.fightThrone,!!block);
  if(!s.claims.includes('keep'))button(orders,'Find Ashfang Keep',()=>act.track('keep'));
  else if(s.rebellion)button(orders,'Resolve revolt',()=>act.council('rebellion'));
  else if(!s.owned.includes(s.capital))button(orders,'Choose a seat',()=>act.council('capitals'));
  add(root,'p','Each fight advances the war by one turn. Victories save your place. Fallen troops stay lost. Bring a full line of 12 veterans.');
 }
 const support=add(root,'section',null,'throne-support');
 add(support,'h3',seals.length+'/4 houses '+(stage?'sworn':'in support'));
 if(!stage)add(support,'p','Two seals open the ford. A house backs you for holding your capital, an alliance, 20 standing or a governor with 50 loyalty. Victory at the ford locks in your supporters.');
 if(!complete)add(support,'p','Three seals grant +20 HP per soldier. Four also send a Frog Guardian and Holy Mage to each battle.');
 const grid=add(support,'div',null,'throne-houses');
 for(const site of Object.keys(HOUSES)){
  const signed=seals.includes(site);
  const card=add(grid,'article',null,signed?'signed':'');
  card.append(standard(site));
  const copy=add(card,'div');
  add(copy,'strong',FORTS[site].name);
  add(copy,'span',reigningName(s,site));
  add(copy,'small',stage?(signed?'Seal pledged':'Abstained'):endorsement(s,site)||'Standing '+s.diplomacy[site].standing+' / 20');
 }
 if(!stage){
  const links=add(support,'div',null,'throne-links');
  button(links,'Send envoys',()=>act.council('treaties'));
  button(links,'Appoint governors',()=>act.council('court'));
 }
 return complete?'The Emerald Throne reclaimed':'Turn '+s.war.turn+' · '+stage+'/3 victories · '+t.losses+' withdrawals';
}
