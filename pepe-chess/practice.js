(function () {
  "use strict";
  const {Chess} = window.PepeChessRules;
  const model = window.PepeChessPractice;
  const $ = id => document.getElementById(id);
  const board = $("practice-board");
  const roles = {k:"king",q:"queen",r:"rook",b:"bishop",n:"knight",p:"pawn"};
  let storage; try { storage = localStorage; } catch {}
  let completed = model.read(storage), lesson, game, selected = null, focusSquare = "g6", state = "playing", pending = null;
  const cells = new Map();
  for (let rank = 8; rank >= 1; rank--) for (let file = 0; file < 8; file++) {
    const square = "abcdefgh"[file] + rank;
    const button = document.createElement("button");
    button.type = "button"; button.dataset.square = square;
    button.className = (file + rank) % 2 === 1 ? "dark" : "light";
    button.addEventListener("click", () => choose(square));
    cells.set(square, button); board.append(button);
  }
  function options() {
    $("lesson-choice").replaceChildren(...model.lessons.map((item,index) => {
      const option = document.createElement("option"); option.value = item.id;
      option.textContent = `${index+1}. ${item.name}${completed.includes(item.id)?" · Complete":""}`; return option;
    }));
    $("lesson-choice").value = lesson.id;
    $("progress").textContent = `${completed.length}/${model.lessons.length} complete`;
  }
  function start(id) {
    lesson = model.lessons.find(item => item.id === id) || model.lessons[0];
    game = new Chess(lesson.fen); selected = pending = null; state = "playing";
    focusSquare = game.moves({verbose:true})[0].from;
    $("lesson-name").textContent = lesson.name; $("objective").textContent = lesson.goal;
    $("feedback").textContent = lesson.goal; $("hint-text").textContent = lesson.hint;
    options(); render();
  }
  function render() {
    const moves = state === "playing" && selected ? game.moves({square:selected,verbose:true}) : [];
    document.querySelector(".response").dataset.state = state;
    $("next").hidden = state !== "solved" || model.lessons.indexOf(lesson) === model.lessons.length-1;
    for (const [square,button] of cells) {
      const piece = game.get(square), move = moves.find(item => item.to === square);
      button.tabIndex = square === focusSquare ? 0 : -1;
      button.setAttribute("aria-pressed", String(square === selected));
      button.setAttribute("aria-disabled", String(state !== "playing"));
      button.setAttribute("aria-label", `${square}, ${piece?(piece.color==="w"?"White":"Black")+" "+roles[piece.type]:"empty"}${move?", legal destination":""}`);
      button.classList.toggle("legal", Boolean(move)); button.classList.toggle("capture", Boolean(move?.captured));
      button.classList.toggle("check", Boolean(piece?.type === "k" && piece.color === game.turn() && game.isCheck()));
      button.replaceChildren();
      if (piece) { const image = document.createElement("img"); image.src = `assets/pieces-v1/${piece.color==="w"?"white":"black"}-${roles[piece.type]}.png`; image.alt = ""; button.append(image); }
    }
    requestAnimationFrame(fit);
  }
  function finish(input) {
    const result = model.assess(lesson,input);
    if (result.state === "invalid") return;
    game.load(result.fen); state = result.state; selected = null; focusSquare = input.to;
    $("feedback").textContent = result.message;
    if (state === "solved") {
      completed = [...new Set([...completed,lesson.id])];
      $("save-status").textContent = model.save(storage,completed) ? "Practice saved; match unchanged." : "Complete for this visit. Storage unavailable.";
      options();
    }
    render(); cells.get(focusSquare).focus({preventScroll:true});
  }
  function choose(square) {
    if (state !== "playing" || pending) return;
    focusSquare = square;
    const moves = selected ? game.moves({square:selected,verbose:true}).filter(move => move.to === square) : [];
    if (moves.some(move => move.promotion)) {
      pending = {from:selected,to:square}; $("promote-dialog").showModal(); return;
    }
    if (moves.length) finish({from:selected,to:square});
    else { selected = game.get(square)?.color === game.turn() ? square : null; render(); }
  }
  board.addEventListener("keydown", event => {
    if (event.key === "Escape") { selected = null; render(); event.preventDefault(); return; }
    const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[event.key];
    if (!delta) return;
    event.preventDefault(); const file = "abcdefgh".indexOf(focusSquare[0])+delta[0], rank = Number(focusSquare[1])+delta[1];
    if (file < 0 || file > 7 || rank < 1 || rank > 8) return;
    focusSquare = "abcdefgh"[file]+rank; render(); cells.get(focusSquare).focus({preventScroll:true});
  });
  $("lesson-choice").addEventListener("change", () => start($("lesson-choice").value));
  $("retry").addEventListener("click", () => { start(lesson.id); cells.get(focusSquare).focus(); });
  $("next").addEventListener("click", () => { start(model.lessons[model.lessons.indexOf(lesson)+1].id); cells.get(focusSquare).focus(); });
  $("hint").addEventListener("click", () => $("hint-dialog").showModal());
  $("close-hint").addEventListener("click", () => $("hint-dialog").close());
  $("hint-dialog").addEventListener("close", () => $("hint").focus({preventScroll:true}));
  for (const button of document.querySelectorAll("[data-promote]")) button.addEventListener("click", () => {
    const input = {...pending,promotion:button.dataset.promote}; pending = null; $("promote-dialog").close(); finish(input);
  });
  function cancelPromotion() { pending = null; cells.get(focusSquare).focus({preventScroll:true}); }
  $("cancel-promotion").addEventListener("click", () => { $("promote-dialog").close(); cancelPromotion(); });
  $("promote-dialog").addEventListener("cancel", cancelPromotion);
  const space = document.querySelector(".board-space");
  function fit() { board.style.setProperty("--board-size", Math.max(80,Math.floor(Math.min(560,space.clientWidth-34,space.clientHeight-30)))+"px"); }
  new ResizeObserver(fit).observe(space); window.addEventListener("resize",fit);
  start(model.lessons.find(item => !completed.includes(item.id))?.id || model.lessons[0].id);
})();
