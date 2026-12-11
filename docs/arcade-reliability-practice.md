# Arcade reliability and Checkers practice

This pass uses three bounded agent workstreams for Emerald Run, Paradox and Poker, plus a separate Checkers practice feature. It preserves the existing art and shared economy. No commit or push is included.

| Game | Delivered | Detail |
| --- | --- | --- |
| Emerald Run | Failed background retries with bounded pause-aware backoff; truthful fallback-sky status; world count, named next destination and current-region preview context | [Runner findings](runner-discovery.md) |
| Paradox | Current-stage map selection preserves live/checkpoint items; camp purchase preserves keyboard focus; eight trail guides; continuous sentinel windup/lunge; surge warning, caption and damage use the same phase | [Campaign fixes](paradox-depth.md) |
| Poker | Direct reconnect/setup actions; stale decisions hidden during recovery; terminal room loss clears both current-room token stores; watch failures preserve the owner's identity | [Table recovery](poker-lifecycle.md) |
| Checkers | Five interactive tactical lessons with real legal moves, native hint dialog, bounded screens and separate progress | [Practice room](checkers-practice.md) |

The practice room teaches forced capture, completing a jump chain, the crowning turn boundary, backward king capture and avoiding an immediate recapture. It uses the existing engine and portraits and never writes the real match or series save. Its five pure tests are part of root `npm test`.

## Playtest

- Checkers: Match options → Practice five tactical lessons, or `/pepe-checkers/training.html`. Complete the lessons, retry the unsafe final landing, and return to the saved match.
- Runner: Game info → preview gallery shows the current world and distances; normal play names the next world. A failed asset leaves the previous sky while bounded retries run.
- Paradox: open the journey map during a trail and choose the current stage; collected items stay intact. Buy gear with keyboard activation and check that focus stays on the equipped item. Read amber sentinel windup and use Realm during the violet warning.
- Poker: reconnect to an existing room, then try an unavailable invite. Recovery offers a direct retry or setup action and does not erase identities belonging to other rooms or token-free watch tabs.

## Limits and next work

Poker rooms remain process-local and expire after twelve hours; durable authoritative room storage still needs a separate hosting pass. Paradox's later volcano/citadel chapters remain planned. The continuous sentinel lunge is a small behavior change that needs longer human difficulty feedback. Runner browser region fixtures demonstrate recovery and presentation, not survival through the whole tour. Practice lessons teach specific one-turn decisions rather than claiming expert-level strategy.

The shared screen strategy remains: live board/stage and primary actions on one bounded screen; optional long hints, records and management in bounded native dialogs. Phone and short-landscape browser checks accompany new interactions.

## Final validation

Root `npm test` passed all **580 tests** (31 Poker, 532 main suites and 17 One More Launch). The 21-game smoke check passed again after final source review. The combined **64 browser checks passed** in 4.5 minutes. A separate final canvas-caption regression reproduced the quiet-label mismatch before the one-line fix, then verified warning/active labels against the real surge, Echo protection and pause. Scoped whitespace checks passed.

Evidence: `test-results/arcade-next-pass-core.log`, `arcade-next-pass-browser.log`, and `paradox-canvas-{before,final}.log`. Phone and short-landscape practice screenshots were inspected; the smallest board remains at least 190px through the tested hint/result flow. Local playtesting uses `http://127.0.0.1:4195`. Changes remain uncommitted.
