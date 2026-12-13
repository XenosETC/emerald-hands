# Pepe Poker: persistent private hosting

The host supports private play-chip tables plus a durable tournament registration and seating preview. Tournament hands, scheduled blind levels, live table balancing and elimination are future work. Existing cash-table presets and rebuys remain unchanged.

## Run a persistent host

Run `npm run dev`. The Node host saves rooms to `.local/pepe-poker` by default. This directory is ignored by Git and denied by the host's static routes. To put it on a persistent volume, set `PEPE_POKER_DATA_DIR` to a private directory before starting the process. Keep the same directory across restarts and deployments. `PEPE_POKER_EPHEMERAL=1` explicitly disables persistence for the CLI; the browser test runner always uses isolated memory rooms.

Use exactly one Node process for a data directory. The CLI acquires local writer ownership before restoring snapshots, rejects a second host for that directory, and releases ownership on exit or crash. This guard works within one machine/network namespace; it does not coordinate multiple hosts sharing a volume. Custom runners should use `startArcadeHost()` rather than the low-level `createArcadeServer()` factory. See [host operations](poker-host-operations.md).

For remote hosting, configure `HOST` and `PORT`, place the server behind HTTPS, restrict the volume's filesystem permissions, and ensure the reverse proxy never serves the private directory. Keep one replica with the private volume mounted at a stable path. `GET /healthz` returns `{status:'ready',poker:{durable:true}}` after snapshot restoration and HTTP startup; it exposes no paths, rooms or credentials. It is a readiness signal, not an ongoing disk-write test. SIGINT/SIGTERM stops accepting requests, drains connections for up to ten seconds, then releases writer ownership. This repository supplies the runnable host, not a deployed service or uptime guarantee. Static-only hosting cannot run the room API.

New accepted room changes are flushed to a private snapshot before the API reports success. Snapshots preserve seats, hashed credentials, stacks, contributions, deck, hidden cards, chat and hand history. A failed save returns 503 and restores the prior accepted room state. Credentials are returned once to the joining browser and retained in that browser's storage; invite links contain only the room ID.

On restart, the same room and saved seat credentials reconnect. The current turn resumes with its saved remaining time, and the revision advances so pre-restart actions cannot apply to an old version. There is no offline dealing, folding or payout during restoration. Existing 12-hour inactivity expiry still applies, including while the host is stopped. Rooms from an older process that never wrote snapshots cannot be recovered.

The client blocks actions during an uncertain connection, rereads authoritative state and never automatically repeats a possibly committed betting action. New create/join requests generate a private 32-byte seat key before submission. The host stores only its hash and uses it as a durable receipt: retrying the original request recovers the original room/seat, even after a restart or when the room is now full. A changed request conflicts instead of creating a second seat. Pending requests stay in the browser so an explicit recovery action can resume them after refresh. The browser never automatically retries bets.

An established seat can also be backed up as a private recovery code and imported in another browser. The code grants access to that seat, including its private cards and actions; keep it private and separate from public invite links. Recovery verifies the credential with the host before changing the current browser's saved seat. It does not revoke the original browser or transfer exclusive control. Losing both browser data and the saved code still loses seat access. There is no account-based reset or host override.

## Operations and limits

Snapshots contain private cards and future deck order. Hashing seat credentials does not encrypt this gameplay data. Back up the private volume with restricted access; stop the process when copying or restoring a complete backup. A corrupt accepted snapshot prevents startup and preserves the original for recovery rather than silently replacing the table. Inspect the startup error and restore a known-good backup before restarting. Do not publish snapshots as release assets or diagnostics.

The store flushes file data and uses atomic replacement. This targets process restarts, not arbitrary disk damage or geographically redundant hosting. Successful mutations and clock actions save synchronously; seated-player polling saves an activity heartbeat at most once per 15 seconds, and unchanged spectator polls do not write. A restart can therefore resume a turn from the last saved heartbeat rather than the last displayed second. This is a small private-host foundation. A production tournament service needs a transactional database, migrations, coordinated writers, abuse controls and operational monitoring before scaling out.

## Verification

- `npm run test:poker`: engine, room API, storage, restart validation and durable HTTP integration.
- `npm run test:browser -- scripts/browser/poker-persistent-reconnect.spec.cjs scripts/browser/poker-seat-recovery.spec.cjs scripts/browser/poker-durable-seats.spec.cjs`: ambiguous-response recovery, portable seat codes and real host-process restarts in Chrome, including narrow touch viewports. The durable-seats test loses accepted create and join responses across separate process restarts, restores the original private seats and completes the hand with conserved chips. Set `ARCADE_BROWSER_TEST_CHANNEL=chrome` when using installed Chrome.
- `npm test`: arcade regression suite.

See [storage details](poker-room-storage.md), [restart model](poker-restart-model.md), and [client reconnect behavior](poker-persistent-reconnect.md).

## Next milestone

The separate [Render deployment](poker-deployment.md) uses one paid Node service with a private volume, HTTPS, a health check and explicit public browser assets. It preserves the existing static arcade service. Connect the target Render account before provisioning, then run the documented hosted restart drill; local process tests are not proof of an actual Render deployment.

The [tournament preview](poker-tournament-foundation.md) now registers up to 16 entrants and prepares stable balanced seating. Events are stored privately beneath the host's data directory in `tournaments/`, covered by the same writer lease. This prototype keeps at most 100 events per host and does not expire or delete events automatically; it has no public event listing or administrative deletion endpoint. Back up this subdirectory along with private rooms.

Before tournament hands, agree on starting stacks, blind schedule and elimination/rebuy rules. Add transactional coordination before transferring chips or players across multiple live rooms. Move players only at hand boundaries, preserve stack conservation across tables, and prove crash recovery during moves before adding automatic balancing or a final table. No freezeout or rebuy tournament policy is silently selected here.
