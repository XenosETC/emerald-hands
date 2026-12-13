import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { acquireRoomHostLock } from './room-host-lock.mjs';

function directory(t) {
  const directory = mkdtempSync(join(tmpdir(), 'poker-host-lock-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('the local ownership mutex denies a second holder and releases idempotently', async t => {
  const path = directory(t);
  const holder = await acquireRoomHostLock({ directory: path });
  t.after(() => holder.release());
  await assert.rejects(acquireRoomHostLock({ directory: join(path, '.') }), { code: 'POKER_HOST_LOCKED' });
  assert.deepEqual(readdirSync(path), [], 'no persistent lockfiles or stale ownership metadata');
  await holder.release();
  await holder.release();
  const replacement = await acquireRoomHostLock({ directory: path });
  await replacement.release();
});

test('the ownership socket closes incoming connections without exposing an endpoint', async t => {
  const holder = await acquireRoomHostLock({ directory: directory(t) });
  t.after(() => holder.release());
  const socket = connect({ host: '127.0.0.1', port: holder.port });
  t.after(() => socket.destroy());
  let bytes = 0;
  socket.on('data', data => { bytes += data.length; });
  socket.on('error', () => {});
  const closed = new Promise(resolve => socket.once('close', resolve));
  await closed;
  assert.equal(bytes, 0);
});

test('concurrent contenders elect one holder and an unrelated occupied port fails closed', async t => {
  const path = directory(t);
  const attempts = await Promise.allSettled(Array.from({ length: 8 }, () => acquireRoomHostLock({ directory: path })));
  const winners = attempts.filter(attempt => attempt.status === 'fulfilled');
  t.after(async () => { await Promise.all(winners.map(attempt => attempt.value.release())); });
  assert.equal(winners.length, 1);
  for (const failure of attempts.filter(attempt => attempt.status === 'rejected')) assert.equal(failure.reason.code, 'POKER_HOST_LOCKED');
  const port = winners[0].value.port;
  await winners[0].value.release();
  const unrelated = createServer(socket => socket.destroy());
  unrelated.listen({ host: '127.0.0.1', port, exclusive: true });
  await once(unrelated, 'listening');
  t.after(() => new Promise(resolve => unrelated.close(resolve)));
  await assert.rejects(acquireRoomHostLock({ directory: path }), error => error.code === 'POKER_HOST_LOCKED' && error.port === port);
});

test('a live separate process blocks another host and a forced crash releases ownership', { timeout: 15000 }, async t => {
  const path = directory(t);
  const moduleUrl = new URL('./room-host-lock.mjs', import.meta.url).href;
  const source = `import { acquireRoomHostLock } from ${JSON.stringify(moduleUrl)}; await acquireRoomHostLock({directory:process.argv[1]}); process.stdout.write('READY\\n');`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', source, path], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let exited = false;
  child.once('exit', () => { exited = true; });
  t.after(async () => {
    if (!exited) { const stopped = once(child, 'exit'); child.kill('SIGKILL'); await stopped; }
  });
  await new Promise((resolve, reject) => {
    let output = '', errors = '';
    const timer = setTimeout(() => reject(new Error('Ownership child did not start: ' + errors)), 8000);
    child.stderr.on('data', data => { errors += data; });
    child.stdout.on('data', data => {
      output += data;
      if (output.includes('READY')) { clearTimeout(timer); resolve(); }
    });
    child.once('exit', code => { clearTimeout(timer); reject(new Error('Ownership child exited: ' + code + ' ' + errors)); });
    child.once('error', error => { clearTimeout(timer); reject(error); });
  });
  await assert.rejects(acquireRoomHostLock({ directory: path }), { code: 'POKER_HOST_LOCKED' });
  const stopped = once(child, 'exit');
  child.kill('SIGKILL');
  await stopped;
  const replacement = await acquireRoomHostLock({ directory: path });
  await replacement.release();
  assert.deepEqual(readdirSync(path), []);
});

test('ownership acquisition rejects missing or invalid storage paths', async () => {
  await assert.rejects(acquireRoomHostLock(), /private room storage directory/);
  await assert.rejects(acquireRoomHostLock({ directory: ' ' }), /private room storage directory/);
});
