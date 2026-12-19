import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const require = createRequire(import.meta.url);

const EXPECTED_MICS = [
  "BVMF",
  "XASX",
  "XBOM",
  "XCME",
  "XETR",
  "XHKG",
  "XJSE",
  "XKRX",
  "XLON",
  "XNAS",
  "XNSE",
  "XNYS",
  "XPAR",
  "XSES",
  "XSHG",
  "XSWX",
  "XTKS",
  "XTSE",
];

function fail(message) {
  console.error(`SMOKE FAIL: ${message}`);
  process.exit(1);
}

function assertFileExists(relPath, label) {
  const fullPath = resolve(rootDir, relPath);
  if (!existsSync(fullPath)) {
    fail(`Missing ${label} file: ${relPath}`);
  }
}

function runCli(args) {
  return spawnSync(process.execPath, [resolve(rootDir, "dist/cli.js"), ...args], {
    cwd: rootDir,
    encoding: "utf8",
  });
}

function main() {
  const pkg = JSON.parse(readFileSync(resolve(rootDir, "package.json"), "utf8"));

  // 1. Verify all files declared in package.json exist.
  for (const field of ["main", "module", "types"]) {
    if (typeof pkg[field] === "string") {
      assertFileExists(pkg[field], `package.json "${field}"`);
    }
  }
  if (pkg.bin && typeof pkg.bin === "object") {
    for (const [name, binPath] of Object.entries(pkg.bin)) {
      assertFileExists(binPath, `bin "${name}"`);
    }
  }
  if (pkg.exports && typeof pkg.exports === "object") {
    for (const [subpath, target] of Object.entries(pkg.exports)) {
      if (typeof target === "string") {
        assertFileExists(target, `exports["${subpath}"]`);
      } else if (target && typeof target === "object") {
        for (const [cond, value] of Object.entries(target)) {
          if (typeof value === "string") {
            assertFileExists(value, `exports["${subpath}"].${cond}`);
          } else if (value && typeof value === "object") {
            for (const [nestedCond, nestedPath] of Object.entries(value)) {
              if (typeof nestedPath === "string") {
                assertFileExists(nestedPath, `exports["${subpath}"].${cond}.${nestedCond}`);
              }
            }
          }
        }
      }
    }
  }

  // 2. Verify CLI shebang on dist/cli.js.
  const cliSource = readFileSync(resolve(rootDir, "dist/cli.js"), "utf8");
  assert.ok(cliSource.startsWith("#!/usr/bin/env node\n"), "dist/cli.js missing node shebang");

  // 3. Verify CJS require for root and ./core.
  const rootCjs = require(resolve(rootDir, "dist/index.cjs"));
  assert.equal(typeof rootCjs.createCalendar, "function", "CJS root missing createCalendar");
  assert.equal(typeof rootCjs.isOpen, "function", "CJS root missing isOpen");
  assert.equal(typeof rootCjs.defineExchange, "function", "CJS root missing defineExchange");
  assert.equal(
    typeof rootCjs.validateExchangeSpec,
    "function",
    "CJS root missing validateExchangeSpec",
  );
  for (const mic of EXPECTED_MICS) {
    assert.ok(rootCjs[mic], `CJS root missing named export ${mic}`);
    assert.ok(rootCjs.EXCHANGES[mic], `CJS EXCHANGES missing ${mic}`);
  }

  const coreCjs = require(resolve(rootDir, "dist/core.cjs"));
  assert.equal(typeof coreCjs.createCalendar, "function", "CJS core missing createCalendar");

  // 4. Verify ESM import for root and ./core, plus createCalendar custom spec.
  return Promise.all([
    import(pathToFileURL(resolve(rootDir, "dist/index.js")).href),
    import(pathToFileURL(resolve(rootDir, "dist/core.js")).href),
  ]).then(([rootEsm, coreEsm]) => {
    assert.equal(typeof rootEsm.createCalendar, "function", "ESM root missing createCalendar");
    assert.equal(typeof coreEsm.createCalendar, "function", "ESM core missing createCalendar");
    for (const mic of EXPECTED_MICS) {
      assert.ok(rootEsm[mic], `ESM root missing named export ${mic}`);
      assert.ok(rootEsm.EXCHANGES[mic], `ESM EXCHANGES missing ${mic}`);
    }

    const customSpec = rootEsm.defineExchange({
      mic: "XSMK",
      name: "Smoke Test Exchange",
      country: "US",
      timezone: "America/New_York",
      assetClass: "equities",
      weekdays: [1, 2, 3, 4, 5],
      regular: { start: "09:30", end: "16:00" },
      holidays: { "2026-01-01": "New Year's Day" },
    });
    assert.deepEqual(rootEsm.validateExchangeSpec(customSpec), []);
    const customCal = coreEsm.createCalendar(customSpec);
    assert.equal(customCal.isOpen(new Date("2026-01-02T15:00:00Z")), true);
    assert.equal(customCal.isHoliday(new Date("2026-01-01T15:00:00Z")), true);
    assert.equal(customCal.getSessionStatus(new Date("2026-01-01T15:00:00Z")), "closed");

    // 5. Verify CLI behavior.
    const helpRes = runCli(["--help"]);
    assert.equal(helpRes.status, 0, `--help exited ${helpRes.status}: ${helpRes.stderr}`);
    assert.match(helpRes.stdout, /exchange-cal list/);

    const versionRes = runCli(["--version"]);
    assert.equal(
      versionRes.status,
      0,
      `--version exited ${versionRes.status}: ${versionRes.stderr}`,
    );
    assert.equal(versionRes.stdout.trim(), pkg.version);

    const listRes = runCli(["list"]);
    assert.equal(listRes.status, 0, `list exited ${listRes.status}: ${listRes.stderr}`);
    for (const mic of EXPECTED_MICS) {
      assert.ok(listRes.stdout.includes(mic), `CLI list output missing ${mic}`);
    }

    const statusRes = runCli(["status", "XNYS", "--date", "2026-01-02T15:00:00Z"]);
    assert.equal(statusRes.status, 0, `status exited ${statusRes.status}: ${statusRes.stderr}`);
    const payload = JSON.parse(statusRes.stdout);
    assert.equal(payload.mic, "XNYS");
    assert.equal(payload.timezone, "America/New_York");
    assert.equal(typeof payload.open, "boolean");
    assert.equal(typeof payload.status, "string");
    assert.equal(typeof payload.localTime, "string");
    assert.equal(typeof payload.nextOpen, "string");
    assert.equal(typeof payload.nextClose, "string");

    const missingMicRes = runCli(["status"]);
    assert.notEqual(missingMicRes.status, 0, "status without MIC should exit non-zero");
    assert.ok(missingMicRes.stderr.trim().length > 0, "missing MIC should write to stderr");
    assert.equal(
      missingMicRes.stderr.trim().split("\n").length,
      1,
      "missing MIC error should be single-line",
    );

    const badMicRes = runCli(["status", "XXXX"]);
    assert.notEqual(badMicRes.status, 0, "invalid MIC should exit non-zero");
    assert.equal(
      badMicRes.stderr.trim().split("\n").length,
      1,
      "invalid MIC error should be single-line",
    );
    assert.doesNotMatch(badMicRes.stderr, /\n\s+at\s+/);

    console.log("SMOKE PASS: dist exports, CJS/ESM, createCalendar, and CLI verified.");
  });
}

Promise.resolve()
  .then(main)
  .catch((err) => {
    fail(err instanceof Error ? err.message : String(err));
  });
