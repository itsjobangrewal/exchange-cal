import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as root from "../src/index.js";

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
] as const;

describe("package exports", () => {
  it("exports all 18 built-in exchange constants and EXCHANGES", () => {
    expect(Object.keys(root.EXCHANGES).sort()).toEqual([...EXPECTED_MICS]);
    for (const mic of EXPECTED_MICS) {
      expect(root[mic]).toBe(root.EXCHANGES[mic]);
    }
    const rootMicExports = Object.keys(root)
      .filter((key) => /^[A-Z0-9]{4}$/.test(key))
      .sort();
    expect(rootMicExports).toEqual(Object.keys(root.EXCHANGES).sort());
  });

  it("exports core functions and createCalendar", () => {
    expect(typeof root.getExchange).toBe("function");
    expect(typeof root.getSessionStatus).toBe("function");
    expect(typeof root.isEarlyClose).toBe("function");
    expect(typeof root.isHoliday).toBe("function");
    expect(typeof root.isOpen).toBe("function");
    expect(typeof root.isTradingDay).toBe("function");
    expect(typeof root.listExchanges).toBe("function");
    expect(typeof root.nextClose).toBe("function");
    expect(typeof root.nextOpen).toBe("function");
    expect(typeof root.tradingDaysBetween).toBe("function");
    expect(typeof root.defineExchange).toBe("function");
    expect(typeof root.validateExchangeSpec).toBe("function");
    expect(typeof root.createCalendar).toBe("function");
  });

  it("declares expected package.json metadata for dual ESM/CJS publishing", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      sideEffects?: boolean;
      files?: string[];
      exports?: Record<
        string,
        {
          import?: { types?: string; default?: string };
          require?: { types?: string; default?: string };
        }
      >;
      scripts?: Record<string, string>;
    };

    expect(pkg.sideEffects).toBe(false);
    expect(pkg.files).toEqual(
      expect.arrayContaining(["dist", "README.md", "LICENSE", "CHANGELOG.md"]),
    );

    expect(pkg.exports?.["."]?.import?.types).toBe("./dist/index.d.ts");
    expect(pkg.exports?.["."]?.import?.default).toBe("./dist/index.js");
    expect(pkg.exports?.["."]?.require?.types).toBe("./dist/index.d.cts");
    expect(pkg.exports?.["."]?.require?.default).toBe("./dist/index.cjs");

    expect(pkg.exports?.["./core"]?.import?.types).toBe("./dist/core.d.ts");
    expect(pkg.exports?.["./core"]?.import?.default).toBe("./dist/core.js");
    expect(pkg.exports?.["./core"]?.require?.types).toBe("./dist/core.d.cts");
    expect(pkg.exports?.["./core"]?.require?.default).toBe("./dist/core.cjs");

    const prepublish = pkg.scripts?.prepublishOnly ?? "";
    for (const step of ["lint", "typecheck", "test", "build", "smoke"]) {
      expect(prepublish).toContain(step);
    }
  });
});
