import {changes} from './ledger.js';
import {GOODS,BUILDINGS,season,production,caravanQuote,routeName,CAPACITY} from './economy.js';
import {incursionWarning} from './incursions.js';
import {warningText} from './warfare.js';
import {rebelWarning} from './rebellion.js';
import {royalBanner} from './throne-panel.js';

function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!==undefined)el.textContent=text;
 parent.append(el);
 return el;
}
const signed=n=>n>0?'+'+n:n===0?'–':String(n);
const due=n=>n+(n===1?' turn':' turns');
export function renderLedger({body,state:s,act,button}){
 const e=s.economy,now=season(s);
 royalBanner(body,'economy',now.name+' · Turn '+s.war.turn,'Kingdom ledger');
 const page=add(body,'section',undefined,'realm-ledger');
 const row=add(page,'div',undefined,'ledger-summary');
 const show=(label,value,detail)=>{
  const cell=add(row,'div');
  add(cell,'small',label);add(cell,'strong',value);add(cell,'span',detail);
 };
 const entries=changes(s);
 show('Treasury',s.gold+' gold',entries[0].delta.gold?signed(entries[0].delta.gold)+' since last turn':'No change yet');
 for(const [id,g] of Object.entries(GOODS)){
  const n=Math.min(CAPACITY-e.stock[id],production(s,g.site));
  show(g.name,e.stock[id]+' / '+CAPACITY,e.stock[id]===CAPACITY?'Store full':n?'+'+n+' next harvest':'No harvest');
 }
 const controls=add(page,'div',undefined,'ledger-tools');
 button(controls,'Trade and build',()=>act.council('economy'));
 button(controls,'Send goods',()=>act.council('caravans'));
 if(s.claims.length)button(controls,'Advance turn',act.waitTurn);
 const agenda=[];
 const item=(left,text,tab)=>agenda.push({left,text,tab});
 if(s.incursions.threat)item(s.incursions.threat.left,incursionWarning(s),'incursions');
 if(s.war.threat)item(s.war.threat.left,warningText(s.war.threat),'fronts');
 if(s.rebellion)item(s.rebellion.left,rebelWarning(s),'rebellion');
 for(const id of s.claims){
  const p=e.castles[id].project;
  if(p)item(p.left,routeName(id)+' · '+BUILDINGS[p.kind].name+' · '+(s.owned.includes(id)?due(p.left):'Paused'),'economy');
 }
 for(const c of e.caravans){
  const q=caravanQuote(s,c);
  item(c.left,routeName(c.from)+' → '+routeName(c.to)+' · '+due(c.left)+' · '+q.projected+' gold expected'+(q.atRisk?' · '+q.risk:''),'caravans');
 }
 add(page,'h3','Orders and deadlines');
 if(!s.claims.length)button(page,'Conquer a fortress to start production',()=>act.council('council'));
 else if(!agenda.length)add(page,'p','No caravans, construction or attacks pending.');
 for(const a of agenda.sort((a,b)=>a.left-b.left))
  button(page,a.text,()=>act.council(a.tab)).className='ledger-order';
 add(page,'h3','Net change by turn');
 add(page,'p','Includes purchases, harvests, contracts, trade and battles. The open row updates as you spend. Cargo leaves storage on dispatch.');
 const table=add(page,'table');
 const head=add(add(table,'thead'),'tr');
 for(const title of ['Turn','Gold',...Object.values(GOODS).map(g=>g.name)])add(head,'th',title);
 const tbody=add(table,'tbody');
 entries.forEach(({turn,delta},i)=>{
  const line=add(tbody,'tr');
  add(line,'th',i?turn:'Open');
  for(const n of Object.values(delta))add(line,'td',signed(n),n<0?'debit':n?'credit':'');
 });
 return s.gold+' gold · '+e.caravans.length+' / 2 caravans · '+GOODS[now.demand].name+' in demand';
}
