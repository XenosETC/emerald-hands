import { createReadStream, existsSync, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, isAbsolute, join, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createPokerHandler } from '../pepe-poker/rooms.mjs';
import { createRoomStore } from '../pepe-poker/room-store.mjs';
import { acquireRoomHostLock } from '../pepe-poker/room-host-lock.mjs';
import { createTournamentHandler } from '../pepe-poker/tournaments-api.mjs';
import { isPokerPublicPath } from '../pepe-poker/public-assets.mjs';

const root = normalize(join(import.meta.dirname, ".."));
const port = Number(process.env.PORT || 4173);
const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

function inside(directory, path) {
  const child = relative(directory, path);
  return child === '' || (!child.startsWith('..') && !isAbsolute(child));
}

function serveRequest(request, response, pokerRequest, tournamentRequest, privateDirectory, pokerOnly) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'same-origin');
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400).end('Invalid request path'); return; }
  if (pathname === '/healthz') {
    response.writeHead(request.method === 'GET' ? 200 : 405, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    response.end(JSON.stringify(request.method === 'GET' ? { status: 'ready', poker: { durable: Boolean(privateDirectory) } } : { error: 'Method not allowed.' }));
    return;
  }
  if (pathname === '/api/pepe-poker' || pathname.startsWith('/api/pepe-poker/')) {
    void pokerRequest(request, response, pathname);
    return;
  }
  if (pathname === '/api/pepe-poker-tournaments' || pathname.startsWith('/api/pepe-poker-tournaments/')) {
    void tournamentRequest(request, response, pathname);
    return;
  }
  if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed'); return; }
  if (pokerOnly && (pathname === '/' || pathname === '/index.html')) {
    response.writeHead(302, { Location: '/pepe-poker/index.html', 'cache-control': 'no-store' }).end(); return;
  }
  if (pokerOnly && !isPokerPublicPath(pathname)) { response.writeHead(404).end('Not found'); return; }
  const requested = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  try {
    const path = normalize(join(root, requested));
    const hidden = requested.split(/[\\/]/).some(part => part.startsWith('.') || part === 'node_modules');
    if (hidden || !inside(root, path) || (privateDirectory && inside(privateDirectory, path)) || !existsSync(path) || statSync(path).isDirectory()) {
      response.writeHead(404).end("Not found");
      return;
    }
    const realPath = realpathSync(path);
    const resolvedPublicPath = '/' + relative(realpathSync(root), realPath).replaceAll('\\', '/');
    if (!inside(realpathSync(root), realPath) || (privateDirectory && inside(realpathSync(privateDirectory), realPath)) || (pokerOnly && !isPokerPublicPath(resolvedPublicPath))) {
      response.writeHead(404).end('Not found'); return;
    }
    response.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" });
    const stream = createReadStream(path);
    stream.on('error', () => {
      if (response.headersSent) response.destroy();
      else response.writeHead(404).end('Not found');
    });
    response.on('close', () => stream.destroy());
    stream.pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
}

export function createArcadeServer({ pokerDataDirectory = process.env.PEPE_POKER_DATA_DIR || null, pokerOnly = process.env.PEPE_POKER_STANDALONE === '1' } = {}) {
  const privateDirectory = pokerDataDirectory ? resolve(pokerDataDirectory) : null;
  const pokerRequest = createPokerHandler(privateDirectory ? { store: createRoomStore({ directory: privateDirectory }) } : {});
  const tournamentRequest = createTournamentHandler({
    ...(privateDirectory ? { store: createRoomStore({ directory: join(privateDirectory, 'tournaments') }) } : {}),
    creationKey: process.env.PEPE_POKER_TOURNAMENT_CREATION_KEY || null
  });
  return createServer((request, response) => serveRequest(request, response, pokerRequest, tournamentRequest, privateDirectory, pokerOnly));
}

// Production entry point: claim the local writer lease before loading or
// restoring snapshots. createArcadeServer remains a low-level test factory.
export async function startArcadeHost({ pokerDataDirectory = process.env.PEPE_POKER_EPHEMERAL === '1' ? null : process.env.PEPE_POKER_DATA_DIR || resolve(root, '.local/pepe-poker'), host = process.env.HOST || '127.0.0.1', port: listenPort = port, pokerOnly = process.env.PEPE_POKER_STANDALONE === '1' } = {}) {
  const lease = pokerDataDirectory ? await acquireRoomHostLock({ directory: pokerDataDirectory }) : null;
  let server;
  let whenClosed;
  let releasePromise;
  const release = () => releasePromise ??= Promise.resolve().then(() => lease?.release());
  try {
    server = createArcadeServer({ pokerDataDirectory, pokerOnly });
    whenClosed = new Promise(resolve => server.once('close', () => {
      resolve();
      void release().catch(error => console.error(error.message));
    }));
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(listenPort, host, () => { server.off('error', reject); resolve(); });
    });
  } catch (error) {
    await release();
    throw error;
  }
  let closePromise;
  return {
    server,
    close() {
      return closePromise ??= (async () => {
        const timeout = setTimeout(() => server.closeAllConnections(), 10_000);
        timeout.unref();
        try {
          if (server.listening) server.close();
          // listening becomes false as soon as close() starts, before pending
          // requests finish. Ownership must last through the actual close event.
          await whenClosed;
        } finally { clearTimeout(timeout); }
        await release();
      })();
    }
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const hosted = await startArcadeHost();
    console.log(`Emerald Arcade: http://127.0.0.1:${hosted.server.address().port}`);
    const shutdown = () => { void hosted.close().catch(error => { console.error(error.message); process.exitCode = 1; }); };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
