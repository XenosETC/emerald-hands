(() => {
  'use strict';
  // Each leg ends with a real 28 m corner window or the final arch. Jumps,
  // slides and lane changes use the classic controls and collision rules.
  const gates = [
    {at:105,lane:1,type:'gap'},  {at:210,lane:1,type:'gate'},
    {at:315,lane:0},             {at:450,turn:'left'},
    {at:545,lane:2},             {at:645,lane:2,type:'gap'},
    {at:745,lane:1,type:'gate'}, {at:900,turn:'right'},
    {at:995,lane:2,type:'gap'},  {at:1080,lane:1,type:'gate'},
    {at:1165,lane:0,type:'gap'}, {at:1250,lane:1,type:'gate'},
  ];
  const paces = [28,34,40];
  const names = ['Left','Center','Right'];
  const key = 'pepe-temple-relay-v1';
  let selected = false, temporary = null, best = null, blocked = false;
  let results, score, streak, longest, feedback;
  const $ = id => document.getElementById(id);
  const put = (node, text) => { if (node.textContent !== String(text)) node.textContent = text; };
  const mode = $('relayMode');
  const hud = document.querySelector('.hud');
  const intro = ['overline','title','message'].map(id => $(id).textContent);
  const track = document.createElement('section');
  track.id = 'relayTrack';
  track.hidden = true;
  track.innerHTML = '<div class="relay-heading"><small id="relayStep"></small><div id="relayPips" aria-hidden="true"></div></div><div class="relay-order"><strong id="relayMove" role="status"></strong><span id="relayRange"></span></div><div class="relayTimer"><i></i></div>';
  hud.after(track);
  const pips = gates.map(() => $('relayPips').appendChild(document.createElement('i')));
  const report = document.createElement('div');
  report.id = 'relayReport';
  report.hidden = true;
  $('message').after(report);
  const moves = document.querySelectorAll('[data-action]');
  const timer = track.querySelector('.relayTimer i');

  function read() {
    let saved = null;
    blocked = false;
    try {
      const raw = localStorage.getItem(key);
      if (raw != null) {
        const n = JSON.parse(raw)?.best;
        if (Number.isInteger(n) && n >= 0 && n <= gates.length) saved = n;
      }
    } catch { blocked = true; }
    best = temporary == null ? saved : Math.max(saved ?? 0, temporary);
  }
  function save() {
    read();
    const previous = best;
    best = Math.max(score, best ?? 0);
    if (previous !== best || temporary !== null) {
      try {
        localStorage.setItem(key, JSON.stringify({best}));
        temporary = null;
        blocked = false;
      } catch { temporary = best; blocked = true; }
    }
    return previous;
  }
  function bestLabel() {
    const scope = blocked || temporary !== null ? 'This visit' : 'Local best';
    return best == null ? '12 seals · 3 legs · about 38 seconds' : scope + ' · ' + best + '/12 seals';
  }
  function label(id, text) { put($(id).previousElementSibling, text); }
  function setHud() {
    label('jade', selected ? 'SEALS' : 'JADE');
    label('best', selected ? 'BEST' : 'BEST RUN');
    label('flow-count', selected ? 'STREAK' : 'JADE FLOW');
    if (selected) {
      put($('jade'), (score || 0) + '/12');
      put($('flow-count'), streak || 0);
      put($('best'), best == null ? '—' : best + '/12');
    }
  }

  function mount(switchMode) {
    mode.hidden = false;
    mode.onclick = () => {
      const url = new URL(location.href);
      if (selected) url.searchParams.delete('challenge');
      else url.searchParams.set('challenge', 'relay');
      try {
        history.replaceState(history.state, '', url);
        window.dispatchEvent(new Event('arcade:modechange'));
      } catch { /* In embedded previews the mode can still change locally. */ }
      switchMode(!selected);
    };
    if (new URLSearchParams(location.search).get('challenge') === 'relay') switchMode(true);
    else put(mode, 'Play Jade Relay');
    window.addEventListener('storage', e => {
      if (e.key !== null && e.key !== key) return;
      if (e.newValue === null) temporary = null;
      if (!selected) return;
      read();
      setHud();
      put($('record-status'), bestLabel());
    });
  }
  function clearGuide() {
    track.hidden = true;
    delete track.dataset.cue;
    moves.forEach(button => button.removeAttribute('data-cue'));
  }
  function choose(value) {
    selected = value;
    document.body.classList.toggle('relay', selected);
    report.hidden = true;
    score = streak = 0;
    clearGuide();
    read();
    setHud();
    put(mode, selected ? 'Classic run' : 'Play Jade Relay');
    if (!selected) return intro;
    $('record-actions').hidden = true;
    put($('record-status'), bestLabel());
    $('record-status').dataset.state = 'saved';
    return ['TEMPLE CHALLENGE', 'Jade Relay', 'Follow the jade lane. Jump or slide when the sign turns gold. Turn at both corners. Miss a seal? Keep running.'];
  }
  function begin() {
    results = [];
    score = streak = longest = feedback = 0;
    read();
    setHud();
    put($('record-status'), bestLabel());
    report.hidden = true;
    for (const pip of pips) pip.removeAttribute('data-hit');
    const objects = [];
    gates.forEach(({at, lane, turn, type}, pattern) => {
      if (turn) return;
      for (let i = 0; i < 3; i++) {
        if (lane === i && !type) continue;
        objects.push({lane:i, z:at+7, type:i===lane ? type : 'idol', pattern, hit:false});
      }
      for (let i = 1; i <= 5; i++) objects.push({lane,z:at+7-i*8,type:'jade',pattern,hit:false});
    });
    return objects;
  }
  function leg() { return Math.min(2, Math.floor(results.length/4)); }
  function pace() { return paces[leg()]; }

  function cue(distance, lane, turn) {
    const gate = gates[results.length];
    const gap = Math.max(0, gate.at-distance);
    const direction = gate.lane < lane ? 'left' : 'right';
    const shift = !gate.turn && lane !== gate.lane;
    const move = gate.type === 'gap' ? 'jump' : gate.type === 'gate' ? 'slide' : '';
    const ready = gate.turn ? turn.window && !turn.accepted
      : shift || (move && gap <= pace() * (move==='jump' ? .76 : .66));
    const prompt = gate.turn ? turn.accepted ? 'Turn locked' : 'Turn ' + gate.turn
      : shift ? (direction === 'left' ? '← ' : '→ ') + names[gate.lane] + (move ? ' · ' + move : '')
      : move === 'jump' ? '↑ Jump' : move === 'slide' ? '↓ Slide' : 'Hold ' + names[gate.lane].toLowerCase();
    const command = ready ? (gate.turn || (shift ? direction : move)) : '';
    track.toggleAttribute('data-urgent', !!(ready && !shift));
    if (track.dataset.cue !== command) {
      track.dataset.cue = command;
      moves.forEach(b => b.toggleAttribute('data-cue', b.dataset.action === command));
    }
    track.hidden = false;
    put($('relayStep'), 'LEG ' + (leg()+1) + '/3');
    put($('relayMove'), prompt + (ready && !shift ? ' now' : !shift && !ready && move ? ' soon' : ''));
    put($('relayRange'), Math.ceil(gap) + ' m');
    const start = gates[results.length-1]?.at || 0;
    timer.style.transform = 'scaleX(' + (gap / (gate.at-start)) + ')';
    return prompt;
  }

  function pause(distance, lane, turn) {
    const hint = cue(distance, lane, turn);
    clearGuide();
    return score + '/12 seals · Leg ' + (leg()+1) + ' of 3\n' + hint + ' in ' + Math.ceil(gates[results.length].at-distance) + ' m.';
  }

  function advance(dt, distance, lane, turn, turnEvent, objects, travelled, clears) {
    const gate = gates[results.length];
    const index = results.length;
    feedback = Math.max(0,feedback-dt);
    let hit = null;
    for (const o of objects) {
      o.z -= travelled;
      if (o.hit || o.z > 7) continue;
      o.hit = true;
      if (o.type === 'jade' && lane === o.lane) window.TempleFeedback?.emit('jade',o);
    }
    if (gate.turn ? turnEvent : distance >= gate.at) {
      const obstacle = objects.find(o => o.pattern===index && o.lane===lane && o.type!=='jade');
      hit = gate.turn ? turnEvent.type === 'completed' : !obstacle || clears(obstacle);
      results.push(hit);
      pips[index].dataset.hit = String(hit);
      if (hit) { score++; longest = Math.max(longest, ++streak); } else streak = 0;
      feedback = .56;
      put($('jade'), score + '/12');
      put($('flow-count'), streak);
      window.TempleFeedback?.emit(hit?'clear':'shield', {lane, label:hit ? '+1 SEAL' : 'MISSED'});
    }
    if (results.length === gates.length) return {hit,finished:true};
    cue(distance,lane,turn);
    put($('zone'), 'JADE RELAY · LEG ' + (leg()+1) + '/3');
    put($('zone-next'), pace() + ' M/S · ' + (12-results.length) + ' TO GO');
    $('zone-progress').style.width = Math.min(100,distance/12.5) + '%';
    if (hit !== null) track.dataset.flash = hit ? 'hit' : 'miss';
    if (!feedback) delete track.dataset.flash;
    return {hit,finished:false};
  }

  function finish(show) {
    clearGuide();
    const previous = save();
    const turns = gates.filter((gate,i) => gate.turn && results[i]).length;
    window.ArcadeSeasons?.record('relay', score, {streak:longest, turns});
    setHud();
    put($('record-status'), bestLabel());
    report.replaceChildren();
    for (let i=0; i<3; i++) {
      const card = document.createElement('div');
      const n = results.slice(i*4,i*4+4).filter(Boolean).length;
      card.innerHTML = '<small>Leg ' + (i+1) + '</small><b>' + n + '/4</b>';
      card.classList.toggle('perfect', n===4);
      report.append(card);
    }
    report.hidden = false;
    const headline = score === 12 ? 'Perfect relay!' : score + '/12 seals';
    show(previous != null && score > previous ? 'NEW RELAY BEST' : 'JADE RELAY COMPLETE',
      headline, 'Longest streak · ' + longest + ' seals', 'Retry relay');
  }

  window.JadeRelay = {mount,choose,begin,pace,pause,advance,finish,get selected(){return selected;}};
})();
