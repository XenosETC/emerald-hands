# Poker river decisions and complete-hand playtest

## Finding and change

The practice bot previously considered any two-pair-or-better river hand strong, even when all of that strength came from the shared board. With `3c 4d` on `7c 7d 9h 9s 2h`, it would call an arbitrary overbet because the category was Two pair. Enumerating the 990 unseen opposing holdings gives that hand only **2.27%** average showdown share, while a 1,000-chip call into a 1,040-chip pot needs **49.02%**. The new regression retains that precise former category classification and checks the corrected fold.

River decisions now compare exact showdown share against the call's pot odds, including the existing uncalled-chip correction. A free check is preserved. A guaranteed split royal board is called rather than folded. Strong private hands can still make the existing small value-raise. Earlier-street decisions and the human game rules retain their existing behavior.

The estimator only receives the bot's own two cards and the five community cards. It does not receive or inspect human hole cards, the remaining deck, or future information. It assumes every unseen opponent holding is equally likely; it does not infer an opponent betting range. The 65% threshold for a modest value-raise is an explicit conservative practice-bot heuristic, not a solver result or a claimed optimal policy.

No bitmap art is needed. Files: `pepe-poker/bot-river.mjs`, `pepe-poker/rooms.mjs`, the appended regression in `pepe-poker/rooms.test.mjs`, and `scripts/browser/poker-depth.spec.cjs`. The existing `npm test` Poker command already includes the new Node regression.

## Core checks

All **32 Poker Node tests passed** with a clean process exit. These include privacy, timed actions, live side pots, full eight-seat showdowns, joining midhand, cumulative short all-ins, reconnect identity, and the new river fixtures. Changed-file syntax and scoped whitespace checks passed.

An isolated 12-run river calculation benchmark averaged **39.1 ms**, ranging **27.7–65.4 ms**, including the cold first call. The bot retains its existing 900 ms think interval. This is local timing evidence, not a production load benchmark; the exhaustive calculation is bounded to one practice opponent and river decisions.

## Browser playtests

Both new installed-Chrome test bodies reported `ok`:

- At 390×844, a player completed two real practice hands through all five community cards, calling/checking through actual bot decisions and reconnecting by reload between hands. Total chips remained 4,000. The final screenshot was visually inspected; board, result and next-hand controls fit the phone viewport.
- At 844×390, four human seats completed a full hand with a real browser controlling the host and API-driven guest turns. A flop reload restored the host's seat; spectator cards stayed concealed; stale action revisions were rejected; all four played counters advanced and total chips remained 8,000.

The five existing lifecycle browser cases also reported `ok`: expired table recovery, temporary disconnection retry, forbidden private watching without token deletion, and eight-seat recovery at phone portrait/landscape sizes. Playwright stalled after printing the passing results during teardown and was interrupted; clean browser-suite exits are not claimed. A first draft of the complete-hand test read the room ID before asynchronous seat creation finished; waiting for the seated state corrected the test setup.

Evidence screenshots are under `output/poker-depth-pass-final/`. These are automated desktop Chrome play sequences with emulated phone viewports, not physical-phone or human playtesting. The next useful balance check is repeated human practice against the new river behavior, especially opponents with tight rather than random ranges.
