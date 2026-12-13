import { createReadStream, existsSync, realpathSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, isAbsolute, join, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createPokerHandler } from '../pepe-poker/rooms.mjs';
import { createRoomStore } from '../pepe-poker/room-store.mjs';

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

function serveRequest(request, response, pokerRequest, privateDirectory) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400).end('Invalid request path'); return; }
  if (pathname === '/api/pepe-poker' || pathname.startsWith('/api/pepe-poker/')) {
    void pokerRequest(request, response, pathname);
    return;
  }
  const requested = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  try {
    const path = normalize(join(root, requested));
    const hidden = requested.split(/[\\/]/).some(part => part.startsWith('.') || part === 'node_modules');
    if (hidden || !inside(root, path) || (privateDirectory && inside(privateDirectory, path)) || !existsSync(path) || statSync(path).isDirectory()) {
      response.writeHead(404).end("Not found");
      return;
    }
    const realPath = realpathSync(path);
    if (!inside(realpathSync(root), realPath) || (privateDirectory && inside(realpathSync(privateDirectory), realPath))) {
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

export function createArcadeServer({ pokerDataDirectory = process.env.PEPE_POKER_DATA_DIR || null } = {}) {
  const privateDirectory = pokerDataDirectory ? resolve(pokerDataDirectory) : null;
  const pokerRequest = createPokerHandler(privateDirectory ? { store: createRoomStore({ directory: privateDirectory }) } : {});
  return createServer((request, response) => serveRequest(request, response, pokerRequest, privateDirectory));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pokerDataDirectory = process.env.PEPE_POKER_EPHEMERAL === '1' ? null : process.env.PEPE_POKER_DATA_DIR || resolve(root, '.local/pepe-poker');
  createArcadeServer({ pokerDataDirectory }).listen(port, process.env.HOST || "127.0.0.1", () => {
    console.log(`Emerald Arcade: http://127.0.0.1:${port}`);
  });
}
