import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runCli } from "../src/cli.js";
import { EXCHANGES } from "../src/index.js";

function invoke(args: string[]) {
  const out: string[] = [];
  const err: string[] = [];
  const code = runCli(args, {
    stdout: (text) => out.push(text),
    stderr: (text) => err.push(text),
  });
  return {
    code,
    stdout: out.join("\n"),
    stderr: err.join("\n"),
  };
}

describe("cli", () => {
  const pkgVersion = (
    JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      version: string;
    }
  ).version;

  it("shows help with all 18 MICs for no args and help flags", () => {
    for (const args of [[], ["--help"], ["-h"], ["help"]]) {
      const res = invoke(args);
      expect(res.code).toBe(0);
      expect(res.stderr).toBe("");
      expect(res.stdout).toContain("exchange-cal list");
      for (const mic of Object.keys(EXCHANGES)) {
        expect(res.stdout).toContain(mic);
      }
    }
  });

  it("prints version for --version and -v", () => {
    for (const flag of ["--version", "-v"]) {
      const res = invoke([flag]);
      expect(res.code).toBe(0);
      expect(res.stdout.trim()).toBe(pkgVersion);
      expect(res.stderr).toBe("");
    }
  });

  it("lists all exchanges with aligned dynamic columns", () => {
    const res = invoke(["list"]);
    expect(res.code).toBe(0);
    const lines = res.stdout.trim().split("\n");
    expect(lines.length).toBe(Object.keys(EXCHANGES).length);
    for (const mic of Object.keys(EXCHANGES)) {
      expect(res.stdout).toContain(mic);
    }
    const maxTzLen = Math.max(...Object.values(EXCHANGES).map((ex) => ex.timezone.length));
    for (const line of lines) {
      expect(line.length).toBeGreaterThan(maxTzLen);
    }
  });

  it("returns status JSON with --date before or after MIC", () => {
    const iso = "2026-01-02T15:00:00Z";
    for (const args of [
      ["status", "XNYS", "--date", iso],
      ["status", "--date", iso, "XNYS"],
      ["status", "XNYS", `--date=${iso}`],
    ]) {
      const res = invoke(args);
      expect(res.code).toBe(0);
      expect(res.stderr).toBe("");
      const data = JSON.parse(res.stdout) as Record<string, unknown>;
      expect(data.mic).toBe("XNYS");
      expect(data.timezone).toBe("America/New_York");
      expect(typeof data.open).toBe("boolean");
      expect(typeof data.status).toBe("string");
      expect(data.localTime).toBe("2026-01-02T10:00:00");
      expect(typeof data.nextOpen).toBe("string");
      expect(typeof data.nextClose).toBe("string");
    }
  });

  it("supports status --help and list --help", () => {
    const statusHelp = invoke(["status", "--help"]);
    expect(statusHelp.code).toBe(0);
    expect(statusHelp.stdout).toContain("--date <ISO>");

    const listHelp = invoke(["list", "--help"]);
    expect(listHelp.code).toBe(0);
    expect(listHelp.stdout).toContain("exchange-cal list");
  });

  it("fails with single-line stderr and no stack trace on user errors", () => {
    const cases = [
      ["status"],
      ["status", "XXXX"],
      ["status", "XNYS", "--date"],
      ["status", "XNYS", "--date", "not-a-date"],
      ["status", "XNYS", "--date=not-a-date"],
      ["status", "XNYS", "--unknown"],
      ["status", "XNYS", "EXTRA"],
      ["list", "EXTRA"],
      ["list", "--bad"],
      ["unknown"],
      ["--unknown"],
    ];

    for (const args of cases) {
      const res = invoke(args);
      expect(res.code).not.toBe(0);
      expect(res.stderr.trim().length).toBeGreaterThan(0);
      expect(res.stderr.trim().split("\n").length).toBe(1);
      expect(res.stderr).not.toMatch(/\n\s+at\s+/);
    }
  });
});
