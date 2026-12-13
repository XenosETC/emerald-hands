import { createHash } from 'node:crypto';
import { mkdirSync, realpathSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';

// The kernel owns this mutex: a process crash releases it without a stale-lock
// deletion race. This deliberately protects one machine, not a shared volume
// mounted by several machines. Hash collisions conservatively deny startup.
export async function acquireRoomHostLock({ directory } = {}) {
  if (typeof directory !== 'string' || !directory.trim()) throw new Error('A private room storage directory is required.');
  const absolute = resolve(directory);
  mkdirSync(absolute, { recursive: true, mode: 0o700 });
  if (!statSync(absolute).isDirectory()) throw new Error('Room storage path is not a directory.');
  let canonical = realpathSync(absolute);
  if (process.platform === 'win32') canonical = canonical.toLowerCase();
  const hash = createHash('sha256').update(canonical).digest().readUInt32BE(0);
  const port = 20000 + hash % 45536;
  const server = createServer(socket => socket.destroy());
  await new Promise((resolve, reject) => {
    const failed = cause => {
      const error = new Error(cause.code === 'EADDRINUSE'
        ? `Poker hosting is already active for this directory, or its local ownership port ${port} is occupied. Stop the other host or resolve the port conflict before starting.`
        : 'Poker hosting could not acquire its local ownership port. The persistent host has not started.', { cause });
      error.code = cause.code === 'EADDRINUSE' ? 'POKER_HOST_LOCKED' : 'POKER_HOST_LOCK_FAILED';
      error.port = port;
      reject(error);
    };
    server.once('error', failed);
    server.listen({ host: '127.0.0.1', port, exclusive: true }, () => {
      server.off('error', failed);
      resolve();
    });
  });
  // Never serve requests or expose private data through the ownership socket.
  let releasePromise;
  return {
    port,
    release() {
      return releasePromise ??= new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
      });
    },
  };
}
