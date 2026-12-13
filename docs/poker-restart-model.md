# Pepe Poker restart model

This foundation supports a private play-chip table on one persistent host. It does not implement tournaments, player accounts, cash balances, or multiple writers sharing a room. The eventual tournament coordinator can build on durable rooms without changing how a current hand is recovered.

## Authoritative state

`pepe-poker/room-snapshot.mjs` validates the private room state produced by the existing Hold'em engine. Validation rejects invalid snapshots without repairing or modifying them. It checks plain JSON data, eight-seat bounds, credentials, card uniqueness and conservation, safe integer chip totals, current betting state, hand lifecycle, and bounded histories. All owned chips, including committed contributions, must equal all chips bought into the table. This is table-wide conservation: a player can legitimately win more than their own buy-ins.

Waiting rooms have no deck. Completed rooms retain the engine's deck, hole cards, history, payouts and recap. Historical copies of cards are not treated as additional live cards. Folded players, seated mid-hand players, all-in players, and sitting-out players retain their existing engine semantics.

Invalid saved data must fail closed and remain available for host investigation. Recovery must not silently create a replacement table, repair balances, reshuffle a deck, or award a pot. A failed load should produce a controlled unavailable response rather than claim that the original table never existed.

## Restart clock policy

`restoreRoom(room, { savedAt, now })` returns a validated clone. It preserves cards, deck order, chip stacks, contributions, stats, history, settings, seat credential hashes, and hand state. It increments the room revision once and records `restoredAt`. It neither plays an action nor settles a pot.

For an active turn, the saved remaining time is `deadline - savedAt`, clamped between zero and the saved turn duration. The new deadline is the restart time plus that remaining time. Host downtime pauses the clock. The saved turn duration includes any time bank already used; restoration does not grant another time bank. An already expired saved deadline remains expired and can be handled by the next ordinary clock advance. There is no extra recovery grace period.

An active bot's saved remaining readiness delay is restored with a maximum of 900 milliseconds. Waiting and completed tables do not receive a new turn deadline. `touched` remains the last recorded real activity, so the host's existing inactive-room expiry remains an independent policy.

The snapshot's `savedAt` must correspond to the successfully committed state. The host should publish a successful mutation only after durable storage succeeds. Restore must complete before normal timeout processing. Revision advancement helps clients reject actions prepared against the state before the restart.

## Private data and hosting boundary

Snapshots contain future deck order, unrevealed hole cards and seat credential hashes. They are private server data even though the game uses play chips. Keep the data directory out of Git, release archives, static hosting, and publicly browsable backups. The development server blocks its configured data directory, hidden paths and resolved symlinks outside the public root; a production reverse proxy must preserve equivalent restrictions. A static-only website cannot provide this persistent multiplayer host.

Human seats store a SHA-256 `tokenHash`; bots store `null`. Plaintext seat bearer tokens must never enter snapshots or public room state. New clients generate their key before create/join submission and retain the pending request privately; the host returns that key only with its authorized seat response. Private browser storage, authenticated request headers and explicitly saved private recovery codes also carry the credential. Shareable table links identify the room and must not grant a seat. The public-state serializer must continue explicitly selecting fields rather than spreading the authoritative player object. Hidden cards must still be redacted for each viewer.

Hashes do not encrypt the snapshot, and an accidental-corruption checksum is not protection against a malicious disk writer. Protect filesystem access and backups, use HTTPS for remote hosting, and avoid logging bearer headers. This design assumes one trusted server process owns the files; it does not provide database transactions across hosts, distributed locks, account recovery, or protection from a compromised host.

## Verification

Run `node --test pepe-poker/room-snapshot.test.mjs` for real engine fixtures covering waiting tables, eight seats, mid-hand joins, sitting out, short all-ins, side pots, uncalled returns, fold wins, rebuys, and restored clocks. The fixtures also reject malformed credentials, chip imbalance, duplicate/missing cards, invalid seats and non-JSON objects without changing the rejected input.

Storage and HTTP integration must additionally verify a real process restart, continued action with the same seat token, hidden-card isolation for other players and spectators, stale revision rejection, controlled corrupt-file failures, failed-write rollback, and denial of direct snapshot downloads. Unit fixtures alone do not prove those hosting boundaries or physical mobile-device behavior.
