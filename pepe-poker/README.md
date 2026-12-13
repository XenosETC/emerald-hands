# Pepe Poker

Private, play-chip no-limit Hold'em for up to eight seats, with solo bot practice and independent seats across browser tabs.

Run `npm run dev` from the repository root, then open `/pepe-poker/index.html` at the printed server address. The CLI now saves new tables in `.local/pepe-poker`; keep that private directory across restarts. Set `PEPE_POKER_DATA_DIR` to use a persistent volume. Keep the original browser's site data to reconnect to its seat.

See the [persistent-hosting guide](../docs/pepe-poker-hosting.md) for deployment boundaries, backup/privacy requirements, test commands and the path toward multi-table tournaments. This milestone implements single-host recovery; it does not implement tournaments or deploy an online service.

Run `npm run test:poker` for engine, room API, storage and restart integration checks. Browser regressions live in `scripts/browser/poker-*.spec.cjs`.
