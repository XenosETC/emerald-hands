# Private tournament registration and seating preview

Open `/pepe-poker/tournaments.html` through the arcade's Node host. A director can create a private play-chip event, share its public invite, register players, and close registration to prepare a stable seating preview. Up to 16 players fit across two 8-seat tables. The director may register as a player using the same private credential and keeps director authority.

A private pilot host may require a **Director access key** to create new events. Enter it only in the password field when that host requires it. The browser sends it in a creation-request header, never in invite URLs, pending receipts, session storage or local storage, and clears the field after successful creation. This host access key is separate from your private event seat credential. Existing accepted receipt recovery does not require the host creation key; joining an existing event also does not require it.

This is a registration and seating milestone. It does not create playable tournament rooms, deal tournament hands, run blinds, eliminate players, merge tables, award prizes or choose freezeout/rebuy rules. Every seating view says that tournament hands have not started; the table numbers are assignments, not playable links.

The browser stores private director/player credentials independently for each event in session and local storage. Public invite URLs carry only the event ID. A spectator cannot access director controls. The host still authorizes the seating operation; hiding its button is not the authorization boundary. Keep browser site data to retain event authority. This lobby has no account reset or credential-transfer flow.

Before creating or joining, the tab stores a new private request key and the exact payload. If a successful response is lost, **Recover pending request** retries that receipt explicitly and restores the original event or registration. Pending requests survive refresh in the same tab when session storage is available. If storage is blocked, the page warns to keep the tab open. Forgetting a request only forgets its local receipt and cannot delete a registration already accepted by the host. A failed pending recovery leaves any current event credential untouched.

The lobby polls authoritative state. A failed or interrupted director action is not repeated automatically; changes stay disabled while it reconnects and reads the saved event. Closing registration includes the current revision, preventing a stale director view from silently overriding newer registration state.

## Verification

Run Chrome with `ARCADE_BROWSER_TEST_CHANNEL=chrome` and `npm run test:browser -- scripts/browser/poker-tournaments.spec.cjs`. The browser tests use 320px touch/mobile emulation and real API requests: director self-registration, 16-player capacity, balanced two-table preview, guest authority rejection, player assignment after reload, lost create/join responses, and a committed seating action whose response is lost. No physical phone or live cloud deployment is implied by these local checks.
