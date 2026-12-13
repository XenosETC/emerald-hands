# Pepe Poker seat recovery

New create and join requests generate a private 32-byte seat key in the browser. Before sending, the tab saves the exact request and key in session storage. If the host accepts the request but its response is lost, **Recover pending seat** submits the same receipt and returns the original table/seat. It does not create a second seat, repeat a bet, or automatically retry an uncertain gameplay decision.

Pending recovery survives reloading the same tab while its session storage remains available. It is not an account or a cross-device recovery service. If browser storage is blocked, the request remains only in memory and the page explains that the tab must stay open. Forgetting a pending request removes the local receipt; it does not remove a seat already accepted by the host. The host stores hashes, not plaintext receipt keys. Requests without a key remain compatible with the older API.

## Back up an established seat

Open **Recover seat**, then **Show my recovery code**. Save the code privately or use **Copy private code**. It grants control of the seat and access to its private cards. Share the normal invite link with players; never share this code as an invite. The code is hidden until explicitly revealed and cleared from the dialog when it closes.

To restore in a fresh browser, open **Recover seat**, paste the saved code, and choose **Restore seat**. The browser checks it with the host before replacing its current seat credential. Invalid codes, missing tables and failed connections preserve the current seat. Dismissing the dialog or returning to setup cancels adoption of a delayed response. A pending receipt for another table also preserves the current seat until its recovery succeeds. Successful recovery stores the credential in the new browser and opens a room-only URL. Codes never enter invite URLs or query parameters.

The recovery code is a portable bearer credential, not encryption or identity verification. Existing holders remain able to act: importing a code does not revoke another browser or perform an exclusive transfer. There is no public credential-reset or host takeover endpoint. Keep the code private and protect the browser/device where it is stored. Recovery requires the same host, available durable snapshots and an unexpired room; the existing 12-hour inactive-room policy still applies.

## Verification

Run `node --test pepe-poker/seat-recovery.test.mjs` for key generation, portable new/legacy code parsing and bounded pending-request validation. Ten browser checks in `scripts/browser/poker-seat-recovery.spec.cjs` exercise actual committed create/join responses that are lost, reload and receipt recovery, import in a fresh touch/mobile Chrome context followed by a complete hand, invalid-code isolation, token-free links, failed cross-table receipt retries, blocked session storage and canceled delayed responses. Mobile emulation is not a physical-device test.
