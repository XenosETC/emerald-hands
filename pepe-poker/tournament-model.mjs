export const MAX_TOURNAMENT_PLAYERS = 16;
export const TOURNAMENT_TABLE_SIZE = 8;

const idPattern = /^[A-Za-z0-9_-]{1,64}$/;
const hashPattern = /^[a-f0-9]{64}$/;
const eventKeys = new Set(['version', 'id', 'name', 'directorHash', 'status', 'createdAt', 'touched', 'revision', 'entrants']);
const entrantKeys = new Set(['id', 'name', 'tokenHash', 'registeredAt', 'table', 'seat']);

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function object(value, keys, label) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value) &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value)), `Invalid tournament ${label}.`);
  requireValue(Reflect.ownKeys(value).every(key => typeof key === 'string' && keys.has(key)), `Unexpected tournament ${label} field.`);
}

function timestamp(value) {
  requireValue(Number.isSafeInteger(value) && value >= 0, 'Invalid tournament timestamp.');
  return value;
}

function cleanName(value, max, label) {
  requireValue(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max &&
    !/[\u0000-\u001f\u007f]/.test(value), `Enter a ${label} of 1–${max} characters.`);
  return value.trim();
}

function validId(value) {
  requireValue(typeof value === 'string' && idPattern.test(value), 'Invalid tournament or entrant ID.');
  return value;
}

function validHash(value) {
  requireValue(typeof value === 'string' && hashPattern.test(value), 'Invalid private tournament credential hash.');
  return value;
}

function tableCount(event) {
  return Math.ceil(event.entrants.length / TOURNAMENT_TABLE_SIZE);
}

// These functions operate on trusted authoritative objects, not HTTP requests.
// The API must authenticate the director before preparing a seating plan.
export function validateTournament(event) {
  object(event, eventKeys, 'record');
  requireValue(event.version === 1, 'Unsupported tournament snapshot version.');
  validId(event.id);
  requireValue(cleanName(event.name, 80, 'tournament name') === event.name, 'Invalid saved tournament name.');
  validHash(event.directorHash);
  requireValue(['registration', 'seated'].includes(event.status), 'Invalid tournament status.');
  timestamp(event.createdAt); timestamp(event.touched);
  requireValue(event.touched >= event.createdAt, 'Invalid tournament activity time.');
  requireValue(Number.isSafeInteger(event.revision) && event.revision >= 0 && event.revision < Number.MAX_SAFE_INTEGER, 'Invalid tournament revision.');
  requireValue(Array.isArray(event.entrants) && Object.getPrototypeOf(event.entrants) === Array.prototype &&
    event.entrants.length <= MAX_TOURNAMENT_PLAYERS &&
    Reflect.ownKeys(event.entrants).length === event.entrants.length + 1 &&
    Object.keys(event.entrants).length === event.entrants.length, 'Invalid tournament entrant list.');
  if (event.status === 'seated') requireValue(event.entrants.length >= 2, 'At least two entrants are needed for seating.');
  const ids = new Set(), names = new Set(), hashes = new Set();
  event.entrants.forEach((entrant, index) => {
    object(entrant, entrantKeys, 'entrant');
    validId(entrant.id); validHash(entrant.tokenHash);
    requireValue(cleanName(entrant.name, 20, 'screen name') === entrant.name, 'Invalid saved tournament screen name.');
    timestamp(entrant.registeredAt);
    requireValue(entrant.registeredAt >= event.createdAt && entrant.registeredAt <= event.touched, 'Invalid entrant registration time.');
    requireValue(!ids.has(entrant.id) && !names.has(entrant.name.toLowerCase()) && !hashes.has(entrant.tokenHash), 'Tournament entrants must have unique IDs, names and credentials.');
    ids.add(entrant.id); names.add(entrant.name.toLowerCase()); hashes.add(entrant.tokenHash);
    if (event.status === 'registration') requireValue(entrant.table === null && entrant.seat === null, 'Registration must not assign table seats.');
    else {
      const count = tableCount(event);
      requireValue(entrant.table === index % count + 1 && entrant.seat === Math.floor(index / count) + 1,
        'Saved tournament seating must match its stable balanced plan.');
    }
  });
  return event;
}

export function createTournament({ id, name, directorHash, now = Date.now() }) {
  return validateTournament({
    version: 1, id: validId(id), name: cleanName(name, 80, 'tournament name'), directorHash: validHash(directorHash),
    status: 'registration', createdAt: timestamp(now), touched: now, revision: 0, entrants: []
  });
}

// A receipt identifies a registration independently of the transient entrant ID
// the server generated for the current attempt. Return a detached entrant copy.
export function registerEntrant(event, { id, name, tokenHash, now = Date.now() }) {
  validateTournament(event);
  const normalized = cleanName(name, 20, 'screen name');
  validHash(tokenHash); timestamp(now);
  const accepted = event.entrants.find(entrant => entrant.tokenHash === tokenHash);
  if (accepted) {
    if (accepted.name !== normalized) {
      const error = new Error('This private registration key belongs to a different screen name. Recover the original registration.');
      error.status = 409;
      throw error;
    }
    return { entrant: structuredClone(accepted), recovered: true };
  }
  requireValue(event.status === 'registration', 'Registration is closed; this seating plan is already prepared.');
  requireValue(event.entrants.length < MAX_TOURNAMENT_PLAYERS, 'This tournament preview is full (16 entrants maximum).');
  validId(id);
  requireValue(!event.entrants.some(entrant => entrant.id === id), 'That tournament entrant ID is already registered.');
  requireValue(!event.entrants.some(entrant => entrant.name.toLowerCase() === normalized.toLowerCase()), 'That screen name is already registered.');
  requireValue(event.revision < Number.MAX_SAFE_INTEGER - 1, 'Tournament revision capacity reached.');
  const registeredAt = Math.max(now, event.touched);
  const entrant = { id, name: normalized, tokenHash, registeredAt, table: null, seat: null };
  event.entrants.push(entrant);
  event.touched = registeredAt;
  event.revision++;
  return { entrant: structuredClone(entrant), recovered: false };
}

function plan(event) {
  if (event.status !== 'seated') return [];
  return Array.from({ length: tableCount(event) }, (_, index) => ({
    table: index + 1,
    entrants: event.entrants.filter(entrant => entrant.table === index + 1).map(({ id, name, seat }) => ({ id, name, seat }))
  }));
}

export function prepareSeating(event, { now = Date.now() } = {}) {
  validateTournament(event); timestamp(now);
  if (event.status === 'seated') return plan(event);
  requireValue(event.entrants.length >= 2, 'Register at least two entrants before preparing seating.');
  requireValue(event.revision < Number.MAX_SAFE_INTEGER - 1, 'Tournament revision capacity reached.');
  const count = tableCount(event);
  event.entrants.forEach((entrant, index) => {
    entrant.table = index % count + 1;
    entrant.seat = Math.floor(index / count) + 1;
  });
  event.status = 'seated';
  event.touched = Math.max(now, event.touched);
  event.revision++;
  return plan(event);
}

export function restoreTournament(event) {
  validateTournament(event);
  return structuredClone(event);
}

export function projectTournament(event, { director = false, entrantId = null } = {}) {
  validateTournament(event);
  return {
    id: event.id, name: event.name, status: event.status,
    maxPlayers: MAX_TOURNAMENT_PLAYERS, tableSize: TOURNAMENT_TABLE_SIZE,
    entrantCount: event.entrants.length,
    entrants: event.entrants.map(({ id, name, table, seat }) => ({ id, name, table, seat })),
    index: event.entrants.findIndex(entrant => entrant.id === entrantId),
    host: director === true, revision: event.revision, plan: plan(event)
  };
}
