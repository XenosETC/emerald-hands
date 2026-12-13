# Private tournament registration and seating preview

This milestone prepares registration and a stable seating plan for a private play-chip tournament. It does not start tournament hands, create playable room links, schedule blinds, move live stacks, eliminate entrants, rebuy, award prizes or declare a champion. The event status `seated` means that a preview plan has been prepared; it does not mean games are running.

The model accepts two to sixteen entrants for seating, with at most eight seats per table. Two through eight entrants use one table. Nine through sixteen use two tables. Registration order is assigned round-robin across the tables, producing populations that differ by at most one. Seat numbers start at one. Once prepared, the model preserves the same assignments; preparing again returns the same plan without advancing its revision or timestamps.

## Pure model contract

`createTournament({id,name,directorHash,now})` creates a version-one registration record. IDs contain one to sixty-four URL-safe letters, digits, underscores or hyphens. Event names contain one to eighty characters, entrant screen names one to twenty, with leading/trailing whitespace trimmed and control characters rejected. Credentials are SHA-256 hexadecimal hashes; raw bearer keys are not model fields.

`registerEntrant(event,{id,name,tokenHash,now})` mutates a valid authoritative event only after its inputs and registration rules pass, then returns a detached `{entrant,recovered}`. The token hash is the idempotent registration receipt: retrying with the same hash and original trimmed name recovers its original entrant, even if registration is closed or all sixteen positions are filled. The transient entrant ID supplied on a retry is ignored. A changed screen name conflicts with status 409 rather than silently registering again. New registrations require distinct IDs, names ignoring case, and credential hashes. The director may explicitly join using its existing credential, but creating an event does not automatically register its director.

`prepareSeating(event,{now})` mutates the event from `registration` to `seated` and returns the public plan. The HTTP layer must verify director authority before calling it. The pure model is not an authentication endpoint and does not accept a client-supplied `director:true` as proof of authority.

`validateTournament(event)` verifies version, known plain-object fields, bounded dense entrant arrays, timestamps, credentials, unique identities and exact stable seat assignments. It does not repair corrupt data. `restoreTournament(event)` returns a detached validated clone, preserving roster, status, revision, timestamps and prepared seats. It performs no registration, game action or automatic reseating. Storage checksums, expiry, atomic writes and failed-write rollback belong to the hosting/API layer.

`projectTournament(event,{director,entrantId})` explicitly selects public fields: event ID/name/status, limits, entrant count, public entrant names and assignments, authenticated viewer index, host authority, revision and table plan. It never returns credential hashes or invented room IDs. The API derives `director` and `entrantId` from verified bearer credentials, not request-body claims.

## Evidence and next step

Run `node --test pepe-poker/tournament-model.test.mjs`. Six tests exercise receipt recovery, changed-name conflict, every two-to-sixteen entrant plan, capacity and closed-registration recovery, director/player/spectator privacy, duplicate identities, malformed snapshots, input failures and exact state recovery after JSON serialization. These are model tests; they do not establish durable HTTP recovery or browser/mobile behavior.

Before turning a seating preview into tournament play, choose explicit tournament rules and implement a durable coordinator that can create tables and assign stacks atomically. Prove that a crash during table creation or a later seat move cannot duplicate entrants or chips. Keep moves at hand boundaries. Scheduled blinds, balancing and final-table/champion flow remain later work; this foundation does not silently choose freezeout or rebuy rules.
