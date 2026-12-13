import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { runBrowserChecks } from './browser-check.mjs';

const cli = fileURLToPath(new URL('./fixtures/browser-check-cli.cjs', import.meta.url));

test('browser runner serves a real child and propagates success/failure while releasing its port', async () => {
  const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  for (const code of [0, 7]) {
    assert.equal(await runBrowserChecks({ port, cli, args: code ? ['--fail-fixture'] : [], stdio: 'ignore' }), code);
    probe.listen(port, '127.0.0.1'); await once(probe, 'listening');
    await new Promise(resolve => probe.close(resolve));
  }
});

test('browser runner rejects an occupied port without disturbing its owner', async () => {
  const owner = createServer(); owner.listen(0, '127.0.0.1'); await once(owner, 'listening');
  try {
    await assert.rejects(runBrowserChecks({ port: owner.address().port, cli, stdio: 'ignore' }), { code: 'EADDRINUSE' });
    assert.equal(owner.listening, true);
  } finally { await new Promise(resolve => owner.close(resolve)); }
});

test('browser runner validates ports before opening a server', async () => {
  for (const port of [-1, 80, 65536, NaN]) await assert.rejects(runBrowserChecks({ port, cli }), /must be/);
});

test('the original dev-server CLI still starts and serves the arcade', { timeout: 10000 }, async () => {
  const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const child = spawn(process.execPath, [fileURLToPath(new URL('./dev-server.mjs', import.meta.url))], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), PEPE_POKER_EPHEMERAL: '1' }, stdio: 'ignore', windowsHide: true,
  });
  const exited = once(child, 'exit');
  try {
    let html;
    for (let i = 0; i < 50; i++) {
      try { html = await (await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(200) })).text(); break; }
      catch { await delay(50); }
    }
    assert.match(html || '', /Emerald Arcade/);
  } finally { child.kill(); await exited; }
});
