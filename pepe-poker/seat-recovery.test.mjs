import assert from 'node:assert/strict';
import test from 'node:test';
import { newSeatKey, encodeSeatRecovery, decodeSeatRecovery, readPendingSeat } from './seat-recovery.mjs';

test('seat keys use 32 random bytes and portable codes preserve new and legacy credentials', () => {
  const token = newSeatKey();
  assert.equal(Buffer.from(token, 'base64url').length, 32);
  for (const key of [token, 'a'.repeat(24)]) {
    const seat = { room: 'Room_123', token: key };
    assert.deepEqual(decodeSeatRecovery(encodeSeatRecovery(seat)), seat);
  }
});

test('recovery rejects malformed, extra-field and non-canonical codes without echoing secrets', () => {
  for (const code of ['', 'https://example.com/?token=secret', 'PP1.###', 'PP1.' + Buffer.from('{"room":"../secret","token":"' + 'a'.repeat(24) + '"}').toString('base64url')]) {
    assert.throws(() => decodeSeatRecovery(code), /complete Pepe Poker recovery code/);
  }
});

test('pending attempts retain the exact create or join payload and reject unsafe paths or weak keys', () => {
  const input = { name: 'Pepe', avatarId: 'classic', seatKey: newSeatKey(), preset: 'classic', practice: false };
  assert.deepEqual(readPendingSeat(JSON.stringify({ path: '', input })), { path: '', input });
  assert.deepEqual(readPendingSeat(JSON.stringify({ path: '/abc/join', input })), { path: '/abc/join', input: { name: input.name, avatarId: input.avatarId, seatKey: input.seatKey } });
  assert.equal(readPendingSeat(JSON.stringify({ path: '/abc/act', input })), null);
  assert.equal(readPendingSeat(JSON.stringify({ path: '', input: { ...input, seatKey: 'weak' } })), null);
});
