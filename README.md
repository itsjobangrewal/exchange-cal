# exchange-cal

[![CI](https://github.com/itsjobangrewal/exchange-cal/actions/workflows/ci.yml/badge.svg)](https://github.com/itsjobangrewal/exchange-cal/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Zero-dependency TypeScript exchange and futures trading calendar keyed by **ISO-10383 MIC** codes. Built on native `Intl.DateTimeFormat` for **Node.js 18+**, **Bun**, **Deno**, **Cloudflare Workers**, **Vercel Edge**, and modern browsers.

> **Timezone data note:** `exchange-cal` relies on the host runtime's `Intl.DateTimeFormat` and bundled ICU/IANA tzdata. Historical or newly announced DST/timezone rule changes may differ slightly across runtimes with older tzdata versions.

## Why exchange-cal?

- **Zero runtime dependencies** — no `luxon`, `moment`, or `date-fns` bloat.
- **Equities + Futures** — supports standard equity sessions (pre-market, regular, intraday breaks, after-hours, early closes) and nearly-24h futures sessions like **CME Globex** (Sunday open, daily maintenance break).
- **Custom calendars** — build your own registry-free calendar instance with `createCalendar(spec)` or the `exchange-cal/core` subpath export.
- **DST-aware** — resolves IANA timezone transitions natively via `Intl.DateTimeFormat`.
- **Strict TypeScript** — dual ESM + CJS builds with separate `.d.ts` and `.d.cts` declarations and `sideEffects: false`.
- **Community-extensible** — each exchange is one declarative file under `src/exchanges/`.

## Install

`exchange-cal` is **not yet published on npm**. Once the first release is published, the intended install command will be:

```bash
npm install exchange-cal
```

Until then, install directly from GitHub:

```bash
npm install github:itsjobangrewal/exchange-cal
```

## Quick Start

```ts
import { getSessionStatus, isOpen, nextOpen, tradingDaysBetween } from "exchange-cal";

// Check US Equities (NYSE — core session only)
isOpen("XNYS"); // true | false
getSessionStatus("XNYS"); // "overnight" | "pre-market" | "regular" | "break" | "after-hours" | "maintenance" | "closed"
nextOpen("XNYS"); // UTC Date of next regular open

// Include extended hours (overnight, pre-market, and after-hours) on exchanges that define them (e.g. XNAS)
isOpen("XNAS", new Date(), { includeExtended: true });

// Check CME Globex Futures (Sunday open & daily maintenance break)
getSessionStatus("XCME"); // "regular" | "maintenance" | "closed"

// List trading days in a range
tradingDaysBetween("XNSE", new Date("2026-01-01"), new Date("2026-01-31"));
```

### Passing an `ExchangeSpec` directly

Calendar helpers accept either a built-in MIC string or an `ExchangeSpec` object:

```ts
import { XNYS, isOpen, getSessionStatus } from "exchange-cal";

isOpen(XNYS, new Date());
getSessionStatus(XNYS, new Date());
```

### Custom calendars and `exchange-cal/core`

Use `createCalendar()` when you want an isolated calendar instance with your own specs. Import from `exchange-cal/core` to avoid bundling the built-in exchange registry:

```ts
import { createCalendar } from "exchange-cal/core";

const cal = createCalendar({
  mic: "XEXM",
  name: "Example Exchange",
  country: "US",
  timezone: "America/New_York",
  assetClass: "equities",
  weekdays: [1, 2, 3, 4, 5],
  regular: { start: "09:30", end: "16:00" },
  breaks: [{ start: "12:00", end: "13:00" }],
  holidays: { "2026-01-01": "New Year's Day" },
  earlyCloses: { "2026-12-24": { close: "13:00", reason: "Christmas Eve" } },
  sourceUrl: "https://example.com/trading-hours",
  calendarThrough: "2026-12-31",
});

cal.getSessionStatus(new Date("2026-01-02T17:30:00Z")); // "break"
cal.isOpen(new Date("2026-01-02T17:30:00Z")); // false
```

### Split sessions, overnight, seasonal, and override metadata

- **Intraday breaks (`breaks`)**: Exchanges with lunch or midday breaks return `getSessionStatus(...) === "break"` during those windows and `isOpen(...) === false`.
- **Overnight sessions (`overnight`)**: Supports overnight trading windows that cross local midnight and belong to the next trading date (for example, Nasdaq's 23/5 `21:00–03:55` ET session effective 2026-12-06). `getSessionStatus(...)` returns `"overnight"`, and `isOpen(..., { includeExtended: true })` returns `true`.
- **Seasonal sessions (`seasonalSessions`)**: Inclusive `[from, to]` `YYYY-MM-DD` date ranges that override `regular`, `preMarket`, `afterHours`, or `breaks` (set `preMarket` or `afterHours` to `null` to disable).
- **Date overrides (`sessionOverrides`)**: Single-date overrides keyed by `YYYY-MM-DD` that take precedence over `seasonalSessions`. Set `open: true` to force a date open even on weekends or holidays (for example, provisional special sessions like India's Muhurat trading on `2026-11-08`), or `open: false` to force a closure on a normal trading day.
- **Holidays & early closes**: Full-day holidays are stored in `holidays` keyed by local `YYYY-MM-DD`; shortened days are stored in `earlyCloses` with an optional shortened `afterHours` window.
- **Coverage metadata (`sourceUrl`, `calendarThrough`)**: Exchange specs record the official source URL and the last local calendar date covered by their holiday/early-close data so consumers know when updates are needed.

### Holiday and early-close examples

```ts
import { getSessionStatus, isEarlyClose, isHoliday, isOpen, nextOpen } from "exchange-cal";

// New Year's Day (NYSE holiday)
isHoliday("XNYS", new Date("2026-01-01T15:00:00Z")); // true
getSessionStatus("XNYS", new Date("2026-01-01T15:00:00Z")); // "closed"
nextOpen("XNYS", new Date("2026-01-01T15:00:00Z")).toISOString(); // "2026-01-02T14:30:00.000Z"

// Christmas Eve (NYSE early close at 13:00 EST / 18:00 UTC)
isEarlyClose("XNYS", new Date("2026-12-24T17:00:00Z")); // true
isOpen("XNYS", new Date("2026-12-24T17:59:00Z")); // true
isOpen("XNYS", new Date("2026-12-24T18:00:00Z")); // false
getSessionStatus("XNYS", new Date("2026-12-24T19:00:00Z")); // "closed"
```

> `exchange-cal` reports no `XNYS` after-hours session on early-close days (core session only). For Nasdaq (`XNAS`), early-close days include a shortened `13:00–17:00` ET after-hours window.
>
> **Coverage caveat:** Check each spec's `calendarThrough` field before relying on far-future dates. Some 2028 schedules (such as `XKRX`, `XNSE`, `XBOM`, and `XNAS`) are derived/provisional pending official circulars, and `XSHG` currently sets `calendarThrough: "2027-12-31"` with only statutory-core provisional 2028 dates encoded.

## Supported Exchanges

All 18 built-in exchanges are available both in `EXCHANGES` and as named exports (for example `import { XNYS, XETR, XTKS, XJSE, XSHG } from "exchange-cal"`).

| MIC | Exchange | Country | Timezone | Asset Class |
| :--- | :--- | :--- | :--- | :--- |
| `XNYS` | New York Stock Exchange | US | `America/New_York` | Equities |
| `XNAS` | NASDAQ Stock Market | US | `America/New_York` | Equities |
| `XCME` | CME Globex (Equity Index) | US | `America/Chicago` | Futures |
| `XTSE` | Toronto Stock Exchange | CA | `America/Toronto` | Equities |
| `XNSE` | National Stock Exchange of India | IN | `Asia/Kolkata` | Equities |
| `XLON` | London Stock Exchange | GB | `Europe/London` | Equities |
| `XETR` | Deutsche Boerse Xetra | DE | `Europe/Berlin` | Equities |
| `XTKS` | Tokyo Stock Exchange | JP | `Asia/Tokyo` | Equities |
| `XHKG` | Hong Kong Stock Exchange | HK | `Asia/Hong_Kong` | Equities |
| `XASX` | Australian Securities Exchange | AU | `Australia/Sydney` | Equities |
| `XKRX` | Korea Exchange | KR | `Asia/Seoul` | Equities |
| `XPAR` | Euronext Paris | FR | `Europe/Paris` | Equities |
| `XSWX` | SIX Swiss Exchange | CH | `Europe/Zurich` | Equities |
| `XSES` | Singapore Exchange | SG | `Asia/Singapore` | Equities |
| `BVMF` | B3 (Brasil Bolsa Balcao) | BR | `America/Sao_Paulo` | Equities |
| `XBOM` | BSE (Bombay Stock Exchange) | IN | `Asia/Kolkata` | Equities |
| `XJSE` | Johannesburg Stock Exchange | ZA | `Africa/Johannesburg` | Equities |
| `XSHG` | Shanghai Stock Exchange | CN | `Asia/Shanghai` | Equities |

Missing your exchange? Adding one takes ~15 minutes—see [CONTRIBUTING.md](CONTRIBUTING.md).

## CLI

```bash
# List all supported exchanges
npx exchange-cal list

# Show current status JSON for an exchange
npx exchange-cal status XNYS

# Evaluate status at a specific ISO-8601 timestamp
npx exchange-cal status XNYS --date 2026-01-02T15:00:00Z

# Show version or help
npx exchange-cal --version
npx exchange-cal -v
npx exchange-cal --help
```

`status` outputs JSON containing `mic`, `name`, `timezone`, `open`, `status`, `localTime`, `nextOpen`, and `nextClose`.

## Contributing

New exchanges, holiday/early-close corrections, and docs improvements are welcome — each exchange is one declarative file under `src/exchanges/`. Start with [CONTRIBUTING.md](CONTRIBUTING.md) or pick an open issue labelled `good first issue`. Missing your exchange? [Open an issue](https://github.com/itsjobangrewal/exchange-cal/issues) with its ISO-10383 MIC code.

## License

[MIT](LICENSE) © 2026 Joban Grewal
