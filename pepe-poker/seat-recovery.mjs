const roomPattern = /^[A-Za-z0-9_-]{1,128}$/;
const tokenPattern = /^(?:[A-Za-z0-9_-]{24}|[A-Za-z0-9_-]{43})$/;
const encode = text => btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const decode = text => atob(text.replaceAll('-', '+').replaceAll('_', '/'));

export function newSeatKey(crypto = globalThis.crypto) {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return encode(String.fromCharCode(...bytes));
}

export function encodeSeatRecovery({ room, token }) {
  if (typeof room !== 'string' || typeof token !== 'string' || !roomPattern.test(room) || !tokenPattern.test(token)) throw new Error('This seat cannot be backed up.');
  return 'PP1.' + encode(JSON.stringify({ room, token }));
}

export function decodeSeatRecovery(value) {
  try {
    const code = value.trim();
    if (code.length > 512 || !/^PP1\.[A-Za-z0-9_-]+$/.test(code)) throw new Error();
    const seat = JSON.parse(decode(code.slice(4)));
    if (!seat || !roomPattern.test(seat.room) || !tokenPattern.test(seat.token) || encodeSeatRecovery(seat) !== code) throw new Error();
    return { room: seat.room, token: seat.token };
  } catch { throw new Error('Enter a complete Pepe Poker recovery code.'); }
}

export function readPendingSeat(value) {
  try {
    const pending = JSON.parse(value);
    if (!pending || !(pending.path === '' || /^\/[A-Za-z0-9_-]{1,128}\/join$/.test(pending.path))) return null;
    const input = pending.input;
    if (!input || typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 20 ||
        typeof input.avatarId !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(input.seatKey) ||
        encode(decode(input.seatKey)) !== input.seatKey) return null;
    const result = { name: input.name, avatarId: input.avatarId, seatKey: input.seatKey };
    if (pending.path === '') {
      if (typeof input.preset !== 'string' || typeof input.practice !== 'boolean') return null;
      result.preset = input.preset; result.practice = input.practice;
    }
    return { path: pending.path, input: result };
  } catch { return null; }
}
