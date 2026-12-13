import { newSeatKey } from './seat-recovery.mjs?v=1';

const $ = id => document.getElementById(id);
const api = '/api/pepe-poker-tournaments';
const pendingKey = 'pepe-poker:tournament-pending';
const credentialKey = id => 'pepe-poker:tournament-seat:' + id;
let eventId = new URL(location.href).searchParams.get('event');
let token = readCredential(eventId);
let state;
let pending = readPending();
let pendingStored = true;
let busy = false, polling = false, recovering = false, terminal = false, generation = 0;

function readCredential(id) {
  if (!id) return null;
  for (const storage of ['sessionStorage', 'localStorage']) {
    try { const value = window[storage].getItem(credentialKey(id)); if (value) return value; } catch { /* The active tab can work in memory. */ }
  }
  return null;
}
function readPending() {
  try {
    const value = JSON.parse(sessionStorage.getItem(pendingKey));
    if (!value || !(value.path === '' || /^\/[A-Za-z0-9_-]{1,128}\/join$/.test(value.path)) ||
        typeof value.input?.name !== 'string' || value.input.name.length > 80 ||
        !/^[A-Za-z0-9_-]{43}$/.test(value.input.seatKey)) return null;
    return { path: value.path, input: { name: value.input.name, seatKey: value.input.seatKey } };
  } catch { return null; }
}
function savePending(value) {
  pending = value;
  try { if (value) sessionStorage.setItem(pendingKey, JSON.stringify(value)); else sessionStorage.removeItem(pendingKey); pendingStored = true; }
  catch { pendingStored = false; }
  render();
}
function rememberSeat() {
  for (const storage of ['sessionStorage', 'localStorage']) {
    try { window[storage].setItem(credentialKey(eventId), token); } catch { /* Keep the active tab open when storage is unavailable. */ }
  }
  const url = new URL(location.href); url.search = ''; url.searchParams.set('event', eventId);
  history.replaceState(null, '', url);
}
function validState(result, expected = eventId) {
  const update = result?.state;
  if (!update || typeof update.id !== 'string' || !Array.isArray(update.entrants) || !Array.isArray(update.plan) ||
      !Number.isSafeInteger(update.revision) || (expected && update.id !== expected)) throw Object.assign(new Error('The host sent an incomplete event response.'), { unconfirmed: true });
  return update;
}
async function request(path, input, credential = token) {
  let response;
  const directorKey = path === '' && input ? $('director-key').value : '';
  try {
    response = await fetch(api + path, { method: input ? 'POST' : 'GET', headers: { ...(input ? { 'content-type': 'application/json' } : {}), ...(credential ? { authorization: 'Bearer ' + credential } : {}), ...(directorKey ? { 'X-Pepe-Director-Key': directorKey } : {}) }, body: input && JSON.stringify(input), signal: AbortSignal.timeout(8000) });
  } catch { throw Object.assign(new Error('Could not reach the event host.'), { unconfirmed: true }); }
  let result;
  try { result = await response.json(); }
  catch { throw Object.assign(new Error('The event response was interrupted.'), { unconfirmed: true }); }
  if (!response.ok) throw Object.assign(new Error(typeof result?.error === 'string' ? result.error : 'The host could not complete that request.'), { status: response.status, unconfirmed: response.status >= 500 });
  return result;
}
function node(tag, text, className) {
  const item = document.createElement(tag); if (text !== undefined) item.textContent = text; if (className) item.className = className; return item;
}
function render() {
  const disabled = busy || recovering || terminal;
  $('pending-request').hidden = !pending;
  $('pending-message').textContent = pending ? `The request for “${pending.input.name}” may already be saved. Recover the same request before creating another.${pendingStored ? ' It survives a refresh in this tab.' : ' Browser storage is blocked; keep this tab open until recovered.'}` : '';
  $('recover-pending').disabled = busy; $('forget-pending').disabled = busy;
  $('create-panel').hidden = Boolean(eventId);
  $('create-event').disabled = disabled || Boolean(pending);
  $('event-panel').hidden = !state;
  $('connection-actions').hidden = !recovering && !terminal;
  $('retry-connection').disabled = busy || polling;
  $('forget-seat').hidden = !terminal || !token;
  if (!state) return;
  $('event-title').textContent = state.name;
  $('event-stage').textContent = state.status === 'seated' ? 'Registration closed · seating prepared' : 'Registration open';
  $('event-summary').textContent = `${state.entrantCount} of ${state.maxPlayers} players registered · ${state.tableSize} seats per table`;
  const own = state.entrants[state.index];
  const ownAssignment = own?.table ? ` · Table ${own.table}, seat ${own.seat}` : '';
  $('your-role').textContent = state.host ? own ? `You are the director and registered as ${own.name}${ownAssignment}.` : 'You are the director. You can register yourself below.' : own ? `Your registration: ${own.name}${ownAssignment}.` : 'You are viewing the public invite. Register below to save your player seat.';
  const invite = new URL(location.href); invite.search = ''; invite.searchParams.set('event', state.id); $('event-invite').value = invite.href;
  $('join-form').hidden = Boolean(own) || state.status !== 'registration' || state.entrantCount >= state.maxPlayers;
  $('join-event').disabled = disabled || Boolean(pending);
  $('director-controls').hidden = !state.host;
  $('prepare-seating').hidden = state.status !== 'registration';
  $('prepare-seating').disabled = disabled || Boolean(pending) || state.entrantCount < 2;
  $('director-help').textContent = state.status === 'seated' ? 'The seating preview is saved. Tournament hands have not started; these assignments are not playable table links.' : 'When everyone has registered, close registration and prepare the seating preview. At least two players are required. This does not start hands.';
  $('empty-entrants').hidden = state.entrants.length > 0;
  $('entrants').replaceChildren(...state.entrants.map((entrant, index) => {
    const row = node('li', undefined, index === state.index ? 'your-entry' : '');
    row.append(node('span', entrant.name), node('span', entrant.table ? `Table ${entrant.table} · seat ${entrant.seat}` : 'Registered', 'assignment')); return row;
  }));
  $('seating-panel').hidden = state.status !== 'seated';
  $('tables').replaceChildren(...state.plan.map(table => {
    const section = node('section', undefined, 'preview-table'); section.append(node('h4', `Table ${table.table} · ${table.entrants.length} players`));
    const list = node('ol'); for (const entrant of table.entrants) { const row = node('li'); row.append(node('span', entrant.name), node('span', `Seat ${entrant.seat}`, 'assignment')); list.append(row); } section.append(list); return section;
  }));
}
async function poll() {
  if (!eventId || polling || busy || terminal) return;
  polling = true; const checked = eventId, version = generation;
  try {
    const update = validState(await request('/' + checked), checked);
    if (checked === eventId && version === generation && !busy) {
      const wasRecovering = recovering; state = update; recovering = false;
      $('connection').textContent = wasRecovering ? 'Event connection restored.' : token ? 'Your event seat is restored in this browser.' : '';
      render();
    }
  } catch (error) {
    if (checked !== eventId || version !== generation || busy) return;
    terminal = error.status === 403 || error.status === 404;
    recovering = !terminal;
    $('connection').textContent = terminal ? error.message : 'Connection lost. Reading the latest event state before allowing changes. Retrying automatically.';
    render();
  } finally { polling = false; $('retry-connection').disabled = busy; }
}
async function mutate(path, input, receipt = false) {
  if (busy || (recovering && !receipt) || (terminal && !receipt)) return;
  busy = true; generation++; render();
  try {
    const result = await request(path, input, receipt ? null : token);
    const expected = receipt ? path ? path.split('/')[1] : null : eventId;
    const update = validState(result, expected);
    if (receipt && (result.token !== input.seatKey || (path ? !(update.index >= 0) : !update.host))) throw Object.assign(new Error('The host could not confirm the original event seat.'), { unconfirmed: true });
    state = update; eventId = update.id; recovering = terminal = false;
    if (result.token) { token = result.token; rememberSeat(); if (pending?.input.seatKey === token) savePending(null); if (path === '') $('director-key').value = ''; }
    $('notice').textContent = receipt ? result.recovered ? 'Original event seat recovered.' : 'Event request saved.' : 'Registration closed. The seating preview is saved; hands have not started.';
    $('connection').textContent = '';
  } catch (error) {
    if (receipt) {
      if (error.status >= 400 && error.status < 500) savePending(null);
      $('notice').textContent = 'The request could not be confirmed. Your current event seat is unchanged. ' + error.message;
    } else {
      recovering = Boolean(error.unconfirmed);
      $('notice').textContent = error.message + (error.unconfirmed ? ' This action is not repeated automatically; checking the saved event.' : '');
    }
  } finally { busy = false; render(); if (recovering) void poll(); }
}
function beginReceipt(path, name) {
  if (busy || pending || recovering || terminal) return;
  let key;
  try { key = path && state?.host ? token : newSeatKey(); }
  catch { $('notice').textContent = 'This browser could not create a private event key. Use HTTPS or localhost.'; return; }
  const value = { path, input: { name, seatKey: key } }; savePending(value); void mutate(path, value.input, true);
}
$('create-form').addEventListener('submit', event => { event.preventDefault(); beginReceipt('', $('event-name').value); });
$('join-form').addEventListener('submit', event => { event.preventDefault(); if (eventId) beginReceipt('/' + eventId + '/join', $('player-name').value); });
$('recover-pending').onclick = () => { if (pending && !busy) void mutate(pending.path, pending.input, true); };
$('forget-pending').onclick = () => { if (!busy) { savePending(null); $('notice').textContent = 'Local request forgotten. This does not remove an event or registration already saved by the host.'; } };
$('prepare-seating').onclick = () => { if (state?.host && state.status === 'registration') void mutate('/' + eventId + '/seat', { revision: state.revision }); };
$('retry-connection').onclick = () => { if (!busy && !polling) { terminal = false; void poll(); } };
$('forget-seat').onclick = () => {
  if (busy || !eventId) return;
  for (const storage of ['sessionStorage', 'localStorage']) { try { window[storage].removeItem(credentialKey(eventId)); } catch { /* Explicit local removal only. */ } }
  token = null; terminal = false; state = undefined; generation++; $('connection').textContent = 'Saved local credential forgotten. Reading the public invite.'; render(); void poll();
};
$('copy-invite').onclick = async () => {
  try { await navigator.clipboard.writeText($('event-invite').value); $('invite-status').textContent = 'Public invite copied.'; }
  catch { $('event-invite').focus(); $('event-invite').select(); $('invite-status').textContent = 'Copy the selected public invite.'; }
};
render(); if (eventId) { $('connection').textContent = 'Reading the saved event…'; void poll(); }
setInterval(() => { void poll(); }, 1500);
