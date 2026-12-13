# Pepe Poker

Private, play-chip no-limit Hold'em for up to eight seats, with solo bot practice and independent seats across browser tabs.

Run `npm run dev` from the repository root, then open `/pepe-poker/index.html` at the printed server address. The CLI now saves new tables in `.local/pepe-poker`; keep that private directory across restarts. Set `PEPE_POKER_DATA_DIR` to use a persistent volume. Keep the original browser's site data to reconnect to its seat.

Use **Seat recovery** to back up a private code or restore it in another browser. Keep that code private: it grants control of your seat. An unconfirmed create/join request can be recovered explicitly after refreshing the same tab, without creating a duplicate seat. Normal bets are never replayed automatically.

**Tournaments** opens private registration for up to 16 entrants and a director-controlled seating preview across up to two eight-seat tables. The preview survives host restarts; it does not start tournament hands or set blind, rebuy or payout rules. See the [tournament foundation](../docs/poker-tournament-foundation.md).

The [deployment guide](../docs/poker-deployment.md) supplies a separate Render service with a private persistent disk and a restricted public asset surface. The original static arcade deployment is unchanged. Provisioning and a live hosted restart drill still require access to the target hosting account.

See the [persistent-hosting guide](../docs/pepe-poker-hosting.md) for deployment boundaries, backup/privacy requirements, test commands and the path toward multi-table tournaments. This milestone implements single-host recovery; it does not implement tournaments or deploy an online service.

Run `npm run test:poker` for engine, room API, storage and restart integration checks. Browser regressions live in `scripts/browser/poker-*.spec.cjs`.
