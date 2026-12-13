import fs from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';

const VERSION = 1;
const MAX_BYTES = 1024 * 1024;
const validId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
const digest = payload => createHash('sha256').update(payload).digest('hex');

function checkJson(value, ancestors = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (typeof value !== 'object' || ancestors.has(value)) throw new Error('Room state must contain finite, acyclic JSON values.');
  if (!Array.isArray(value) && ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new Error('Room state must contain plain JSON objects.');
  }
  ancestors.add(value);
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      if (!(i in value)) throw new Error('Room arrays must not contain empty slots.');
      checkJson(value[i], ancestors);
    }
  } else {
    for (const item of Object.values(value)) checkJson(item, ancestors);
  }
  ancestors.delete(value);
}

function checkRoom(room) {
  if (!room || Array.isArray(room) || !validId(room.id)) throw new Error('Invalid room storage ID.');
  if (room.players !== undefined && (!Array.isArray(room.players) || room.players.length > 8)) {
    throw new Error('Room storage supports at most eight players.');
  }
  if (room.players?.some(player => player && player.token != null)) {
    throw new Error('Raw seat credentials must not be stored; persist tokenHash instead.');
  }
  checkJson(room);
}

function snapshot(room) {
  checkRoom(room);
  return { room: JSON.parse(JSON.stringify(room)), savedAt: Date.now() };
}

// Hex encoding is injective even on case-insensitive filesystems. A public
// room ID such as A_b and a_b must never address the same Windows file.
function filename(id) {
  if (!validId(id)) throw new Error('Invalid room storage ID.');
  return Buffer.from(id, 'utf8').toString('hex') + '.json';
}

function idFromFilename(name) {
  if (!/^(?:[0-9a-f]{2}){1,64}\.json$/.test(name)) throw new Error(`Unrecognized room snapshot filename: ${name}`);
  const id = Buffer.from(name.slice(0, -5), 'hex').toString('utf8');
  if (!validId(id) || filename(id) !== name) throw new Error(`Invalid room snapshot filename: ${name}`);
  return id;
}

function regularFile(path, optional = false) {
  try {
    const info = fs.lstatSync(path);
    if (!info.isFile() || info.isSymbolicLink()) throw new Error('Room snapshots must be regular files, not links or directories.');
    return info;
  } catch (error) {
    if (optional && error.code === 'ENOENT') return null;
    throw error;
  }
}

function syncDirectory(directory) {
  // File data is flushed before commit. Also flush the directory entry where
  // supported; Windows and some filesystems do not allow directory handles.
  let handle;
  try { handle = fs.openSync(directory, 'r'); fs.fsyncSync(handle); }
  catch { /* An accepted rename must not be reported as an uncommitted write. */ }
  finally { if (handle !== undefined) { try { fs.closeSync(handle); } catch { /* Commit already accepted. */ } } }
}

export function createRoomStore({ directory } = {}) {
  if (typeof directory !== 'string' || !directory.trim()) throw new Error('A private room storage directory is required.');
  const root = resolve(directory);
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  if (!fs.statSync(root).isDirectory()) throw new Error('Room storage path is not a directory.');
  return {
    kind: 'durable',
    readAll() {
      const records = [];
      for (const entry of fs.readdirSync(root, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        // Abandoned pre-commit temp files are not accepted room snapshots.
        if (!entry.name.toLowerCase().endsWith('.json')) continue;
        const id = idFromFilename(entry.name);
        const path = join(root, entry.name);
        const info = regularFile(path);
        if (info.size > MAX_BYTES) throw new Error(`Room snapshot is too large: ${id}`);
        const raw = fs.readFileSync(path, 'utf8');
        if (Buffer.byteLength(raw) > MAX_BYTES) throw new Error(`Room snapshot is too large: ${id}`);
        let record;
        try {
          const envelope = JSON.parse(raw);
          if (envelope.version !== VERSION || typeof envelope.payload !== 'string' || !/^[0-9a-f]{64}$/.test(envelope.checksum) || digest(envelope.payload) !== envelope.checksum) {
            throw new Error('Invalid envelope or checksum');
          }
          record = JSON.parse(envelope.payload);
          if (!Number.isSafeInteger(record.savedAt) || record.savedAt < 0) throw new Error('Invalid saved timestamp');
          checkRoom(record.room);
          if (record.room.id !== id) throw new Error('Room ID does not match its filename');
        } catch (error) {
          throw new Error(`Cannot restore room ${id}; original snapshot preserved.`, { cause: error });
        }
        records.push(record);
      }
      return records;
    },
    save(room) {
      const record = snapshot(room);
      const payload = JSON.stringify(record);
      const raw = JSON.stringify({ version: VERSION, checksum: digest(payload), payload });
      if (Buffer.byteLength(raw) > MAX_BYTES) throw new Error('Room snapshot exceeds the storage limit.');
      const target = join(root, filename(room.id));
      regularFile(target, true);
      const temporary = join(root, `.${filename(room.id)}.${randomBytes(8).toString('hex')}.tmp`);
      let handle;
      let committed = false;
      try {
        handle = fs.openSync(temporary, 'wx', 0o600);
        fs.writeFileSync(handle, raw, 'utf8');
        fs.fsyncSync(handle);
        fs.closeSync(handle);
        handle = undefined;
        fs.renameSync(temporary, target);
        committed = true;
      } finally {
        if (handle !== undefined) fs.closeSync(handle);
        if (!committed) {
          try { fs.unlinkSync(temporary); } catch (error) { if (error.code !== 'ENOENT') throw error; }
        }
      }
      syncDirectory(root);
    },
    remove(id) {
      const path = join(root, filename(id));
      if (!regularFile(path, true)) return;
      fs.unlinkSync(path);
      syncDirectory(root);
    },
  };
}

export function createMemoryRoomStore() {
  const records = new Map();
  return {
    kind: 'memory',
    readAll: () => structuredClone([...records.values()]),
    save(room) { const record = snapshot(room); records.set(filename(room.id), record); },
    remove(id) { records.delete(filename(id)); },
  };
}
