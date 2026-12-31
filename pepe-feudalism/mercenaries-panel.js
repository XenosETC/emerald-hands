import {GOODS} from './economy.js';
import {mercenaryPortrait} from './mercenary-art.js';
import {MERCENARIES,CONTRACT_LIMIT,mercenaryProgress,mercenaryQuote,hireMercenary,fieldMercenary,trainMercenary} from './mercenaries.js';

function add(root,tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 root.append(el);
 return el;
}
function contractCard(grid,{state:s,act,button},canEdit,id){
 const spec=MERCENARIES[id],p=mercenaryProgress(s,id);
 const card=add(grid,'article',null,'merc-card');
 card.dataset.mercenary=id;
 card.dataset.active=p.active;
 card.setAttribute('aria-label',spec.name);
 const update=(fn,...args)=>{
  if(fn(s,id,...args,canEdit))act.councilChanged(s.journal,'[data-mercenary="'+id+'"]');
 };

 const head=add(card,'header');
 head.append(mercenaryPortrait(id));
 const bio=add(head,'div');
 add(bio,'small',spec.role+' · '+['I','II','III'][p.rank-1]);
 add(bio,'h3',spec.name);
 const badge=p.left?(p.active?'With Crown':'Reserve')+' · '+p.left+(p.left===1?' battle':' battles'):'For hire';
 add(bio,'span',badge);
 const body=add(card,'div',null,'merc-story');
 const stat=add(body,'div',null,'merc-stat');
 for(const text of [p.hp+' HP',p.damage+' attack',spec.range+' reach'])add(stat,'span',text);
 add(body,'strong',spec.spell+' · every '+p.period+'s');
 add(body,'p',spec.detail(p.power));
 const track=add(body,'div',null,'merc-renown');
 add(track,'strong',p.next?'Renown '+p.renown+' / '+p.next:'Mastered');
 for(let i=0;i<5;i++)add(track,'i',null,i<p.renown?'won':'');
 add(body,'p',(p.rank===3?'Mastery · ':'At rank III · ')+spec.mastery,'merc-perk');
 if(p.rank===1)add(body,'small','Two wins unlock Steel and Focus.');
 else{
  const options=add(body,'div',null,'merc-focus');
  for(const [key,title] of [['steel','Steel'],['focus','Focus']]){
   const choice=button(options,title,()=>update(trainMercenary,key),!canEdit);
   choice.setAttribute('aria-label',title+' · '+spec.name);
   choice.setAttribute('aria-pressed',p.focus===key);
  }
  add(body,'small','Steel gives 35 HP and 4 attack. Focus cuts spell cooldowns by 1.5s.');
 }
 const foot=add(card,'footer');
 if(p.left)button(foot,(p.active?'Stand down ':'Field ')+spec.name,()=>update(fieldMercenary),!canEdit);
 if(p.left===CONTRACT_LIMIT){
  add(foot,'small','Fully paid · '+CONTRACT_LIMIT+' battles');
  return;
 }
 const offers=add(foot,'div',null,'merc-offers');
 for(const term of ['single','company','barter']){
  const offer=mercenaryQuote(s,id,term);
  if(!offer.room)continue;
  const verb=offer.goods?'Barter':p.left?'Extend':'Hire';
  const length=offer.battles+(offer.battles===1?' battle':' battles');
  const [good,quantity]=Object.entries(spec.goods)[0];
  const goods=GOODS[good].name;
  const cost=offer.goods?quantity+' '+goods:offer.gold+' gold';
  const text=offer.goods?'Barter · '+cost+' for 1 battle':verb+' · '+length+' · '+cost;
  const control=button(offers,text,()=>update(hireMercenary,term),!canEdit||!offer.available);
  control.setAttribute('aria-label',verb+' '+spec.name+' · '+length+' · '+cost);
  if(offer.goods)add(offers,'small',goods+' in store · '+(s.economy?.stock?.[good]??0));
 }
}

export function renderMercenaries(ctx,canEdit){
 const {body,state:s}=ctx;
 const captain=MERCENARIES[s.mercenaries.active];
 const brief=add(body,'section',null,'merc-guide');
 add(brief,'h3','Legendary mercenaries');
 add(brief,'p','One mercenary fights beside your army and casts automatically. A battle spends one charge, even if you withdraw. Drills and reserve duty are free.');
 add(brief,'p',canEdit?'Earn one renown per victory. Training stays with each mercenary between contracts.':'Visit a friendly settlement to manage contracts.');
 const grid=add(body,'div',null,'merc-grid');
 for(const id of Object.keys(MERCENARIES))contractCard(grid,ctx,canEdit,id);
 return s.gold+' gold · '+(captain?captain.name+' with Crown':'No mercenary deployed');
}
