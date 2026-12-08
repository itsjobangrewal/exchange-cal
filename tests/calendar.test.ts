import { describe, expect, it } from "vitest";
import {
  getSessionStatus,
  isEarlyClose,
  isHoliday,
  isOpen,
  isTradingDay,
  nextClose,
  nextOpen,
  tradingDaysBetween,
} from "../src/index.js";

describe("XNYS (NYSE)", () => {
  it("reports open during regular EST hours", () => {
    const d = new Date("2026-01-05T15:00:00Z");
    expect(isOpen("XNYS", d)).toBe(true);
    expect(getSessionStatus("XNYS", d)).toBe("regular");
  });

  it("handles EDT daylight saving time accurately", () => {
    expect(isOpen("XNYS", new Date("2026-07-06T13:30:00Z"))).toBe(true);
    expect(isOpen("XNYS", new Date("2026-07-06T13:29:00Z"))).toBe(false);
    expect(isOpen("XNYS", new Date("2026-07-06T13:29:00Z"), { includeExtended: true })).toBe(true);
  });

  it("handles holidays and early closes", () => {
    expect(isHoliday("XNYS", new Date("2026-12-25T15:00:00Z"))).toBe(true);
    expect(isTradingDay("XNYS", new Date("2026-12-25T15:00:00Z"))).toBe(false);
    expect(isEarlyClose("XNYS", new Date("2026-12-24T17:00:00Z"))).toBe(true);
    expect(isOpen("XNYS", new Date("2026-12-24T17:59:00Z"))).toBe(true);
    expect(isOpen("XNYS", new Date("2026-12-24T18:00:00Z"))).toBe(false);
  });

  it("computes nextOpen across a weekend", () => {
    const next = nextOpen("XNYS", new Date("2026-01-03T12:00:00Z"));
    expect(next.toISOString()).toBe("2026-01-05T14:30:00.000Z");
  });

  it("counts trading days between two dates excluding holidays", () => {
    const days = tradingDaysBetween(
      "XNYS",
      new Date("2026-01-01T12:00:00Z"),
      new Date("2026-01-05T12:00:00Z"),
    );
    expect(days).toEqual(["2026-01-02", "2026-01-05"]);
  });
});

describe("XCME (CME Globex Futures)", () => {
  it("opens Sunday 17:00 CT and pauses during daily 16:00-17:00 CT maintenance", () => {
    expect(getSessionStatus("XCME", new Date("2026-01-04T23:00:00Z"))).toBe("regular");
    expect(getSessionStatus("XCME", new Date("2026-01-05T22:30:00Z"))).toBe("maintenance");
    expect(isOpen("XCME", new Date("2026-01-05T22:30:00Z"))).toBe(false);
    expect(getSessionStatus("XCME", new Date("2026-01-03T18:00:00Z"))).toBe("closed");
  });

  it("computes nextClose for regular weekday Globex maintenance", () => {
    const close = nextClose("XCME", new Date("2026-01-05T15:00:00Z"));
    expect(close.toISOString()).toBe("2026-01-05T22:00:00.000Z");
  });
});

describe("XNSE (NSE India)", () => {
  it("handles IST (UTC+05:30) hours and Republic Day holiday", () => {
    expect(isOpen("XNSE", new Date("2026-01-27T04:00:00Z"))).toBe(true);
    expect(isHoliday("XNSE", new Date("2026-01-26T05:00:00Z"))).toBe(true);
    expect(isOpen("XNSE", new Date("2026-01-26T05:00:00Z"))).toBe(false);
  });
});
