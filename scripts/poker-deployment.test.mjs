import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');
// JSON is a YAML subset. Keeping this Blueprint JSON-shaped lets Node validate
// the complete document without adding a YAML dependency to the runtime host.
const blueprint = JSON.parse(readFileSync(join(root, 'deploy/pepe-poker/render.yaml'), 'utf8'));
const service = blueprint.services[0];
const environment = Object.fromEntries(service.envVars.map(({ key, value }) => [key, value]));

test('the deployment is an independent single-writer paid Node service with private persistent storage', () => {
  assert.equal(blueprint.services.length, 1);
  assert.equal(service.type, 'web');
  assert.equal(service.runtime, 'node');
  assert.notEqual(service.name, 'emerald-arcade');
  assert.notEqual(service.plan, 'free');
  assert.equal(service.numInstances, 1);
  assert.equal(service.scaling, undefined);
  assert.equal(service.healthCheckPath, '/healthz');
  assert.equal(service.autoDeployTrigger, 'off');
  assert.equal(blueprint.previews.generation, 'off');
  assert.equal(service.disk.mountPath, '/var/data');
  assert.ok(service.disk.sizeGB >= 1);
  assert.equal(environment.PEPE_POKER_DATA_DIR, '/var/data/pepe-poker');
  assert.equal(environment.PEPE_POKER_EPHEMERAL, '0');
  assert.equal(environment.PEPE_POKER_STANDALONE, '1');
  assert.equal(environment.PORT, undefined, 'Render must supply its assigned HTTP port');
  const creationKey = service.envVars.find(({ key }) => key === 'PEPE_POKER_TOURNAMENT_CREATION_KEY');
  assert.equal(creationKey.generateValue, true);
  assert.equal(Object.hasOwn(creationKey, 'value'), false, 'organizer access key must not be committed in plaintext');
  assert.equal(environment.HOST, '0.0.0.0');
  assert.equal(environment.NODE_ENV, 'production');
  assert.equal(environment.NODE_VERSION, '22');
  assert.equal(service.preDeployCommand, undefined, 'private disk is unavailable during Render pre-deploy');
  assert.equal(service.buildCommand, 'npm ci --omit=dev');
  assert.equal(service.startCommand, 'node scripts/dev-server.mjs');
  const existing = readFileSync(join(root, 'render.yaml'), 'utf8');
  assert.match(existing, /runtime: static/);
  assert.match(existing, /name: emerald-arcade/);
});

test('the deployment startup contract restores a real seat after a separate process restart', { timeout: 20000 }, async t => {
  const directory = mkdtempSync(join(tmpdir(), 'poker-deployment-'));
  const creationAccessKey = 'deployment-test-access-' + randomBytes(18).toString('base64url');
  let child;
  async function stop() {
    if (child && child.exitCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  }
  t.after(async () => { await stop(); rmSync(directory, { recursive: true, force: true }); });
  async function start() {
    child = spawn(process.execPath, ['scripts/dev-server.mjs'], {
      cwd: root, windowsHide: true,
      env: { ...process.env, ...environment, PEPE_POKER_DATA_DIR: directory, PEPE_POKER_TOURNAMENT_CREATION_KEY: creationAccessKey, HOST: '127.0.0.1', PORT: '0' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return await new Promise((resolve, reject) => {
      let output = '';
      const timeout = setTimeout(() => reject(new Error('Deployment host startup timed out')), 8000);
      child.stdout.on('data', data => {
        output += data;
        const match = /Emerald Arcade: (http:\/\/127\.0\.0\.1:\d+)/.exec(output);
        if (match) { clearTimeout(timeout); resolve(match[1]); }
      });
      child.stderr.on('data', () => {});
      child.once('exit', code => { clearTimeout(timeout); reject(new Error('Deployment host exited: ' + code)); });
    });
  }
  const first = await start();
  assert.deepEqual(await (await fetch(first + service.healthCheckPath)).json(), { status: 'ready', poker: { durable: true } });
  const lobby = await fetch(first + '/', { redirect: 'manual' });
  assert.equal(lobby.status, 302);
  assert.equal(lobby.headers.get('location'), '/pepe-poker/index.html');
  for (const publicPath of ['/pepe-poker/index.html', '/pepe-poker/seat-recovery.mjs', '/pepe-poker/cards/2c.webp']) {
    assert.equal((await fetch(first + publicPath)).status, 200, publicPath);
  }
  for (const privatePath of ['/package.json', '/render.yaml', '/scripts/dev-server.mjs', '/pepe-poker/rooms.mjs',
    '/pepe-poker/room-store.mjs', '/pepe-poker/room-snapshot.mjs', '/pepe-poker/rooms.test.mjs',
    '/deploy/pepe-poker/render.yaml', '/docs/poker-deployment.md']) {
    assert.equal((await fetch(first + privatePath)).status, 404, privatePath);
  }
  const response = await fetch(first + '/api/pepe-poker', { method: 'POST', body: JSON.stringify({ name: 'Deployment drill' }) });
  assert.equal(response.status, 201);
  const accepted = await response.json();
  const eventInput = { name: 'Deployment event', seatKey: randomBytes(32).toString('base64url') };
  const deniedEvent = await fetch(first + '/api/pepe-poker-tournaments', { method: 'POST', body: JSON.stringify(eventInput) });
  assert.equal(deniedEvent.status, 403);
  const createdEvent = await fetch(first + '/api/pepe-poker-tournaments', {
    method: 'POST', headers: { 'X-Pepe-Director-Key': creationAccessKey }, body: JSON.stringify(eventInput)
  });
  assert.equal(createdEvent.status, 201);
  const acceptedEvent = await createdEvent.json();
  await stop();
  const second = await start();
  const recovered = await fetch(second + '/api/pepe-poker/' + accepted.state.id, { headers: { authorization: 'Bearer ' + accepted.token } });
  assert.equal(recovered.status, 200);
  const { state } = await recovered.json();
  assert.equal(state.id, accepted.state.id);
  assert.equal(state.index, 0);
  assert.equal(state.players.length, 1);
  assert.equal(state.revision, accepted.state.revision + 1);
  assert.equal(state.persistence.durable, true);
  assert.ok(state.persistence.restoredAt);
  const recoveredEvent = await fetch(second + '/api/pepe-poker-tournaments', { method: 'POST', body: JSON.stringify(eventInput) });
  assert.equal(recoveredEvent.status, 200);
  const receipt = await recoveredEvent.json();
  assert.equal(receipt.recovered, true);
  assert.equal(receipt.state.id, acceptedEvent.state.id);
});
