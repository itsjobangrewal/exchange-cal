import { describe, expect, it } from "vitest";
import { addDaysToDateStr, getLocalParts, localDateTimeToUtc } from "../src/core/timezone.js";
import { isOpen } from "../src/index.js";

describe("timezone helpers", () => {
  it("pads years in formatted date strings", () => {
    const d = new Date(Date.UTC(50, 0, 1, 12, 0, 0));
    d.setUTCFullYear(50);
    expect(getLocalParts(d, "UTC").dateStr).toBe("0050-01-01");
    expect(addDaysToDateStr("0050-01-01", 1)).toBe("0050-01-02");
  });

  it("resolves DST fold to the first occurrence (negative offset)", () => {
    // America/New_York fall-back: 2026-11-01 01:30 occurs twice (EDT UTC-4, then EST UTC-5)
    const utc = localDateTimeToUtc("2026-11-01", "01:30", "America/New_York");
    expect(utc.toISOString()).toBe("2026-11-01T05:30:00.000Z");
  });

  it("resolves DST gap to the next valid instant after transition (negative offset)", () => {
    // America/New_York spring-forward: 2026-03-08 jumps 02:00 EST -> 03:00 EDT (07:00Z)
    const utc = localDateTimeToUtc("2026-03-08", "02:30", "America/New_York");
    expect(utc.toISOString()).toBe("2026-03-08T07:00:00.000Z");
  });

  it("resolves DST fold to the first occurrence (positive offset)", () => {
    // Australia/Sydney fall-back: 2026-04-05 02:30 occurs twice (AEDT UTC+11, then AEST UTC+10)
    const utc = localDateTimeToUtc("2026-04-05", "02:30", "Australia/Sydney");
    expect(utc.toISOString()).toBe("2026-04-04T15:30:00.000Z");
  });

  it("resolves DST gap to the next valid instant after transition (positive offset)", () => {
    // Australia/Sydney spring-forward: 2026-10-04 jumps 02:00 AEST -> 03:00 AEDT (2026-10-03T16:00Z)
    const utc = localDateTimeToUtc("2026-10-04", "02:30", "Australia/Sydney");
    expect(utc.toISOString()).toBe("2026-10-03T16:00:00.000Z");
  });

  it("throws clear TypeError/RangeError on invalid Date or non-Date inputs", () => {
    expect(() => getLocalParts(new Date("invalid"), "UTC")).toThrow(RangeError);
    expect(() => getLocalParts(null as unknown as Date, "UTC")).toThrow(TypeError);
    expect(() => getLocalParts(12345 as unknown as Date, "UTC")).toThrow(TypeError);
    expect(() => isOpen("XNYS", new Date(Number.NaN))).toThrow(RangeError);
    expect(() => isOpen("XNYS", "2026-01-05" as unknown as Date)).toThrow(TypeError);
  });
});
