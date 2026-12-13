import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createMemoryRoomStore } from './room-store.mjs';
import { createTournament, registerEntrant, prepareSeating, restoreTournament, validateTournament, projectTournament } from './tournament-model.mjs';

const base = '/api/pepe-poker-tournaments';
const hash = token => createHash('sha256').update(token).digest('hex');
const id = () => randomBytes(18).toString('base64url');
const same = (stored, token) => typeof stored === 'string' && /^[a-f0-9]{64}$/.test(stored) && timingSafeEqual(Buffer.from(stored, 'hex'), Buffer.from(hash(token), 'hex'));
function reject(message, status = 400) { throw Object.assign(new Error(message), { status }); }
function key(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value) || Buffer.from(value, 'base64url').toString('base64url') !== value) reject('Use a valid private tournament recovery key.');
  return value;
}
async function body(request) {
  const chunks = []; let bytes = 0;
  for await (const part of request) {
    const chunk = Buffer.isBuffer(part) ? part : Buffer.from(part);
    if ((bytes += chunk.length) > 2048) reject('Request is too large.');
    chunks.push(chunk);
  }
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  if (!value || typeof value !== 'object' || Array.isArray(value)) reject('Invalid request.');
  return value;
}
function reply(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value));
}

export function createTournamentHandler({ store = createMemoryRoomStore(), creationKey = null } = {}) {
  if (creationKey !== null && (typeof creationKey !== 'string' || !creationKey.trim())) throw new Error('A nonempty tournament creation key is required when configured.');
  const creationHash = creationKey === null ? null : hash(creationKey);
  const events = new Map(store.readAll().map(({ room }) => {
    const restored = restoreTournament(room);
    return [restored.id, restored];
  }));
  const state = (event, token) => {
    const entrant = token && event.entrants.find(entrant => same(entrant.tokenHash, token));
    return { ...projectTournament(event, { director: Boolean(token && same(event.directorHash, token)), entrantId: entrant?.id ?? null }), persistence: { durable: store.kind === 'durable' } };
  };
  const commit = (event, previous) => {
    try { validateTournament(event); store.save(event); events.set(event.id, event); }
    catch {
      if (previous) events.set(previous.id, previous);
      else events.delete(event.id);
      reject('The tournament could not be saved. Your last accepted state was kept; recover before trying again.', 503);
    }
  };
  return async function tournamentRequest(request, response, pathname) {
    try {
      if (pathname === base) {
        if (request.method !== 'POST') reject('Method not allowed.', 405);
        const input = await body(request), token = key(input.seatKey);
        const existing = [...events.values()].find(event => same(event.directorHash, token));
        if (existing) {
          if (typeof input.name !== 'string' || input.name.trim() !== existing.name) reject('This recovery key belongs to another tournament request.', 409);
          return reply(response, 200, { token, recovered: true, state: state(existing, token) });
        }
        const suppliedAccessKey = request.headers['x-pepe-director-key'];
        if (creationHash && (typeof suppliedAccessKey !== 'string' || !same(creationHash, suppliedAccessKey))) reject('A host director access key is required to create a new event.', 403);
        if (events.size >= 100) reject('This prototype host has reached its tournament limit.', 503);
        const event = createTournament({ id: id(), name: input.name, directorHash: hash(token), now: Date.now() });
        commit(event);
        return reply(response, 201, { token, state: state(event, token) });
      }
      const match = /^\/api\/pepe-poker-tournaments\/([A-Za-z0-9_-]{1,64})(?:\/(join|seat))?$/.exec(pathname);
      if (!match) reject('Tournament not found.', 404);
      const operation = match[2];
      if (request.method !== (operation ? 'POST' : 'GET')) reject('Method not allowed.', 405);
      // Never retain an authoritative object across an asynchronous body read.
      const input = operation ? await body(request) : null;
      const event = events.get(match[1]);
      if (!event) reject('Tournament not found. Check the invite or create a private event.', 404);
      const token = request.headers.authorization?.replace(/^Bearer /, '');
      if (operation === 'join') {
        const joinToken = key(input.seatKey);
        const candidate = structuredClone(event);
        const result = registerEntrant(candidate, { id: id(), name: input.name, tokenHash: hash(joinToken), now: Date.now() });
        if (!result.recovered) commit(candidate, event);
        return reply(response, 200, { token: joinToken, recovered: result.recovered, state: state(result.recovered ? event : candidate, joinToken) });
      }
      if (token && !same(event.directorHash, token) && !event.entrants.some(entrant => same(entrant.tokenHash, token))) reject('This private tournament seat could not be restored.', 403);
      if (operation === 'seat') {
        if (!token || !same(event.directorHash, token)) reject('Only the director can prepare seating.', 403);
        if (input.revision !== event.revision) reject('Registration changed. Check the current entrants before preparing seating.', 409);
        const candidate = structuredClone(event);
        prepareSeating(candidate, { now: Date.now() });
        if (candidate.revision !== event.revision) commit(candidate, event);
        return reply(response, 200, { state: state(candidate, token) });
      }
      return reply(response, 200, { state: state(event, token) });
    } catch (error) {
      return reply(response, error.status || 400, { error: error instanceof SyntaxError ? 'Invalid request.' : error.message });
    }
  };
}
