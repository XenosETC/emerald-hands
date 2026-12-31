import {dutyReason} from './duties.js';
import {detachedCount} from './expedition-status.js';
import {OATHS,OATH_READY,oathStage,oathObjective,eliteUnlocked,acceptOath,claimOath} from './oaths.js';
import {officerName,officerAvailable,appointOfficer} from './officers.js';
import {commanderPortrait} from './commander-portraits.js';
import {ELITES,drawElite,recruitElite,eliteReason} from './elites.js';
import {NODES} from './world-data.js';

function add(root,tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 root.append(el);
 return el;
}

function rewardPreview(card,id,claimed){
 const elite=ELITES[id];
 const prize=add(card,'section',null,'oath-prize');
 const token=add(prize,'canvas');
 token.width=token.height=180;
 token.setAttribute('aria-hidden','true');
 drawElite(token,id);
 const details=add(prize,'div');
 add(details,'small',(claimed?'Unlocked':'Reward')+' · '+elite.cost+' gold per soldier');
 add(details,'strong',elite.name);
 add(details,'small','+'+elite.hp+' HP · +'+elite.damage+' damage');
 add(details,'p',elite.detail);
}

function renderCard(grid,{state:s,body,act,button},canEdit,id){
 const spec=OATHS[id],elite=ELITES[id],name=officerName(id);
 const hired=s.officers.includes(id),serving=s.officer===id;
 const stage=oathStage(s,id),claimed=eliteUnlocked(s,id),objective=oathObjective(s,id);
 const card=add(grid,'article',null,'oath-card');
 card.dataset.oath=id;
 card.dataset.stage=stage;
 card.setAttribute('aria-label',name+' · '+spec.title);
 const header=add(card,'header');
 header.append(commanderPortrait(id));
 const title=add(header,'div');
 add(title,'small',name+' · '+(serving?'Serving':hired?'Reserve':'Not hired'));
 add(title,'h3',spec.title);

 const story=add(card,'div',null,'oath-story');
 if(objective){
  const track=add(story,'div',null,'oath-track');
  track.setAttribute('aria-hidden','true');
  for(let n=1;n<=spec.chapters.length;n++)add(track,'i',null,n<stage?'done':n===stage?'active':'');
  add(story,'strong','Chapter '+stage+'/3 · '+objective.name);
  if(objective.line)add(story,'p','“'+objective.line+'”','oath-vow');
  add(story,'p',objective.text);
  if(objective.hint)add(story,'p',objective.hint,'oath-hint');
 }else if(stage>=OATH_READY){
  add(story,'strong',claimed?'Oath fulfilled':'3/3 · Ready to claim');
  add(story,'p',spec.ending);
 }else{
  add(story,'p','“'+spec.vow+'”','oath-vow');
  add(story,'small','First task · '+spec.chapters[0].text);
 }

 rewardPreview(card,id,claimed);
 const foot=add(card,'footer');
 function change(fn){
  if(!fn(s,id,canEdit))return;
  act.councilChanged(s.journal,'[data-oath="'+id+'"]');
  body.querySelector('[data-oath="'+id+'"] button')?.focus({preventScroll:true});
 }
 const townOnly=(label,fn)=>button(foot,label,()=>change(fn),!canEdit);
 const track=id=>{
  const place=NODES.find(node=>node.id===id);
  button(foot,'Track '+place.name,()=>act.track(id));
 };
 if(!hired){
  if(officerAvailable(s,id))button(foot,'Hire in Commanders',()=>act.council('officers'));
  else{
   add(foot,'small','Defeat '+name+' to hire this commander.');
   track(id);
  }
 }else if(claimed){
  const reason=eliteReason(s,id,canEdit);
  if(reason)add(foot,'small',reason);
  button(foot,'Recruit '+elite.name+' · '+elite.cost+' gold',()=>change(recruitElite),!!reason);
 }else if(stage===OATH_READY)townOnly('Claim '+elite.name,claimOath);
 else if(!stage)townOnly('Accept oath',acceptOath);
 else if(!serving){
  const duty=dutyReason(s,id);
  add(foot,'small',duty||'Assign '+name+' to advance this oath.');
  if(!duty)townOnly('Assign '+name,appointOfficer);
 }else{
  track(objective.target);
  const threat=s.war?.threat;
  if(threat&&(objective.alternate==='defense'||objective.alternate==='interception'&&threat.left>1))
   button(foot,'View invasion',()=>act.council('fronts'));
 }
}

export function renderOaths(ctx,canEdit){
 const {state,body}=ctx;
 const ids=Object.keys(OATHS);
 const unlocked=ids.filter(id=>eliteUnlocked(state,id)).length;
 add(body,'p','Accept an oath, then win its three chapters with that commander serving. Claim the regiment here in a settlement. Drills never advance an oath.','oath-guide');
 const grid=add(body,'div',null,'oath-grid');
 for(const id of ids)renderCard(grid,ctx,canEdit,id);
 return unlocked+'/4 elite regiments · '+(state.army.length+detachedCount(state))+'/36 soldiers · '+state.gold+' gold';
}
