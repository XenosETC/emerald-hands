# Durable Pepe Poker room snapshots

`pepe-poker/room-store.mjs` supplies the file-storage layer for persistent single-host rooms. It does not choose a public data path, expose an HTTP endpoint, restore turn clocks, validate Hold'em rules, or authorize a seat; the hosting/room handler owns those decisions.

## Contract

`createRoomStore({ directory })` returns `kind: 'durable'`, `readAll()`, `save(room)` and `remove(id)`. `readAll()` returns detached `{ room, savedAt }` records. `createMemoryRoomStore()` provides the same contract with `kind: 'memory'` and no filesystem effects, for isolated tests or explicitly ephemeral hosting.

Snapshots preserve the entire plain JSON room: private cards, remaining shuffled deck, contributions, history, revision and hashed seat credentials. Legacy non-null `players[].token` values are rejected; the handler must persist `tokenHash` instead. Non-finite, undefined, sparse, cyclic and non-plain values are rejected instead of silently changing the accepted snapshot. At most eight player entries and a one-MiB serialized snapshot are accepted. Full room/engine validation belongs in the room handler or snapshot validator.

Each file is a version-one envelope containing a JSON payload (`{room,savedAt}`) and its SHA-256 checksum. The checksum detects accidental corruption, not malicious modification by someone who controls the host filesystem. File names hex-encode valid room IDs so case-distinct IDs cannot collide on Windows, and IDs cannot become paths or reserved device names.

## Commit and recovery behavior

A save validates and serializes before writing. It creates an exclusive same-directory temporary file, writes and flushes the data, closes it, then atomically renames it over the previous snapshot. Any failure before the rename leaves the previously accepted snapshot in place. Failed attempts clean up their temporary file when the filesystem permits. Once rename succeeds, optional directory-flush failures are not reported as an uncommitted save; returning a failure then could make the handler roll memory back even though disk already accepted the new state.

Reads enforce the file-size, envelope version, checksum, timestamp, ID and JSON contracts. Corrupt or unreadable snapshots throw clearly and remain untouched; the store does not silently reset or replace them. A `.tmp` left by a crash before commit is ignored and preserved, rather than treated as the authoritative room. Symbolic-link/directory snapshot entries are rejected. Removing a missing room is harmless; other deletion errors are surfaced.

New directories request mode `0700` and snapshot files request `0600`. The host must restrict its actual OS permissions/ACLs and prevent the storage directory from being served as static content. POSIX modes do not replace Windows ACL management. The default directory and public-route protection are deliberately outside this storage module.

This is a synchronous, single-writer file store. It does not coordinate multiple server processes, provide a database transaction across several rooms, encrypt the private deck, or guarantee recovery from arbitrary hardware/filesystem damage. File data is flushed before rename and directory metadata is flushed where supported. Process restart is the intended first durability target; hosting backups and production storage operations remain separate responsibilities.

## Verification

Run `node --test pepe-poker/room-store.test.mjs`. Eight tests pass with real temporary directories: exact private-state round trip through a fresh store instance, detached data, case-safe Windows filenames, accepted-state preservation on injected rename and data-flush failures, corrupt/oversized/version/ID rejection without deleting originals, unsafe IDs/raw tokens/lossy JSON rejection, ignored abandoned temp files, removal and the equivalent detached memory contract. These checks validate storage failure boundaries; HTTP rollback, restart/reconnect behavior and private-file route protection require integration checks in the hosting layer.
