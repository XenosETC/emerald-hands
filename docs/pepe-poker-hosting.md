# Pepe Poker: persistent private hosting

The current milestone is reliable private play-chip tables. Tournament registration, scheduled blind levels, table balancing and a shared tournament director are future work. Existing cash-table presets and rebuys remain unchanged.

## Run a persistent host

Run `npm run dev`. The Node host saves rooms to `.local/pepe-poker` by default. This directory is ignored by Git and denied by the host's static routes. To put it on a persistent volume, set `PEPE_POKER_DATA_DIR` to a private directory before starting the process. Keep the same directory across restarts and deployments. `PEPE_POKER_EPHEMERAL=1` explicitly disables persistence for the CLI; the browser test runner always uses isolated memory rooms.

Use exactly one Node process for a data directory. The file store does not coordinate multiple workers or hosts. For remote hosting, configure `HOST` and `PORT`, place the server behind HTTPS, restrict the volume's filesystem permissions, and ensure the reverse proxy never serves the private directory. This repository supplies the runnable host, not a deployed service or uptime guarantee. Static-only hosting cannot run the room API.

New accepted room changes are flushed to a private snapshot before the API reports success. Snapshots preserve seats, hashed credentials, stacks, contributions, deck, hidden cards, chat and hand history. A failed save returns 503 and restores the prior accepted room state. Credentials are returned once to the joining browser and retained in that browser's storage; invite links contain only the room ID.

On restart, the same room and saved seat credentials reconnect. The current turn resumes with its saved remaining time, and the revision advances so pre-restart actions cannot apply to an old version. There is no offline dealing, folding or payout during restoration. Existing 12-hour inactivity expiry still applies, including while the host is stopped. Rooms from an older process that never wrote snapshots cannot be recovered.

The client blocks actions during an uncertain connection, rereads authoritative state and never automatically repeats a possibly committed action. A lost create/join response before the browser receives its seat token is not yet recoverable through an account or receipt. Clearing browser storage can also lose access to a seat; there is no public token-reset endpoint.

## Operations and limits

Snapshots contain private cards and future deck order. Hashing seat credentials does not encrypt this gameplay data. Back up the private volume with restricted access; stop the process when copying or restoring a complete backup. A corrupt accepted snapshot prevents startup and preserves the original for recovery rather than silently replacing the table. Inspect the startup error and restore a known-good backup before restarting. Do not publish snapshots as release assets or diagnostics.

The store flushes file data and uses atomic replacement. This targets process restarts, not arbitrary disk damage or geographically redundant hosting. Successful mutations and clock actions save synchronously; seated-player polling saves an activity heartbeat at most once per 15 seconds, and unchanged spectator polls do not write. A restart can therefore resume a turn from the last saved heartbeat rather than the last displayed second. This is a small private-host foundation. A production tournament service needs a transactional database, migrations, coordinated writers, abuse controls and operational monitoring before scaling out.

## Verification

- `npm run test:poker`: engine, room API, storage, restart validation and durable HTTP integration.
- `npm run test:browser -- scripts/browser/poker-persistent-reconnect.spec.cjs`: ambiguous-response recovery and a real host-process restart in Chrome, including a narrow touch viewport. Set `ARCADE_BROWSER_TEST_CHANNEL=chrome` when using installed Chrome.
- `npm test`: arcade regression suite.

See [storage details](poker-room-storage.md), [restart model](poker-restart-model.md), and [client reconnect behavior](poker-persistent-reconnect.md).

## Next milestone

Keep the current room engine behind a hosting/session interface, then add account-independent reconnect receipts and transactional storage. After that, build a private tournament director with explicit registration, starting stacks, blind schedule and elimination rules. Move players only at hand boundaries, preserve stack conservation across tables, and prove recovery during moves before adding automatic table balancing or a final table. Tournament rules need a separate product decision; this change does not silently choose freezeout or rebuy rules.
