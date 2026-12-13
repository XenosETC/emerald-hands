# Pepe Poker persistent host and reconnect

This pass establishes private play-chip table continuity before tournament work. It does not introduce tournament seating, balancing, rebuys, or money play.

## Browser behavior

- The table shows “Saved table” only when the host reports durable storage. Table management explains whether that host saves rooms or keeps them only in memory.
- A host restart announcement appears when an authenticated player receives a new restore timestamp. Seat keys remain in browser storage; the browser does not receive storage paths or saved server secrets.
- During an outage, decisions and the stale turn clock stop displaying as actionable. The host can still advance a hand while online; a durable host resumes its saved remaining turn time after restarting.
- A failed or malformed mutation response can follow an already committed action. The browser never repeats that action automatically. It hides decisions, keeps the seat key, and reads authoritative state before allowing another decision.
- Loading a remembered screen name preserves text already entered while the page module is still loading; creating another table therefore keeps its newly chosen host name.
- A missing or forbidden table retains the existing explicit unavailable-table flow. Watch links remain token-free and never delete another tab’s saved seat.

## Verification

Run Chrome browser checks from the repository root:

```powershell
$env:ARCADE_BROWSER_TEST_CHANNEL='chrome'
$env:ARCADE_BROWSER_TEST_PORT='44012'
npm run test:browser -- scripts/browser/poker-persistent-reconnect.spec.cjs scripts/browser/poker-lifecycle.spec.cjs --output=output/poker-persistent-reconnect
```

The dedicated spec commits a real action and then aborts its response, substitutes a server error, or truncates JSON. Each case checks one POST, authoritative revision recovery, and retained seat identity. The restart case launches and kills a separate CLI host on an available loopback port, uses an isolated temporary data directory, restarts it with the same directory, and checks private cards, unchanged players/turn, preserved used time bank, resumed deadline, revision bump, reload, spectator privacy, phone width, and the next playable action. It cleans up its own host and temporary directory.

The restore-notice test also uses injected public persistence metadata to isolate UI behavior. That fixture alone is not evidence of durable storage; the separate host-process test supplies that evidence. Browser checks use Chrome with phone viewport and touch/mobile emulation, not a physical phone.

## Limits and next step

Seat recovery requires either the original browser’s site data or a previously saved private recovery code, and the room must remain available. The restored clock uses the latest saved checkpoint. During regular seated-player polling, checkpoints are written roughly every 15 seconds; without those polls, a restart can resume older saved turn time. There is no background heartbeat timer. Durability describes the host’s local save capability; it does not establish managed uptime, disk replication, account authentication across devices, or a deployed service. New create/join requests now retain a private key before submission, permitting explicit recovery of an unconfirmed seat after refreshing the same tab. This does not retry betting actions. See [seat recovery](poker-seat-recovery.md) and [host operations](poker-host-operations.md) before adding multi-table tournament orchestration.
