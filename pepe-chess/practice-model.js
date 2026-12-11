(function (root) {
  "use strict";
  const key = "emerald-pepe-chess-practice-v1";
  const lessons = Object.freeze([
    {id:"mate",name:"Close the net",fen:"7k/8/5KQ1/8/8/8/8/8 w - - 0 1",goal:"Deliver checkmate in one move.",kind:"mate",hint:"The queen can go from G6 to G7, protected by your king.",success:"Checkmate! The queen closes the escape squares while your king protects her."},
    {id:"capture",name:"The knight's leap",fen:"6k1/8/8/3q4/8/2N5/8/6K1 w - - 0 1",goal:"Capture the unguarded queen with your knight.",kind:"capture",hint:"A knight jumps in an L shape. Look from C3 to D5.",success:"Queen captured. The knight jumps over intervening squares; this exercise is about its capture pattern."},
    {id:"escape",name:"Step out of check",fen:"4r1k1/8/8/8/8/8/8/R3K3 w Q - 0 1",goal:"Move your king out of the rook's check.",kind:"escape",hint:"Castling is illegal while in check. Move the king from E1 to D2, F2, D1 or F1.",success:"Your king escaped check. Castling could not be used while the starting square was attacked."},
    {id:"promotion",name:"A pawn's new crown",fen:"7k/P7/8/8/8/8/8/7K w - - 0 1",goal:"Promote the pawn. Choose any promotion piece.",kind:"promotion",hint:"Move A7 to A8, then choose queen, rook, bishop or knight.",success:"Promoted! You choose the new piece when a pawn reaches the last rank."},
    {id:"castle",name:"King and rook together",fen:"4k3/8/8/8/8/8/8/4K2R w K - 0 1",goal:"Castle kingside to move king and rook together.",kind:"castle",hint:"Select the king on E1 and choose G1. The rook moves from H1 to F1 automatically.",success:"Castled! The king crossed two squares and the rook moved beside it. The king's path must be safe."},
  ].map(Object.freeze));

  function assess(lesson, input) {
    const game = new root.PepeChessRules.Chess(lesson.fen);
    const startedInCheck = game.isCheck();
    let move;
    try { move = game.move(input); } catch { return {state:"invalid",message:"That move is not legal. Choose a highlighted destination."}; }
    const solved = lesson.kind === "mate" ? game.isCheckmate()
      : lesson.kind === "capture" ? move.piece === "n" && move.captured === "q"
      : lesson.kind === "escape" ? startedInCheck && move.piece === "k"
      : lesson.kind === "promotion" ? Boolean(move.promotion)
      : move.flags.includes("k");
    return {state:solved?"solved":"retry",message:solved?lesson.success:"Legal move, but the objective is not complete. Retry and compare the other choices.",fen:game.fen(),san:move.san};
  }

  function read(storage) {
    try {
      const value = JSON.parse(storage.getItem(key) || "null");
      return value?.version === 1 && Array.isArray(value.completed)
        ? [...new Set(value.completed)].filter(id => lessons.some(lesson => lesson.id === id)) : [];
    } catch { return []; }
  }
  function save(storage, completed) {
    try {
      storage.setItem(key, JSON.stringify({version:1,completed:[...new Set(completed)].filter(id => lessons.some(lesson => lesson.id === id))}));
      return true;
    } catch { return false; }
  }
  root.PepeChessPractice = Object.freeze({key,lessons,assess,read,save});
})(typeof window === "undefined" ? globalThis : window);
