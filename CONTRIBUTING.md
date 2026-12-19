# Contributing to exchange-cal

Adding a new global exchange or updating annual holidays takes **~15 minutes** and is the best way to contribute.

## Add a New Exchange (5 Steps)

1. **Create the exchange file** at `src/exchanges/<mic-lowercase>.ts` using `defineExchange()`:
   - Use the official 4-character **ISO-10383 MIC** code (e.g., `XETR`, `XTKS`, `XASX`).
   - Use a valid **IANA timezone** (e.g., `Europe/Berlin`).
   - Set `sourceUrl` to the exchange's official trading hours / holiday calendar page.
   - Set `calendarThrough` (`YYYY-MM-DD`) to the last local date covered by your holiday/early-close data.
   - Include intraday `breaks` if the exchange has a lunch or midday trading halt.
   - Include official holidays and any early closes (with optional `afterHours` window if shortened) for the covered period.
2. **Register it** in `src/exchanges/index.ts` and export it from `src/index.ts`.
3. **Add tests**:
   - Update `tests/exchanges.test.ts` (and `tests/package.test.ts` for the root export list) to verify schema validation, regular hours, holidays, and any early close or intraday break.
   - Add core/calendar edge-case tests in `tests/calendar.test.ts`.
   - If you change CLI or packaging behavior, update `tests/cli.test.ts` or `tests/package.test.ts`.
4. **Verify locally**:
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   npm run smoke
   ```
5. **Open a Pull Request** linking the exchange's official trading hours / holiday page.
