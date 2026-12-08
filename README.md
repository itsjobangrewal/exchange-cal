# exchange-cal

Zero-dependency TypeScript exchange and futures trading calendar keyed by **ISO-10383 MIC** codes. Built on native `Intl.DateTimeFormat`—runs identically on **Node.js 18+**, **Bun**, **Deno**, **Cloudflare Workers**, **Vercel Edge**, and browsers.

## Why exchange-cal?

- **Zero runtime dependencies** — no `luxon`, `moment`, or `date-fns` bloat.
- **Equities + Futures** — supports standard equity sessions (pre-market, regular, after-hours, early closes) and nearly-24h futures sessions like **CME Globex** (Sunday open, daily maintenance break).
- **DST-accurate** — resolves exact IANA timezone transitions natively.
- **Strict TypeScript** — dual ESM + CJS builds with `.d.ts` declarations.
- **Community-extensible** — each exchange is one declarative file under `src/exchanges/`.

## Install

```bash
npm install exchange-cal
```

## Quick Start

```ts
import { getSessionStatus, isOpen, nextOpen, tradingDaysBetween } from "exchange-cal";

// Check US Equities (NYSE)
isOpen("XNYS"); // true | false
getSessionStatus("XNYS"); // "pre-market" | "regular" | "after-hours" | "closed"
nextOpen("XNYS"); // UTC Date of next regular open

// Include extended hours
isOpen("XNYS", new Date(), { includeExtended: true });

// Check CME Globex Futures (handles Sunday 17:00 CT open & 16:00-17:00 CT maintenance)
getSessionStatus("XCME"); // "regular" | "maintenance" | "closed"

// List trading days in a range
tradingDaysBetween("XNSE", new Date("2026-01-01"), new Date("2026-01-31"));
```

## Supported Exchanges

| MIC | Exchange | Country | Timezone | Asset Class |
| :--- | :--- | :--- | :--- | :--- |
| `XNYS` | New York Stock Exchange | US | `America/New_York` | Equities |
| `XNAS` | NASDAQ Stock Market | US | `America/New_York` | Equities |
| `XCME` | CME Globex (Equity Index) | US | `America/Chicago` | Futures |
| `XTSE` | Toronto Stock Exchange | CA | `America/Toronto` | Equities |
| `XNSE` | National Stock Exchange of India | IN | `Asia/Kolkata` | Equities |
| `XLON` | London Stock Exchange | GB | `Europe/London` | Equities |

Missing your exchange? Adding one takes ~15 minutes—see [CONTRIBUTING.md](CONTRIBUTING.md).

## CLI

```bash
npx exchange-cal list
npx exchange-cal status XNYS
```

## License

[MIT](LICENSE) © 2026 Joban Grewal
