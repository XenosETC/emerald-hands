const files = new Set([
  '/arcade-library.js', '/arcade-visit.js',
  ...['index.html', 'table.css', 'screen.css', 'table.js', 'screen.js',
    'avatar-catalog.mjs', 'table-settings.mjs', 'bet-sizing.mjs', 'hand-export.mjs',
    'hand-replay.mjs', 'reaction-catalog.mjs', 'seat-recovery.mjs',
    'tournaments.html', 'tournaments.js', 'tournaments.css'].map(name => '/pepe-poker/' + name)
]);

// Explicit browser resources only. In a standalone deployment, repository
// source, tests, manifests, tools and saved state must never become static URLs.
export function isPokerPublicPath(pathname) {
  return files.has(pathname) || /^\/pepe-poker\/(avatars|cards|reactions)\/[A-Za-z0-9_-]+\.webp$/.test(pathname);
}
