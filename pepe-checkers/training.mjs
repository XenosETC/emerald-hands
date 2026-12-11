import { analyzeCaptureRoute, legalMoves, play } from "./engine.mjs?v=forecast-3";

export const practiceKey = "pepe-checkers:practice-v1";
export const lessons = Object.freeze([
  { id: "first-jump", name: "The forced jump", goal: "Capture Crimson's last piece in one turn.",
    pieces: {42:1,35:-1}, kind: "win", hint: "Select C3, then the ring on E5. A jump takes priority over a quiet move.",
    success: "Captured! When a jump is available, a quiet move is not legal." },
  { id: "chain", name: "Finish the chain", goal: "Capture both Crimson pieces with this piece in one turn.",
    pieces: {42:1,35:-1,21:-1}, kind: "win", hint: "Start C3 → E5. Then continue from E5 to G7.",
    success: "Both captured. A forced chain keeps the same piece until no further jump remains." },
  { id: "crown", name: "A crown ends the turn", goal: "Crown your Emerald piece in one capture turn.",
    pieces: {17:1,10:-1,12:-1}, kind: "crown", hint: "B6 → D8 crowns your piece. Crowning ends the turn even if the new king could jump backward.",
    success: "Crowned! Your turn ends here; you cannot continue backward with the new king this turn." },
  { id: "backward", name: "The king's retreat", goal: "Capture the last Crimson piece with a backward king jump.",
    pieces: {28:2,37:-1}, kind: "win", hint: "The crowned piece on E5 can jump backward to G3.",
    success: "Kings can move and capture in both diagonal directions." },
  { id: "safe-landing", name: "Read the reply", goal: "Choose a capture landing Crimson cannot jump next turn.",
    pieces: {42:1,35:-1,33:-1,19:-1,10:1}, kind: "safe", hint: "Compare C3 → A5 with C3 → E5. The piece on D6 can jump a landing on E5.",
    success: "Crimson cannot jump A5 next turn. Later turns can still change the position." },
].map(lesson => Object.freeze({...lesson,pieces:Object.freeze(lesson.pieces)})));

export function initialPosition(lesson) {
  return {board:Object.assign(Array(64).fill(0),lesson.pieces),turn:1,chain:null,winner:0,repetitionHistory:false};
}

export function assessLesson(lesson, path) {
  const initial=initialPosition(lesson);let game=initial;const moves=[];
  for(const [from,to] of path){
    if(game.turn!==1||game.winner)return {state:"retry",message:"The lesson covers one Emerald turn. Retry to begin again."};
    const move=legalMoves(game).find(m=>m.from===from&&m.to===to);
    if(!move)return {state:"retry",message:"That move is not legal. Use a highlighted piece and landing."};
    moves.push(move);game=play(game,from,to);
  }
  if(!moves.length)return {state:"playing",message:lesson.goal};
  if(game.chain!==null)return {state:"playing",message:"Jump again with the same piece. The turn is not finished."};
  const forecast=analyzeCaptureRoute(initial,moves);
  const solved=lesson.kind==="win"?forecast.wins:lesson.kind==="crown"?forecast.crowns:!forecast.recapturable;
  return solved?{state:"solved",message:lesson.success}:{state:"retry",message:lesson.kind==="safe"?
    "Crimson can jump this landing on its next turn. Retry and compare the other route.":"The objective is not complete. Retry this lesson."};
}

export function readPractice(storage){
  try{const value=JSON.parse(storage.getItem(practiceKey)||"null");
    return value?.version===1&&Array.isArray(value.completed)?[...new Set(value.completed)].filter(id=>lessons.some(l=>l.id===id)):[];
  }catch{return [];}
}
export function writePractice(storage,completed){
  try{storage.setItem(practiceKey,JSON.stringify({version:1,completed:[...new Set(completed)].filter(id=>lessons.some(l=>l.id===id))}));return true;}catch{return false;}
}
