import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createArcadeServer } from './dev-server.mjs';

const root = resolve(import.meta.dirname, '..');

// Own the HTTP server directly instead of relying on shell process-tree
// teardown, which can hang after Playwright finishes on Windows.
export async function runBrowserChecks({ args = [], port = Number(process.env.ARCADE_BROWSER_TEST_PORT || 4187), cli = resolve(root, 'node_modules/@playwright/test/cli.js'), stdio = 'inherit' } = {}) {
  if (!Number.isInteger(port) || (port !== 0 && port < 1024) || port > 65535) {
    throw new Error('ARCADE_BROWSER_TEST_PORT must be 0 or a port from 1024 to 65535.');
  }
  const server = createArcadeServer({ pokerDataDirectory: null });
  let child;
  let signalCode = 0;
  const interrupt = signal => {
    signalCode = signal === 'SIGINT' ? 130 : 143;
    child?.kill();
  };
  const onInterrupt = () => interrupt('SIGINT');
  const onTerminate = () => interrupt('SIGTERM');
  process.on('SIGINT', onInterrupt);
  process.on('SIGTERM', onTerminate);
  try {
    server.listen(port, '127.0.0.1');
    await once(server, 'listening');
    if (signalCode) return signalCode;
    child = spawn(process.execPath, [cli, 'test', ...args], {
      cwd: root,
      env: { ...process.env, ARCADE_BROWSER_TEST_PORT: String(server.address().port), ARCADE_BROWSER_TEST_EXTERNAL_SERVER: '1' },
      stdio,
      windowsHide: true,
    });
    const [code, signal] = await once(child, 'exit');
    return signalCode || (signal ? 1 : code ?? 1);
  } finally {
    process.off('SIGINT', onInterrupt);
    process.off('SIGTERM', onTerminate);
    server.closeAllConnections();
    if (server.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = await runBrowserChecks({ args: process.argv.slice(2) }); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
