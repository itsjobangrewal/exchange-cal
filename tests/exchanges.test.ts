import { describe, expect, it } from "vitest";
import { EXCHANGES, getSessionStatus, isOpen, validateExchangeSpec } from "../src/index.js";

function isWeekday(dateStr: string): boolean {
  const parts = dateStr.split("-").map(Number);
  const y = parts[0] ?? 0;
  const m = parts[1] ?? 1;
  const d = parts[2] ?? 1;
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd >= 1 && wd <= 5;
}

describe("Exchange specs", () => {
  for (const [mic, spec] of Object.entries(EXCHANGES)) {
    it(`${mic} passes schema validation`, () => {
      expect(spec.mic).toBe(mic);
      expect(validateExchangeSpec(spec)).toEqual([]);
    });

    it(`${mic} has sourceUrl, calendarThrough, and weekday-only holidays`, () => {
      const calendarThrough = spec.calendarThrough ?? "";
      expect(spec.sourceUrl).toMatch(/^https:\/\//);
      expect(calendarThrough).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(calendarThrough >= "2027-12-31").toBe(true);

      const holidayYears = new Set(Object.keys(spec.holidays).map((d) => d.slice(0, 4)));
      expect(holidayYears.has("2027")).toBe(true);
      if (calendarThrough >= "2028-12-31") {
        expect(holidayYears.has("2028")).toBe(true);
      }

      for (const dateKey of Object.keys(spec.holidays)) {
        expect(isWeekday(dateKey), `${mic} holiday ${dateKey} should be a weekday`).toBe(true);
      }
      if (spec.earlyCloses) {
        for (const dateKey of Object.keys(spec.earlyCloses)) {
          expect(isWeekday(dateKey), `${mic} earlyClose ${dateKey} should be a weekday`).toBe(true);
        }
      }
    });
  }

  it("registers all 18 exchanges", () => {
    expect(Object.keys(EXCHANGES).sort()).toEqual([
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
    ]);
  });

  it("evaluates regular hours and holidays for exchanges", () => {
    // XETR: 2026-01-02 10:00 CET (09:00 UTC) -> open; 2026-01-01 -> holiday
    expect(isOpen("XETR", new Date("2026-01-02T09:00:00Z"))).toBe(true);
    expect(isOpen("XETR", new Date("2026-01-01T09:00:00Z"))).toBe(false);

    // XTKS: 2026-01-05 10:00 JST (01:00 UTC) -> open; 2026-01-02 -> holiday
    expect(isOpen("XTKS", new Date("2026-01-05T01:00:00Z"))).toBe(true);
    expect(isOpen("XTKS", new Date("2026-01-02T01:00:00Z"))).toBe(false);
    expect(EXCHANGES.XTKS?.breaks).toEqual([{ start: "11:30", end: "12:30" }]);

    // XHKG: 2026-01-02 09:15 HKT (01:15 UTC) -> pre-market; 10:00 HKT (02:00 UTC) -> regular; no lunch break
    expect(getSessionStatus("XHKG", new Date("2026-01-02T01:15:00Z"))).toBe("pre-market");
    expect(isOpen("XHKG", new Date("2026-01-02T02:00:00Z"))).toBe(true);
    expect(EXCHANGES.XHKG?.breaks).toBeUndefined();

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
  });

  it("applies 2026-2028 research corrections and new exchanges", () => {
    // XNYS: core session only (no Arca extended hours)
    expect(EXCHANGES.XNYS?.regular).toEqual({ start: "09:30", end: "16:00" });
    expect(EXCHANGES.XNYS?.preMarket).toBeUndefined();
    expect(EXCHANGES.XNYS?.afterHours).toBeUndefined();

    // XLON: 2027-01-01 closed; 2028-12-22 / 2028-12-29 half-days at 12:30
    expect(isOpen("XLON", new Date("2027-01-01T10:00:00Z"))).toBe(false);
    expect(EXCHANGES.XLON?.earlyCloses?.["2028-12-22"]?.close).toBe("12:30");
    expect(EXCHANGES.XLON?.earlyCloses?.["2028-12-29"]?.close).toBe("12:30");

    // XTSE: 2026-09-30 open (not a holiday); 2027-12-24 early close 13:00
    expect(isOpen("XTSE", new Date("2026-09-30T14:30:00Z"))).toBe(true);
    expect(EXCHANGES.XTSE?.earlyCloses?.["2027-12-24"]?.close).toBe("13:00");

    // XCME: federal holidays are midday halts (not full closures); Christmas observed is closed
    expect(EXCHANGES.XCME?.holidays["2027-01-18"]).toBeUndefined();
    expect(EXCHANGES.XCME?.earlyCloses?.["2027-01-18"]?.close).toBe("12:00");
    expect(EXCHANGES.XCME?.holidays["2027-12-24"]).toBeDefined();

    // XASX: 2027-04-26 open (ANZAC Day not observed); 2027-12-24 early close 14:10
    expect(isOpen("XASX", new Date("2027-04-26T01:00:00Z"))).toBe(true);
    expect(EXCHANGES.XASX?.earlyCloses?.["2027-12-24"]?.close).toBe("14:10");

    // XHKG: half-day 2027-02-05 closes at 12:00 HKT (04:00 UTC)
    expect(isOpen("XHKG", new Date("2027-02-05T03:00:00Z"))).toBe(true);
    expect(isOpen("XHKG", new Date("2027-02-05T05:00:00Z"))).toBe(false);
    expect(isOpen("XHKG", new Date("2027-02-09T02:00:00Z"))).toBe(false);

    // XSES: lunch break metadata configured; Deepavali moved to 2027-10-28
    expect(EXCHANGES.XSES?.breaks).toEqual([{ start: "12:00", end: "13:00" }]);
    expect(isOpen("XSES", new Date("2027-10-28T02:00:00Z"))).toBe(false);
    expect(isOpen("XSES", new Date("2027-10-29T02:00:00Z"))).toBe(true);

    // India (XNSE / XBOM): post-close 15:50-16:00 and 2026-01-15 election closure
    expect(EXCHANGES.XNSE?.afterHours).toEqual({ start: "15:50", end: "16:00" });
    expect(EXCHANGES.XBOM?.afterHours).toEqual({ start: "15:50", end: "16:00" });
    expect(isOpen("XNSE", new Date("2026-01-15T04:30:00Z"))).toBe(false);
    expect(isOpen("XBOM", new Date("2026-01-15T04:30:00Z"))).toBe(false);
    expect(getSessionStatus("XNSE", new Date("2026-12-08T10:25:00Z"))).toBe("after-hours");

    // XJSE: opening auction 08:30-09:00, 2026-11-04 election closure, 2027-12-24 early close 12:00
    expect(getSessionStatus("XJSE", new Date("2026-01-02T06:45:00Z"))).toBe("pre-market");
    expect(isOpen("XJSE", new Date("2026-01-02T08:00:00Z"))).toBe(true);
    expect(isOpen("XJSE", new Date("2026-11-04T08:00:00Z"))).toBe(false);
    expect(EXCHANGES.XJSE?.earlyCloses?.["2027-12-24"]?.close).toBe("12:00");

    // XSHG: opening auction 09:15-09:25, lunch break 11:30-13:00, 2027 Spring Festival closure
    expect(getSessionStatus("XSHG", new Date("2026-01-05T01:20:00Z"))).toBe("pre-market");
    expect(isOpen("XSHG", new Date("2026-01-05T02:00:00Z"))).toBe(true);
    expect(EXCHANGES.XSHG?.breaks).toEqual([{ start: "11:30", end: "13:00" }]);
    expect(isOpen("XSHG", new Date("2027-02-05T02:00:00Z"))).toBe(false);
  });
});
