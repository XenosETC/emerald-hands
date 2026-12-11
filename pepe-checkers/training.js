import {legalMoves,play} from "./engine.mjs?v=forecast-3";
import {lessons,initialPosition,assessLesson,readPractice,writePractice} from "./training.mjs?v=1";
const $=id=>document.getElementById(id),board=$("board"),select=$("lesson-select");
const coordinate=i=>"abcdefgh"[i%8]+(8-Math.floor(i/8));
let storage;try{storage=localStorage;}catch{}
let completed=readPractice(storage),lesson,position,path=[],selected=null,focusIndex=42,outcome;
const cells=Array.from({length:64},(_,index)=>{
  const square=document.createElement("button");square.type="button";square.className=(Math.floor(index/8)+index%8)%2?"dark":"light";square.dataset.index=index;
  square.disabled=square.className==="light";if(square.disabled)square.setAttribute("aria-hidden","true");
  square.addEventListener("click",()=>choose(index));return square;
});board.append(...cells);
function renderOptions(){select.replaceChildren(...lessons.map((item,index)=>{const option=document.createElement("option");option.value=item.id;option.textContent=`${index+1}. ${item.name}${completed.includes(item.id)?" · Complete":""}`;return option;}));select.value=lesson?.id||lessons[0].id;$("practice-progress").textContent=`${completed.length}/${lessons.length} complete`;}
function start(id){
  lesson=lessons.find(item=>item.id===id)||lessons[0];position=initialPosition(lesson);path=[];selected=null;focusIndex=legalMoves(position)[0].from;outcome=assessLesson(lesson,path);
  $("lesson-title").textContent=lesson.name;$("lesson-goal").textContent=lesson.goal;$("practice-hint").textContent=lesson.hint;$("lesson-hint").setAttribute("aria-expanded","false");renderOptions();render();
}
function render(){
  const moves=outcome.state==="playing"?legalMoves(position):[];
  $("practice-feedback").textContent=outcome.message;document.querySelector(".practice-feedback").dataset.state=outcome.state;
  $("next-lesson").hidden=outcome.state!=="solved"||lessons.indexOf(lesson)===lessons.length-1;
  for(const [index,square] of cells.entries()){
    if(square.disabled)continue;const piece=position.board[index],destination=moves.find(m=>m.from===selected&&m.to===index),selectable=moves.some(m=>m.from===index);
    square.classList.toggle("target",!!destination);square.classList.toggle("capture-target",destination?.capture!=null);square.classList.toggle("selectable",selectable);
    square.tabIndex=index===focusIndex?0:-1;square.setAttribute("aria-pressed",String(selected===index));square.setAttribute("aria-disabled",String(!destination&&!selectable));
    square.setAttribute("aria-label",`${coordinate(index)}, ${piece?(piece>0?"Emerald":"Crimson")+(Math.abs(piece)===2?" king":" piece"):"empty"}${destination?", capture destination":selectable?", can move":""}`);
    square.replaceChildren();if(piece){const token=document.createElement("span");token.className=`piece ${piece>0?"emerald":"crimson"}${Math.abs(piece)===2?" king":""}`;const image=document.createElement("img");image.src=piece>0?"../pepe-poker/avatars/emerald.webp":"../pepe-poker/avatars/fallen.webp";image.alt="";token.append(image);square.append(token);}
  }
  requestAnimationFrame(fit);
}
function choose(index){
  if(outcome.state!=="playing")return;const moves=legalMoves(position),move=moves.find(m=>m.from===selected&&m.to===index);
  focusIndex=index;
  if(move){position=play(position,move.from,move.to);path.push([move.from,move.to]);selected=position.chain;outcome=assessLesson(lesson,path);
    if(outcome.state==="solved"){completed=[...new Set([...completed,lesson.id])];const saved=writePractice(storage,completed);$("practice-save").textContent=saved?"Practice saved; match unchanged.":"Complete for this visit. Storage unavailable.";renderOptions();}
  }else if(moves.some(m=>m.from===index))selected=index;else selected=position.chain;
  render();cells[focusIndex].focus({preventScroll:true});
}
board.addEventListener("keydown",event=>{
  if(event.key==="Escape"){selected=position.chain;render();event.preventDefault();return;}
  const delta={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[event.key];if(!delta)return;
  event.preventDefault();let row=Math.floor(focusIndex/8),col=focusIndex%8;
  while(true){row+=delta[0];col+=delta[1];if(row<0||row>7||col<0||col>7)return;const index=row*8+col;if(!cells[index].disabled){focusIndex=index;render();cells[index].focus({preventScroll:true});return;}}
});
select.addEventListener("change",()=>start(select.value));$("retry-lesson").addEventListener("click",()=>{start(lesson.id);cells[focusIndex].focus();});
$("next-lesson").addEventListener("click",()=>{start(lessons[lessons.indexOf(lesson)+1].id);cells[focusIndex].focus();});
$("lesson-hint").addEventListener("click",()=>{$("practice-hint-dialog").showModal();$("lesson-hint").setAttribute("aria-expanded","true");});
$("close-practice-hint").addEventListener("click",()=>$("practice-hint-dialog").close());
$("practice-hint-dialog").addEventListener("close",()=>{$("lesson-hint").setAttribute("aria-expanded","false");$("lesson-hint").focus({preventScroll:true});});
const area=document.querySelector(".practice-board-area");
function fit(){const size=Math.max(80,Math.floor(Math.min(560,area.clientWidth-34,area.clientHeight-34)));board.style.setProperty("--practice-board",size+"px");}
new ResizeObserver(fit).observe(area);window.addEventListener("resize",fit);
start(lessons.find(item=>!completed.includes(item.id))?.id||lessons[0].id);
