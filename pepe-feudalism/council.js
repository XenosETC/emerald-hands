import {renderEconomy,renderCaravans} from './economy-panel.js';
import {renderMercenaries} from './mercenaries-panel.js';
import {renderIncursions} from './incursions-panel.js';
import {renderLedger} from './ledger-panel.js';
import {incursionWarning} from './incursions.js';
import {renderRebellion} from './rebellion-panel.js';
import {rebelWarning} from './rebellion.js';
import {renderSuccession} from './succession-panel.js';
import {successionWarning} from './succession.js';
import {renderThrone,royalBanner} from './throne-panel.js';
import {renderCourt} from './court-panel.js';
import {renderCapitals} from './capital-panel.js';
import {renderIntrigue} from './intrigue-panel.js';
import {renderGenerals} from './generals-panel.js';
import {intrigueWarning} from './intrigue.js';
import {detachedCount} from './expedition-status.js';
import {renderOaths} from './oath-panel.js';
import {renderRivals} from './rival-panel.js';
import {renderDiplomacy} from './diplomacy-panel.js';
import {renderFronts} from './front-panel.js';
import {occupied,warningText} from './warfare.js';
import {renderKingdom} from './kingdom-panel.js';
import {drillOrigins,drillRoster} from './siege-drills.js';
import {ELITES,drawElite} from './elites.js';
import {officerName,OFFICERS,FAVORED_COUNT} from './officers.js';
import {commanderPortrait} from './commander-portraits.js';
import {regimentAt,regimentTrait,REGIMENTS} from './regional-troops.js';
import {ULTIMATES} from './ultimates.js';
import {RANKS} from './campaign.js';
import {dominionImage,bannerFrame,newCastles} from './dominion-art.js';
import {landmarks,uniqueLandmarks,NODES} from './world.js';
import {drawSprite} from './atlas.js';
import {FORTS,heldForts,lockedReason} from './forts.js';
import {troopIdentity} from './regional-troops.js';
import {changePost,tribute,garrisonIncome} from './dominion.js';
import {renderOfficers} from './officers-panel.js';

function add(parent,tag,text=''){
 const el=document.createElement(tag);
 el.textContent=text;
 parent.append(el);
 return el;
}

function portrait(root,id,held){
 const canvas=add(root,'canvas');
 canvas.width=234;canvas.height=204;
 const g=canvas.getContext('2d');
 if(id==='outpost')drawSprite(g,uniqueLandmarks,[828,433,426,376],105,105,200,183);
 else if(id==='keep')drawSprite(g,landmarks,[832,396,422,397],105,105,200,183);
 else drawSprite(g,dominionImage,newCastles[id],105,105,190,187);
 drawSprite(g,dominionImage,bannerFrame(held),189,55,78,92);
}

const soldier=({type,origin,xp})=>RANKS[xp]+' '+troopIdentity(type,origin).troopName;
function postControls(root,{state,act,canEdit,button},id){
 const post=state.garrison[id],fort=FORTS[id];
 function change(action,i){
  if(changePost(state,id,action,canEdit,i))act.councilChanged();
 }
 const box=add(root,'div');
 box.className='post-controls';
 if(!post){
  add(box,'p','Station one soldier for support or tribute. Recall them at any settlement.');
  if(!state.army.length)return;
  const list=add(box,'select');
  list.setAttribute('aria-label','Garrison at '+fort.name);
  for(let i=state.army.length-1;i>=0;i--){
   const label=soldier({type:state.army[i],origin:state.armyOrigins[i],xp:state.armyXp[i]});
   list.add(new Option((i+1)+' · '+label,i));
  }
  list.disabled=!canEdit;
  button(box,'Station at '+fort.name,()=>change('station',Number(list.value)),!canEdit);
  return;
 }
 add(box,'strong',soldier(post));
 const tax=post.role==='tax';
 add(box,'p',tax?'Collect '+tribute(post)+' gold per victory. Support is inactive.':fort.support);
 button(box,tax?'Switch to support':'Tribute · +'+tribute(post)+' gold per win',()=>change(tax?'support':'tax'),!canEdit);
 button(box,state.army.length+detachedCount(state)<36?'Recall soldier':'Warband full',()=>change('recall'),!canEdit||state.army.length+detachedCount(state)>=36);
}

export function renderCouncil(ctx){
 const {body,actions,button,state,scroll,act,canEdit}=ctx;
 for(const [id,label] of [['council','Territories'],['fronts','Fronts'],['officers','Commanders'],['kingdom','Kingdom'],
  ['treaties','Treaties'],['rivals','Border wars'],['oaths','Oaths'],['drills','Siege drills'],
  ['court','Royal court'],['capitals','Capitals'],['generals','Generals'],['intrigue','Intrigue'],
  ['rebellion','Civil war'],['succession','Succession'],['throne','Throne'],
  ['ledger','Ledger'],['economy','Economy'],['caravans','Caravans'],['mercenaries','Mercenaries'],['incursions','Incursions']]){
  const tab=button(actions,label,()=>act.council(id));
  tab.setAttribute('aria-pressed',scroll===id);
  if(id==='incursions'&&state.incursions.threat)tab.classList.add('court-alert');
  if(id==='intrigue'&&intrigueWarning(state)||id==='rebellion'&&state.rebellion)tab.classList.add('court-alert');
  if(id==='succession'&&successionWarning(state)||id==='throne'&&state.claims.includes('keep')&&!state.throne.law)
   tab.classList.add('council-ready');
 }
 if(state.incursions.threat&&['council','fronts','throne','economy','caravans'].includes(scroll))
  button(body,incursionWarning(state),()=>act.council('incursions')).className='front-alert';
 if(['court','intrigue','rebellion','succession','throne','economy','caravans','incursions'].includes(scroll)&&state.war.threat){
  button(body,warningText(state.war.threat)+' · Respond',()=>act.council('fronts')).className='front-alert';
 }
 if(['court','generals','fronts','rivals'].includes(scroll)&&intrigueWarning(state)){
  button(body,intrigueWarning(state),()=>act.council('intrigue')).className='front-alert';
 }
 if(['council','court','generals','fronts','intrigue','throne'].includes(scroll)&&state.rebellion)
  button(body,rebelWarning(state),()=>act.council('rebellion')).className='front-alert';
 if(['council','rivals','treaties'].includes(scroll)&&successionWarning(state))
  button(body,successionWarning(state),()=>act.council('succession')).className='election-alert';
 if(scroll==='rebellion'){
  royalBanner(body,'rebel','The fractured realm',state.rebellion?'A banner in revolt':'Civil war');
  return renderRebellion(ctx,canEdit);
 }
 if(scroll==='succession'){
  royalBanner(body,'succession','The four houses','Royal succession');
  return renderSuccession(ctx,canEdit);
 }
 if(scroll==='ledger')return renderLedger(ctx);
 if(scroll==='economy')return renderEconomy(ctx,canEdit);
 if(scroll==='caravans')return renderCaravans(ctx,canEdit);
 if(scroll==='mercenaries')return renderMercenaries(ctx,canEdit);
 if(scroll==='incursions')return renderIncursions(ctx,canEdit);
 if(scroll==='throne')return renderThrone(ctx,canEdit);
 if(scroll==='court')return renderCourt(ctx,canEdit);
 if(scroll==='capitals')return renderCapitals(ctx,canEdit);
 if(scroll==='intrigue')return renderIntrigue(ctx,canEdit);
 if(scroll==='generals')return renderGenerals(ctx,canEdit);
 if(scroll==='oaths')return renderOaths(ctx,canEdit);
 if(scroll==='rivals')return renderRivals(ctx);
 if(scroll==='treaties')return renderDiplomacy(ctx,canEdit);
 if(scroll==='fronts')return renderFronts(ctx);
 if(!canEdit)add(body,'p','Visit a settlement to manage officers and garrisons.');
 if(scroll==='kingdom'){
  renderKingdom(body,state,act.councilChanged,canEdit);
  return state.gold+' gold · The first three forts unlock new tiers. Buildings survive lost territory.';
 }
 if(scroll==='drills'){
  renderDrills(ctx);
  return 'Rehearse any siege with a borrowed army. No campaign costs or rewards.';
 }
 if(scroll==='officers'){
  renderOfficers(body,state,act.councilChanged,canEdit);
  return state.gold+' gold · One commander can serve alongside Crown.';
 }
 if(state.war.threat){
  const notice=button(body,warningText(state.war.threat)+' · Respond',()=>act.council('fronts'));
  notice.className='front-alert';
 }
 if(intrigueWarning(state))button(body,intrigueWarning(state),()=>act.council('intrigue')).className='front-alert';
 const grid=add(body,'div');
 grid.className='fort-grid';
 for(const [id,fort] of Object.entries(FORTS)){
  const held=state.owned.includes(id),lock=lockedReason(state,id);
  const root=add(grid,'article');
  root.dataset.fort=id;
  const header=add(root,'header');
  portrait(header,id,held);
  const copy=add(header,'div');
  add(copy,'small',fort.region+(state.capital===id?' · Capital':''));
  add(copy,'h3',fort.name);
  add(copy,'span',held?'Crown territory':occupied(state,id)?'Occupied · Retake for 85 gold':lock?'Locked':'Victory · +'+fort.gold+' gold');
  const details=add(root,'section');
  const road=NODES.find(n=>n.id===fort.road[1]).name;
  add(details,'strong',(held?'Road open to ':'Capture for a road to ')+road);
  if(!held||!state.garrison[id])add(details,'p',fort.support);
  if(held)postControls(details,ctx,id);
  else add(details,'p',occupied(state,id)?(state.garrison[id]?'Retake this castle to free your soldier.':'Break through the new garrison to restore control.'):lock||fort.warning);
  button(details,(held?'Visit ':'Scout ')+fort.name,()=>act.track(id)).className='fort-track';
 }
 const count=heldForts(state).length;
 return (count===4?'Marches united':'Crown holds '+count+' of 4 forts')+' · '+state.army.length+' marching · '+garrisonIncome(state)+' gold per victory';
}

function renderDrills({body,button,act,canEdit}){
 const options=act.drillOptions;
 if(act.exerciseResult)add(body,'p',act.exerciseResult).className='drill-result';
 const panel=add(body,'div');
 panel.className='drill-panel';
 const form=add(panel,'section'),preview=add(panel,'article');
 function choice(label,key,items){
  const group=add(form,'label',label),list=add(group,'select');
  list.setAttribute('aria-label',label);
  for(const [id,name] of items)list.add(new Option(name,id));
  list.value=options[key]??'';
  list.onchange=()=>{
   options[key]=list.value||null;
   if(options.mode==='attack'&&options.officer===options.site){options.officer=null;officerList.value='';}
   paint();
  };
  return list;
 }
 choice('Battle','mode',[['attack','Attack the gates'],['defend','Defend the walls'],['veteran','Defend against veterans']]);
 choice('Fortress','site',Object.entries(FORTS).map(([id,f])=>[id,f.name]));
 choice('Crown’s class','classId',[['vanguard','Vanguard'],['tideblade','Tideblade'],['warden','Warden']]);
 choice('Regiment','origin',drillOrigins.map(id=>[id,REGIMENTS[regimentAt(id)].name]));
 choice('Specialists','specialists',[['ordinary','Regular troops only'],
  ...Object.entries(ELITES).map(([id,elite])=>[id,'3 × '+elite.name]),
  ['mixed','All four oath regiments']]);
 const officerList=choice('Commander','officer',[['','No commander'],...Object.keys(OFFICERS).map(id=>[id,officerName(id)])]);
 function paint(){
  for(const option of officerList.options)option.disabled=options.mode==='attack'&&option.value===options.site;
  const {site,origin,officer,classId}=options;
  const fort=FORTS[site];
  preview.dataset.fort=site;
  preview.replaceChildren();
  const header=add(preview,'header');
  const defend=options.mode!=='attack';
  portrait(header,site,defend);
  const text=add(header,'div');
  add(text,'small',fort.region);
  add(text,'h3',fort.name);
  add(text,'span','Level 6 · '+ULTIMATES[classId].name);
  const detail=add(preview,'section');
  add(detail,'p',defend?'Hold the gate against three waves. Target the battering ram to interrupt its strike.':fort.warning);
  const {armyOrigins,borrowed}=drillRoster(origin,options.specialists);
  const count=borrowed.reduce((n,group)=>n+group.count,0);
  add(detail,'strong',count?(11-count)+' regulars, a Holy Mage and '+count+' specialists':'11 regulars and a Holy Mage');
  add(detail,'p',REGIMENTS[regimentAt(origin)].name+' · '+regimentTrait(origin));
  for(const group of borrowed){
   const elite=ELITES[group.id],row=add(detail,'div');
   const token=add(row,'canvas');
   token.width=token.height=120;
   token.style.maxWidth='56px';
   token.setAttribute('aria-hidden','true');
   drawElite(token,group.id);
   const caption=add(row,'p');
   add(caption,'strong',group.count+' × '+elite.name);
   add(caption,'br');
   add(caption,'span',elite.detail);
  }
  if(officer){
   const info=OFFICERS[officer];
   const favored=armyOrigins.filter(id=>info.regiments.includes(regimentAt(id))).length>=FAVORED_COUNT;
   const line=add(detail,'div');
   line.append(commanderPortrait(officer));
   add(line,'strong',info.spell+(favored?' · +25% charge speed':''));
   add(detail,'p',info.detail(info.power[0]));
  }
  add(detail,'p','Rank III weapons and armor · Two HP and two MP potions');
 }
 paint();
 button(form,'Start siege drill',act.startDrill,!canEdit);
 add(form,'p','Attack to practice a capture, or defend your own gate. Your campaign stays unchanged.');
}
