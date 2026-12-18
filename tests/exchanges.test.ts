import { describe, expect, it } from "vitest";
import { EXCHANGES, getSessionStatus, isOpen, validateExchangeSpec } from "../src/index.js";

describe("Exchange specs", () => {
  for (const [mic, spec] of Object.entries(EXCHANGES)) {
    it(`${mic} passes schema validation`, () => {
      expect(spec.mic).toBe(mic);
      expect(validateExchangeSpec(spec)).toEqual([]);
    });
  }

  it("registers all 17 exchanges", () => {
    expect(Object.keys(EXCHANGES).sort()).toEqual([
      "BVMF",
      "XASX",
      "XBOM",
      "XCME",
      "XETR",
      "XHKG",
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
    ]);
  });

  it("evaluates regular hours and holidays for new exchanges", () => {
    // XETR: 2026-01-02 10:00 CET (09:00 UTC) -> open; 2026-01-01 -> holiday
    expect(isOpen("XETR", new Date("2026-01-02T09:00:00Z"))).toBe(true);
    expect(isOpen("XETR", new Date("2026-01-01T09:00:00Z"))).toBe(false);

    // XTKS: 2026-01-05 10:00 JST (01:00 UTC) -> open; 2026-01-02 -> holiday
    expect(isOpen("XTKS", new Date("2026-01-05T01:00:00Z"))).toBe(true);
    expect(isOpen("XTKS", new Date("2026-01-02T01:00:00Z"))).toBe(false);

    // XHKG: 2026-01-02 09:15 HKT (01:15 UTC) -> pre-market; 10:00 HKT (02:00 UTC) -> regular
    expect(getSessionStatus("XHKG", new Date("2026-01-02T01:15:00Z"))).toBe("pre-market");
    expect(isOpen("XHKG", new Date("2026-01-02T02:00:00Z"))).toBe(true);

    // XASX: 2026-01-02 11:00 AEDT (00:00 UTC) -> open
    expect(isOpen("XASX", new Date("2026-01-02T00:00:00Z"))).toBe(true);

    // XKRX: 2026-01-02 10:00 KST (01:00 UTC) -> open
    expect(isOpen("XKRX", new Date("2026-01-02T01:00:00Z"))).toBe(true);

    // XPAR: 2026-01-02 10:00 CET (09:00 UTC) -> open; 2026-12-24 15:00 CET (14:00 UTC) -> closed (early close 14:05)
    expect(isOpen("XPAR", new Date("2026-01-02T09:00:00Z"))).toBe(true);
    expect(isOpen("XPAR", new Date("2026-12-24T14:00:00Z"))).toBe(false);

    // XSWX: 2026-01-05 10:00 CET (09:00 UTC) -> open; 2026-01-02 -> Berchtold's Day holiday
    expect(isOpen("XSWX", new Date("2026-01-05T09:00:00Z"))).toBe(true);
    expect(isOpen("XSWX", new Date("2026-01-02T09:00:00Z"))).toBe(false);

    // XSES: 2026-01-02 10:00 SGT (02:00 UTC) -> open
    expect(isOpen("XSES", new Date("2026-01-02T02:00:00Z"))).toBe(true);

    // BVMF: 2026-01-02 11:00 BRT (14:00 UTC) -> open
    expect(isOpen("BVMF", new Date("2026-01-02T14:00:00Z"))).toBe(true);

    // XBOM: 2026-01-02 10:00 IST (04:30 UTC) -> open; 2026-01-26 -> Republic Day holiday
    expect(isOpen("XBOM", new Date("2026-01-02T04:30:00Z"))).toBe(true);
    expect(isOpen("XBOM", new Date("2026-01-26T04:30:00Z"))).toBe(false);

    // XSHG: 2026-01-05 10:00 CST (02:00 UTC) -> open; 09:20 CST (01:20 UTC) -> pre-market; 2026-01-01 -> holiday
    expect(isOpen("XSHG", new Date("2026-01-05T02:00:00Z"))).toBe(true);
    expect(getSessionStatus("XSHG", new Date("2026-01-05T01:20:00Z"))).toBe("pre-market");
    expect(isOpen("XSHG", new Date("2026-01-01T02:00:00Z"))).toBe(false);
  });
});
