# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

> Note: `exchange-cal` has not yet been published to npm.

### Added
- Spec fields for split sessions, overnight, overrides, and calendar coverage: `SessionStatus` `"break"` and `"overnight"`, `ExchangeSpec.breaks`, `ExchangeSpec.overnight`, `ExchangeSpec.seasonalSessions`, `ExchangeSpec.sessionOverrides` (including `SessionOverride.open`), `ExchangeSpec.sourceUrl`, `ExchangeSpec.calendarThrough`, and `EarlyClose.afterHours`.
- Built-in exchanges `XJSE` (Johannesburg Stock Exchange) and `XSHG` (Shanghai Stock Exchange), bringing the registry to 18 exchanges.
- Independent `XNAS` specification with 23/5 overnight (`21:00–03:55` ET, effective `2026-12-06`), pre-market (`04:00–09:30` ET), after-hours (`16:00–20:00` ET), and early-close after-hours (`13:00–17:00` ET).
- Derived/provisional 2028 closures and session overrides for `XKRX`, statutory-core provisional 2028 dates for `XSHG` (`calendarThrough: "2027-12-31"`), and provisional Diwali Muhurat special session (`2026-11-08`) for `XNSE` and `XBOM`.
- Registry-free `createCalendar` export from root and `exchange-cal/core` subpath (via parallel core workstream).
- `string | ExchangeSpec` overloads for calendar functions (via parallel core workstream).
- Root exports for all 18 built-in exchange constants alongside `EXCHANGES`, narrowed `BuiltInMic` union type, `SessionOverride`, and `SeasonalSession` types.
- `scripts/smoke-dist.mjs` (`npm run smoke`) to verify built ESM/CJS exports, `createCalendar` with a custom spec, and CLI behavior.
- CLI flags `--date <ISO>`, `--version` / `-v`, `status --help`, `list --help`, and `localTime` field in `status` JSON output.
- `.github/workflows/release.yml` for tag-triggered (`v*`) verification, GitHub Release creation with tarball asset, and npm trusted publishing (OIDC provenance).
- `tests/package.test.ts` and `tests/cli.test.ts`.

### Changed
- `package.json`: set `"sideEffects": false`, added nested `import`/`require` `types` in `exports`, added `"./core"` subpath export, included `CHANGELOG.md` in `files`, and updated `prepublishOnly` to run lint, typecheck, test, build, and smoke checks.
- `tsup.config.ts`: added `core` entry (`dist/core.js`, `dist/core.cjs`, `dist/core.d.ts`, `dist/core.d.cts`).
- `src/cli.ts`: improved argument validation, dynamic column widths for `list`, dynamic MIC listing in help text, and single-line stderr errors with no stack traces.
- `.github/workflows/ci.yml`: added Node 18/20/22 matrix, `npm ci`, least-privilege `contents: read` permission, and `npm run smoke`.
- Updated `README.md`, `CONTRIBUTING.md`, and `.github/PULL_REQUEST_TEMPLATE.md` to document splits/breaks, coverage metadata, `createCalendar`, CLI options, runtime tzdata caveats, and accurate install instructions prior to first npm publish.

Thanks to @iannini25 for the original XJSE, XSHG, and holiday/early-close documentation proposals in PRs #14, #15, and #16, which this release incorporates with corrected session/calendar data.
