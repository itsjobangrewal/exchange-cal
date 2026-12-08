# Contributing to exchange-cal

Adding a new global exchange or updating annual holidays takes **~15 minutes** and is the best way to contribute.

## Add a New Exchange (5 Steps)

1. **Create the exchange file** at `src/exchanges/<mic-lowercase>.ts` using `defineExchange()`:
   - Use the official 4-character **ISO-10383 MIC** code (e.g., `XETR`, `XTKS`, `XASX`).
   - Use a valid **IANA timezone** (e.g., `Europe/Berlin`).
   - Include official holidays for the current and upcoming year.
2. **Register it** in `src/exchanges/index.ts` and export it from `src/index.ts`.
3. **Add tests** in `tests/calendar.test.ts` covering regular hours, a holiday, and any early close.
4. **Verify locally**:
   ```bash
   npm run typecheck
   npm run lint
   npm run test
   npm run build
   ```
5. **Open a Pull Request** linking the exchange's official trading hours / holiday page.
