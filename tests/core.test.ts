import { describe, expect, it } from "vitest";
import { createCalendar } from "../src/core/create-calendar.js";
import type { ExchangeSpec } from "../src/core/types.js";
import { defineExchange, validateExchangeSpec } from "../src/core/validate.js";
import {
  XNAS,
  XNYS,
  getSessionStatus,
  isOpen,
  isTradingDay,
  nextClose,
  nextOpen,
  tradingDaysBetween,
} from "../src/index.js";

const BASE_SPLIT_SPEC: ExchangeSpec = {
  mic: "TSPL",
  name: "Test Split Exchange",
  country: "JP",
  timezone: "Asia/Tokyo",
  assetClass: "equities",
  weekdays: [1, 2, 3, 4, 5],
  preMarket: { start: "08:00", end: "09:00" },
  regular: { start: "09:00", end: "15:30" },
  breaks: [{ start: "11:30", end: "12:30" }],
  afterHours: { start: "15:30", end: "17:00" },
  holidays: {
    "2026-01-01": "New Year's Day",
  },
  earlyCloses: {
    "2026-01-02": {
      close: "12:00",
      reason: "Truncated inside lunch break",
      afterHours: { start: "12:00", end: "13:00" },
    },
    "2026-01-05": {
      close: "11:00",
      reason: "Early close before lunch break",
    },
  },
};

describe("Split sessions and early-close overrides", () => {
  const cal = createCalendar(BASE_SPLIT_SPEC);

  it("reports break status and closed for isOpen (even with includeExtended)", () => {
    // 2026-01-06 (Tue) Asia/Tokyo (UTC+9)
    expect(cal.getSessionStatus(new Date("2026-01-05T23:00:00Z"))).toBe("pre-market"); // 08:00 JST
    expect(cal.getSessionStatus(new Date("2026-01-06T00:00:00Z"))).toBe("regular"); // 09:00 JST
    expect(cal.getSessionStatus(new Date("2026-01-06T02:29:00Z"))).toBe("regular"); // 11:29 JST
    expect(cal.getSessionStatus(new Date("2026-01-06T02:30:00Z"))).toBe("break"); // 11:30 JST
    expect(cal.isOpen(new Date("2026-01-06T02:30:00Z"))).toBe(false);
    expect(cal.isOpen(new Date("2026-01-06T02:30:00Z"), { includeExtended: true })).toBe(false);
    expect(cal.getSessionStatus(new Date("2026-01-06T03:29:00Z"))).toBe("break"); // 12:29 JST
    expect(cal.getSessionStatus(new Date("2026-01-06T03:30:00Z"))).toBe("regular"); // 12:30 JST
    expect(cal.getSessionStatus(new Date("2026-01-06T06:29:00Z"))).toBe("regular"); // 15:29 JST
    expect(cal.getSessionStatus(new Date("2026-01-06T06:30:00Z"))).toBe("after-hours"); // 15:30 JST
    expect(cal.getSessionStatus(new Date("2026-01-06T08:00:00Z"))).toBe("closed"); // 17:00 JST
  });

  it("computes segment-aware nextOpen and nextClose strictly after instant", () => {
    // 10:00 JST (inside morning segment)
    const morning = new Date("2026-01-06T01:00:00Z");
    expect(cal.nextClose(morning).toISOString()).toBe("2026-01-06T02:30:00.000Z"); // 11:30 JST
    expect(cal.nextOpen(morning).toISOString()).toBe("2026-01-06T03:30:00.000Z"); // 12:30 JST

    // 11:30 JST (exact start of break)
    const breakStart = new Date("2026-01-06T02:30:00Z");
    expect(cal.nextOpen(breakStart).toISOString()).toBe("2026-01-06T03:30:00.000Z"); // 12:30 JST
    expect(cal.nextClose(breakStart).toISOString()).toBe("2026-01-06T06:30:00.000Z"); // 15:30 JST

    // 12:30 JST (exact start of afternoon segment)
    const afternoonStart = new Date("2026-01-06T03:30:00Z");
    expect(cal.nextClose(afternoonStart).toISOString()).toBe("2026-01-06T06:30:00.000Z"); // 15:30 JST
    expect(cal.nextOpen(afternoonStart).toISOString()).toBe("2026-01-07T00:00:00.000Z"); // next day 09:00 JST
  });

  it("truncates regular and breaks on early close and honors EarlyClose.afterHours", () => {
    // 2026-01-02: early close 12:00 (inside break 11:30-12:30), afterHours 12:00-13:00
    expect(cal.getSessionStatus(new Date("2026-01-02T02:29:00Z"))).toBe("regular"); // 11:29 JST
    expect(cal.getSessionStatus(new Date("2026-01-02T02:30:00Z"))).toBe("closed"); // 11:30 JST (no afternoon resume)
    expect(cal.getSessionStatus(new Date("2026-01-02T03:00:00Z"))).toBe("after-hours"); // 12:00 JST
    expect(cal.isOpen(new Date("2026-01-02T03:00:00Z"), { includeExtended: true })).toBe(true);
    expect(cal.getSessionStatus(new Date("2026-01-02T04:00:00Z"))).toBe("closed"); // 13:00 JST
    expect(cal.getSessionStatus(new Date("2026-01-02T06:30:00Z"))).toBe("closed"); // normal 15:30 after-hours suppressed

    // 2026-01-05: early close 11:00 (before break), no afterHours override
    expect(cal.getSessionStatus(new Date("2026-01-05T01:59:00Z"))).toBe("regular"); // 10:59 JST
    expect(cal.getSessionStatus(new Date("2026-01-05T02:00:00Z"))).toBe("closed"); // 11:00 JST
    expect(cal.getSessionStatus(new Date("2026-01-05T06:30:00Z"))).toBe("closed"); // normal 15:30 after-hours suppressed
  });

  it("supports passing ExchangeSpec directly to calendar functions", () => {
    const t = new Date("2026-01-06T02:30:00Z");
    expect(getSessionStatus(BASE_SPLIT_SPEC, t)).toBe("break");
    expect(isOpen(BASE_SPLIT_SPEC, t)).toBe(false);
    expect(isTradingDay(BASE_SPLIT_SPEC, t)).toBe(true);
    expect(nextOpen(BASE_SPLIT_SPEC, t).toISOString()).toBe("2026-01-06T03:30:00.000Z");
    expect(nextClose(BASE_SPLIT_SPEC, t).toISOString()).toBe("2026-01-06T06:30:00.000Z");
  });
});

describe("XCME continuous session intervals and invariants", () => {
  it("does not falsely reopen on Christmas Eve 17:00 CT", () => {
    // 2026-12-24 (Thu, CST = UTC-6): early close 12:15 CT (18:15Z), Fri 2026-12-25 is holiday
    expect(getSessionStatus("XCME", new Date("2026-12-24T18:14:00Z"))).toBe("regular");
    expect(getSessionStatus("XCME", new Date("2026-12-24T18:15:00Z"))).toBe("closed");
    expect(getSessionStatus("XCME", new Date("2026-12-24T22:30:00Z"))).toBe("closed"); // 16:30 CT, not maintenance
    expect(getSessionStatus("XCME", new Date("2026-12-24T23:00:00Z"))).toBe("closed"); // 17:00 CT, no false reopen
    expect(getSessionStatus("XCME", new Date("2026-12-25T15:00:00Z"))).toBe("closed");
    expect(getSessionStatus("XCME", new Date("2026-12-27T23:00:00Z"))).toBe("regular"); // Sun 17:00 CT reopen

    const closedAt = new Date("2026-12-24T22:30:00Z");
    const open = nextOpen("XCME", closedAt);
    const close = nextClose("XCME", closedAt);
    expect(open.toISOString()).toBe("2026-12-27T23:00:00.000Z");
    expect(close.toISOString()).toBe("2026-12-28T22:00:00.000Z");
    expect(open.getTime()).toBeLessThanOrEqual(close.getTime());
  });

  it("does not have a Good-Friday-eve false regular session", () => {
    // 2026-04-02 (Thu, CDT = UTC-5): normal close 16:00 CT (21:00Z), Fri 2026-04-03 is Good Friday
    expect(getSessionStatus("XCME", new Date("2026-04-02T20:59:00Z"))).toBe("regular");
    expect(getSessionStatus("XCME", new Date("2026-04-02T21:30:00Z"))).toBe("closed"); // 16:30 CT, no reopen tonight
    expect(getSessionStatus("XCME", new Date("2026-04-02T22:00:00Z"))).toBe("closed"); // 17:00 CT, no false session
    expect(getSessionStatus("XCME", new Date("2026-04-03T15:00:00Z"))).toBe("closed");

    const eve = new Date("2026-04-02T22:30:00Z");
    const open = nextOpen("XCME", eve);
    const close = nextClose("XCME", eve);
    expect(open.toISOString()).toBe("2026-04-05T22:00:00.000Z"); // Sun 17:00 CDT
    expect(close.toISOString()).toBe("2026-04-06T21:00:00.000Z"); // Mon 16:00 CDT
    expect(open.getTime()).toBeLessThanOrEqual(close.getTime());
  });

  it("finds post-holiday evening reopen on New Year's Day", () => {
    // 2026-01-01 (Thu, CST = UTC-6) is holiday; Fri 2026-01-02 is trading day
    expect(getSessionStatus("XCME", new Date("2025-12-31T22:30:00Z"))).toBe("closed"); // Wed 16:30 CT
    expect(getSessionStatus("XCME", new Date("2026-01-01T22:30:00Z"))).toBe("closed"); // Thu 16:30 CT (holiday)
    expect(getSessionStatus("XCME", new Date("2026-01-01T23:00:00Z"))).toBe("regular"); // Thu 17:00 CT reopen

    const wedEvening = new Date("2025-12-31T23:30:00Z");
    expect(nextOpen("XCME", wedEvening).toISOString()).toBe("2026-01-01T23:00:00.000Z");
    expect(nextClose("XCME", wedEvening).toISOString()).toBe("2026-01-02T22:00:00.000Z");
  });

  it("maintains nextOpen <= nextClose whenever closed or in maintenance across holiday week", () => {
    const start = Date.parse("2026-12-23T00:00:00Z");
    const end = Date.parse("2026-12-29T00:00:00Z");
    for (let ms = start; ms <= end; ms += 30 * 60_000) {
      const d = new Date(ms);
      const status = getSessionStatus("XCME", d);
      const open = nextOpen("XCME", d);
      const close = nextClose("XCME", d);
      expect(open.getTime()).toBeGreaterThan(ms);
      expect(close.getTime()).toBeGreaterThan(ms);
      if (status !== "regular") {
        expect(open.getTime()).toBeLessThanOrEqual(close.getTime());
      }
    }
  });

  it("uses Mon-Fri trade dates for isTradingDay and tradingDaysBetween (Sunday is not a trading day)", () => {
    expect(isTradingDay("XCME", new Date("2026-01-04T23:30:00Z"))).toBe(false); // Sunday evening CT
    expect(isTradingDay("XCME", new Date("2026-01-05T15:00:00Z"))).toBe(true); // Monday CT
    const days = tradingDaysBetween(
      "XCME",
      new Date("2026-01-01T12:00:00Z"),
      new Date("2026-01-05T12:00:00Z"),
    );
    expect(days).toEqual(["2026-01-02", "2026-01-05"]);
  });

  it("handles reversed tradingDaysBetween ranges", () => {
    expect(
      tradingDaysBetween(
        "XNYS",
        new Date("2026-01-10T12:00:00Z"),
        new Date("2026-01-05T12:00:00Z"),
      ),
    ).toEqual([]);
  });
});

describe("validateExchangeSpec and defineExchange", () => {
  it("rejects impossible dates, invalid weekdays, empty name, bad URLs, and ordering errors", () => {
    const bad: ExchangeSpec = {
      mic: "BAD!",
      name: "   ",
      country: "us",
      timezone: "America/New_York",
      assetClass: "equities",
      weekdays: [1, 1, 7],
      sourceUrl: "ftp://example.com",
      calendarThrough: "2026-02-30",
      preMarket: { start: "09:00", end: "10:00" },
      regular: { start: "09:30", end: "16:00" },
      breaks: [
        { start: "12:00", end: "13:00" },
        { start: "12:30", end: "13:30" },
      ],
      afterHours: { start: "15:30", end: "18:00" },
      continuous: {
        sundayOpen: "17:00",
        fridayClose: "16:30",
        maintenanceBreak: { start: "16:00", end: "15:00" },
      },
      holidays: {
        "2026-02-29": "Impossible leap day",
        "2026-12-25": "Christmas",
      },
      earlyCloses: {
        "2026-12-25": {
          close: "17:00",
          reason: "Overlaps holiday and outside regular",
          afterHours: { start: "16:00", end: "15:00" },
        },
      },
    };

    const errors = validateExchangeSpec(bad);
    expect(errors.length).toBeGreaterThanOrEqual(10);
    expect(errors.some((e) => e.includes("MIC"))).toBe(true);
    expect(errors.some((e) => e.includes("name"))).toBe(true);
    expect(errors.some((e) => e.includes("country"))).toBe(true);
    expect(errors.some((e) => e.includes("weekday"))).toBe(true);
    expect(errors.some((e) => e.includes("sourceUrl"))).toBe(true);
    expect(errors.some((e) => e.includes("calendarThrough"))).toBe(true);
    expect(errors.some((e) => e.includes("preMarket"))).toBe(true);
    expect(errors.some((e) => e.includes("Break"))).toBe(true);
    expect(errors.some((e) => e.includes("afterHours"))).toBe(true);
    expect(errors.some((e) => e.includes("maintenanceBreak"))).toBe(true);
    expect(errors.some((e) => e.includes("fridayClose"))).toBe(true);
    expect(errors.some((e) => e.includes("2026-02-29"))).toBe(true);
    expect(errors.some((e) => e.includes("overlaps a holiday"))).toBe(true);
  });

  it("deep-freezes nested objects, arrays, and records in defineExchange", () => {
    const spec = defineExchange({
      ...BASE_SPLIT_SPEC,
      weekdays: [...BASE_SPLIT_SPEC.weekdays],
      regular: { ...BASE_SPLIT_SPEC.regular },
      breaks: BASE_SPLIT_SPEC.breaks?.map((b) => ({ ...b })),
      holidays: { ...BASE_SPLIT_SPEC.holidays },
      earlyCloses: {
        "2026-01-02": {
          close: "12:00",
          reason: "Test",
          afterHours: { start: "12:00", end: "13:00" },
        },
      },
    });

    expect(Object.isFrozen(spec)).toBe(true);
    expect(Object.isFrozen(spec.weekdays)).toBe(true);
    expect(Object.isFrozen(spec.regular)).toBe(true);
    expect(Object.isFrozen(spec.breaks)).toBe(true);
    expect(Object.isFrozen(spec.breaks?.[0])).toBe(true);
    expect(Object.isFrozen(spec.holidays)).toBe(true);
    expect(Object.isFrozen(spec.earlyCloses)).toBe(true);
    expect(Object.isFrozen(spec.earlyCloses?.["2026-01-02"])).toBe(true);
    expect(Object.isFrozen(spec.earlyCloses?.["2026-01-02"]?.afterHours)).toBe(true);
  });

  it("does not share nested object identity between XNAS and XNYS", () => {
    expect(XNAS.weekdays).not.toBe(XNYS.weekdays);
    expect(XNAS.regular).not.toBe(XNYS.regular);
    // XNYS is core-only; XNAS defines overnight, preMarket, and afterHours independently.
    expect(XNYS.preMarket).toBeUndefined();
    expect(XNYS.afterHours).toBeUndefined();
    expect(XNAS.overnight).toBeDefined();
    expect(XNAS.preMarket).toBeDefined();
    expect(XNAS.afterHours).toBeDefined();
    expect(XNAS.holidays).not.toBe(XNYS.holidays);
    expect(XNAS.earlyCloses).not.toBe(XNYS.earlyCloses);
    expect(XNAS.holidays).toEqual(XNYS.holidays);
  });
});

describe("Overnight sessions (23/5 Nasdaq-style)", () => {
  const OVERNIGHT_SPEC: ExchangeSpec = {
    mic: "T235",
    name: "Test 23/5 Exchange",
    country: "US",
    timezone: "America/New_York",
    assetClass: "equities",
    weekdays: [1, 2, 3, 4, 5],
    overnight: { start: "21:00", end: "03:55" },
    preMarket: { start: "04:00", end: "09:30" },
    regular: { start: "09:30", end: "16:00" },
    afterHours: { start: "16:00", end: "20:00" },
    holidays: {
      "2026-01-19": "MLK Day (Monday)",
      "2026-01-22": "Midweek Holiday (Thursday)",
    },
    earlyCloses: {
      "2026-01-16": { close: "13:00", reason: "Early close test" },
    },
  };

  const cal = createCalendar(OVERNIGHT_SPEC);

  it("passes validation with 03:55-04:00 gap between overnight and preMarket", () => {
    expect(validateExchangeSpec(OVERNIGHT_SPEC)).toEqual([]);
  });

  it("starts Sunday evening for a normal Monday and closes during 03:55-04:00 gap", () => {
    // 2026-01-04 (Sun, EST = UTC-5) -> 2026-01-05 (Mon)
    expect(cal.getSessionStatus(new Date("2026-01-05T01:59:00Z"))).toBe("closed"); // Sun 20:59 EST
    const sun2100 = new Date("2026-01-05T02:00:00Z"); // Sun 21:00 EST
    expect(cal.getSessionStatus(sun2100)).toBe("overnight");
    expect(cal.isOpen(sun2100)).toBe(false);
    expect(cal.isOpen(sun2100, { includeExtended: true })).toBe(true);
    expect(cal.isTradingDay(sun2100)).toBe(false); // Sunday is not a trade date

    // Early morning Monday
    expect(cal.getSessionStatus(new Date("2026-01-05T08:54:00Z"))).toBe("overnight"); // Mon 03:54 EST
    expect(cal.getSessionStatus(new Date("2026-01-05T08:55:00Z"))).toBe("closed"); // Mon 03:55 EST (gap)
    expect(cal.isOpen(new Date("2026-01-05T08:55:00Z"), { includeExtended: true })).toBe(false);
    expect(cal.getSessionStatus(new Date("2026-01-05T09:00:00Z"))).toBe("pre-market"); // Mon 04:00 EST
    expect(cal.getSessionStatus(new Date("2026-01-05T14:30:00Z"))).toBe("regular"); // Mon 09:30 EST
  });

  it("does not start Sunday evening when Monday is a holiday, but starts Monday evening for Tuesday", () => {
    // Monday 2026-01-19 is holiday
    expect(cal.getSessionStatus(new Date("2026-01-19T02:00:00Z"))).toBe("closed"); // Sun 21:00 EST
    expect(cal.getSessionStatus(new Date("2026-01-19T06:00:00Z"))).toBe("closed"); // Mon 01:00 EST
    // Holiday evening (Mon 2026-01-19 21:00 EST = 2026-01-20T02:00Z) starts for Tuesday
    expect(cal.getSessionStatus(new Date("2026-01-20T01:59:00Z"))).toBe("closed"); // Mon 20:59 EST
    expect(cal.getSessionStatus(new Date("2026-01-20T02:00:00Z"))).toBe("overnight"); // Mon 21:00 EST
  });

  it("does not start on holiday eve, but starts on midweek holiday evening", () => {
    // Wed 2026-01-21 evening (Thu 2026-01-22 is holiday) -> must NOT start
    expect(cal.getSessionStatus(new Date("2026-01-22T02:00:00Z"))).toBe("closed"); // Wed 21:00 EST
    // Thu 2026-01-22 evening (Fri 2026-01-23 is trading day) -> MUST start
    expect(cal.getSessionStatus(new Date("2026-01-23T02:00:00Z"))).toBe("overnight"); // Thu 21:00 EST
  });

  it("does not start Friday evening unless Saturday is a trading weekday", () => {
    // Fri 2026-01-09 21:00 EST = 2026-01-10T02:00Z
    const friEvening = new Date("2026-01-10T02:00:00Z");
    expect(cal.getSessionStatus(friEvening)).toBe("closed");

    const satCal = createCalendar({
      ...OVERNIGHT_SPEC,
      weekdays: [1, 2, 3, 4, 5, 6],
    });
    expect(satCal.getSessionStatus(friEvening)).toBe("overnight");
  });

  it("computes strictly-after nextOpen and consistent nextClose during overnight", () => {
    const sun2200 = new Date("2026-01-05T03:00:00Z"); // Sun 22:00 EST -> Mon 2026-01-05
    expect(cal.getSessionStatus(sun2200)).toBe("overnight");
    expect(cal.nextOpen(sun2200).toISOString()).toBe("2026-01-05T14:30:00.000Z"); // Mon 09:30 EST
    expect(cal.nextClose(sun2200).toISOString()).toBe("2026-01-05T21:00:00.000Z"); // Mon 16:00 EST

    const mon0200 = new Date("2026-01-05T07:00:00Z"); // Mon 02:00 EST
    expect(cal.getSessionStatus(mon0200)).toBe("overnight");
    expect(cal.nextOpen(mon0200).toISOString()).toBe("2026-01-05T14:30:00.000Z"); // Mon 09:30 EST
    expect(cal.nextClose(mon0200).toISOString()).toBe("2026-01-05T21:00:00.000Z"); // Mon 16:00 EST

    // Thu evening before early-close Friday (2026-01-16 closes 13:00 EST = 18:00Z)
    const thu2200 = new Date("2026-01-16T03:00:00Z"); // Thu 22:00 EST
    expect(cal.getSessionStatus(thu2200)).toBe("overnight");
    expect(cal.nextOpen(thu2200).toISOString()).toBe("2026-01-16T14:30:00.000Z"); // Fri 09:30 EST
    expect(cal.nextClose(thu2200).toISOString()).toBe("2026-01-16T18:00:00.000Z"); // Fri 13:00 EST
  });
});

describe("Date and seasonal session overrides", () => {
  const OVERRIDE_SPEC: ExchangeSpec = {
    mic: "TB3S",
    name: "Test B3 Seasonal Exchange",
    country: "BR",
    timezone: "America/Sao_Paulo", // UTC-3 year-round
    assetClass: "equities",
    weekdays: [1, 2, 3, 4, 5],
    preMarket: { start: "09:45", end: "10:00" },
    regular: { start: "10:00", end: "17:00" },
    afterHours: { start: "17:30", end: "18:00" },
    holidays: {},
    seasonalSessions: [
      {
        from: "2026-01-01",
        to: "2026-03-06",
        regular: { start: "10:00", end: "18:00" },
        afterHours: null,
      },
    ],
    sessionOverrides: {
      "2026-02-18": {
        regular: { start: "13:00", end: "18:00" },
        preMarket: null,
      },
    },
    earlyCloses: {
      "2026-02-20": {
        close: "15:00",
        reason: "Seasonal early close test",
        afterHours: { start: "15:15", end: "15:45" },
      },
    },
  };

  const cal = createCalendar(OVERRIDE_SPEC);

  it("passes validation for valid seasonal and single-date overrides", () => {
    expect(validateExchangeSpec(OVERRIDE_SPEC)).toEqual([]);
  });

  it("applies seasonal hours and null afterHours override", () => {
    // 2026-01-05 (Mon) inside seasonal range: regular 10:00-18:00 BRT (13:00-21:00Z), afterHours null
    expect(cal.getSessionStatus(new Date("2026-01-05T12:45:00Z"))).toBe("pre-market"); // 09:45 BRT (base)
    expect(cal.getSessionStatus(new Date("2026-01-05T20:30:00Z"))).toBe("regular"); // 17:30 BRT (seasonal)
    expect(cal.getSessionStatus(new Date("2026-01-05T21:00:00Z"))).toBe("closed"); // 18:00 BRT (afterHours removed)
    expect(cal.nextClose(new Date("2026-01-05T15:00:00Z")).toISOString()).toBe(
      "2026-01-05T21:00:00.000Z",
    );

    // 2026-03-09 (Mon) outside seasonal range: reverts to base 10:00-17:00 BRT, afterHours 17:30-18:00
    expect(cal.getSessionStatus(new Date("2026-03-09T20:00:00Z"))).toBe("closed"); // 17:00 BRT
    expect(cal.getSessionStatus(new Date("2026-03-09T20:30:00Z"))).toBe("after-hours"); // 17:30 BRT
  });

  it("gives single-date sessionOverrides precedence over seasonalSessions", () => {
    // 2026-02-18 (Ash Wednesday): regular 13:00-18:00 BRT (16:00-21:00Z), preMarket null, inherits seasonal afterHours null
    expect(cal.getSessionStatus(new Date("2026-02-18T12:50:00Z"))).toBe("closed"); // 09:50 BRT (preMarket removed)
    expect(cal.getSessionStatus(new Date("2026-02-18T14:00:00Z"))).toBe("closed"); // 11:00 BRT (before late open)
    expect(cal.nextOpen(new Date("2026-02-18T12:00:00Z")).toISOString()).toBe(
      "2026-02-18T16:00:00.000Z",
    ); // 13:00 BRT
    expect(cal.getSessionStatus(new Date("2026-02-18T16:00:00Z"))).toBe("regular"); // 13:00 BRT
    expect(cal.getSessionStatus(new Date("2026-02-18T20:30:00Z"))).toBe("regular"); // 17:30 BRT
    expect(cal.getSessionStatus(new Date("2026-02-18T21:00:00Z"))).toBe("closed"); // 18:00 BRT (inherits seasonal null afterHours)
  });

  it("truncates seasonal regular on early close and honors EarlyClose.afterHours", () => {
    // 2026-02-20: early close 15:00 BRT (18:00Z), afterHours 15:15-15:45 BRT (18:15-18:45Z)
    expect(cal.getSessionStatus(new Date("2026-02-20T17:59:00Z"))).toBe("regular");
    expect(cal.getSessionStatus(new Date("2026-02-20T18:00:00Z"))).toBe("closed");
    expect(cal.getSessionStatus(new Date("2026-02-20T18:15:00Z"))).toBe("after-hours");
    expect(cal.isOpen(new Date("2026-02-20T18:15:00Z"), { includeExtended: true })).toBe(true);
    expect(cal.getSessionStatus(new Date("2026-02-20T18:45:00Z"))).toBe("closed");
  });
});

describe("Validation for overnight, seasonalSessions, and sessionOverrides", () => {
  it("rejects equal overnight times and overlaps with preMarket/afterHours", () => {
    const equalOvernight: ExchangeSpec = {
      ...BASE_SPLIT_SPEC,
      overnight: { start: "21:00", end: "21:00" },
    };
    expect(validateExchangeSpec(equalOvernight).some((e) => e.includes("equal"))).toBe(true);

    const overlapPre: ExchangeSpec = {
      mic: "TOVL",
      name: "Overlap Test",
      country: "US",
      timezone: "America/New_York",
      assetClass: "equities",
      weekdays: [1, 2, 3, 4, 5],
      overnight: { start: "20:00", end: "04:05" },
      preMarket: { start: "04:00", end: "09:30" },
      regular: { start: "09:30", end: "16:00" },
      afterHours: { start: "16:00", end: "20:30" },
      holidays: {},
    };
    const errors = validateExchangeSpec(overlapPre);
    expect(errors.some((e) => e.includes("preMarket"))).toBe(true);
    expect(errors.some((e) => e.includes("afterHours"))).toBe(true);
  });

  it("rejects invalid dates, reversed ranges, overlaps, and bad override windows", () => {
    const bad: ExchangeSpec = {
      mic: "TBAD",
      name: "Bad Overrides Test",
      country: "BR",
      timezone: "America/Sao_Paulo",
      assetClass: "equities",
      weekdays: [1, 2, 3, 4, 5],
      regular: { start: "10:00", end: "17:00" },
      holidays: {},
      seasonalSessions: [
        {
          from: "2026-02-29",
          to: "2026-03-10",
        },
        {
          from: "2026-05-10",
          to: "2026-05-01",
        },
        {
          from: "2026-06-01",
          to: "2026-06-15",
          breaks: [{ start: "09:30", end: "10:30" }],
        },
        {
          from: "2026-06-15",
          to: "2026-06-30",
        },
      ],
      sessionOverrides: {
        "2026-13-01": {
          regular: { start: "18:00", end: "12:00" },
        },
      },
    };
    const errors = validateExchangeSpec(bad);
    expect(errors.some((e) => e.includes("2026-02-29"))).toBe(true);
    expect(errors.some((e) => e.includes("on or before"))).toBe(true);
    expect(errors.some((e) => e.includes("Overlapping seasonalSessions"))).toBe(true);
    expect(errors.some((e) => e.includes("Break"))).toBe(true);
    expect(errors.some((e) => e.includes("2026-13-01"))).toBe(true);
    expect(errors.some((e) => e.includes("regular ordering"))).toBe(true);
  });

  it("supports SessionOverride.open true (weekend/holiday) and false (forced closure)", () => {
    const specialSpec: ExchangeSpec = {
      mic: "TSPC",
      name: "Special Session Test",
      country: "IN",
      timezone: "Asia/Kolkata",
      assetClass: "equities",
      weekdays: [1, 2, 3, 4, 5],
      preMarket: { start: "09:00", end: "09:15" },
      regular: { start: "09:15", end: "15:30" },
      afterHours: { start: "15:50", end: "16:00" },
      holidays: {
        "2026-11-09": "Holiday Override Test",
      },
      sessionOverrides: {
        // Sunday special session
        "2026-11-08": {
          open: true,
          regular: { start: "14:20", end: "15:30" },
          preMarket: null,
          afterHours: null,
        },
        // Holiday forced open
        "2026-11-09": {
          open: true,
          regular: { start: "10:00", end: "12:00" },
          preMarket: null,
          afterHours: null,
        },
        // Normal Tuesday forced closed
        "2026-11-10": {
          open: false,
        },
      },
    };

    expect(validateExchangeSpec(specialSpec)).toEqual([]);
    const cal = createCalendar(specialSpec);

    // Sunday 2026-11-08: 14:20 IST = 08:50Z, 15:30 IST = 10:00Z
    expect(cal.isTradingDay(new Date("2026-11-08T09:00:00Z"))).toBe(true);
    expect(cal.getSessionStatus(new Date("2026-11-08T09:00:00Z"))).toBe("regular");
    expect(cal.getSessionStatus(new Date("2026-11-08T08:45:00Z"))).toBe("closed");
    expect(cal.nextOpen(new Date("2026-11-08T00:00:00Z")).toISOString()).toBe(
      "2026-11-08T08:50:00.000Z",
    );
    expect(cal.nextClose(new Date("2026-11-08T09:00:00Z")).toISOString()).toBe(
      "2026-11-08T10:00:00.000Z",
    );

    // Holiday Monday 2026-11-09 forced open 10:00-12:00 IST (04:30Z-06:30Z)
    expect(cal.isTradingDay(new Date("2026-11-09T05:00:00Z"))).toBe(true);
    expect(cal.getSessionStatus(new Date("2026-11-09T05:00:00Z"))).toBe("regular");

    // Normal Tuesday 2026-11-10 forced closed
    expect(cal.isTradingDay(new Date("2026-11-10T05:00:00Z"))).toBe(false);
    expect(cal.getSessionStatus(new Date("2026-11-10T05:00:00Z"))).toBe("closed");
    expect(cal.nextOpen(new Date("2026-11-09T07:00:00Z")).toISOString()).toBe(
      "2026-11-11T03:45:00.000Z",
    );

    // tradingDaysBetween reflects overrides
    expect(
      cal.tradingDaysBetween(new Date("2026-11-07T00:00:00Z"), new Date("2026-11-11T12:00:00Z")),
    ).toEqual(["2026-11-08", "2026-11-09", "2026-11-11"]);

    // Rejects non-boolean open flag
    const invalidOpen: ExchangeSpec = {
      ...specialSpec,
      sessionOverrides: {
        "2026-11-08": { open: "yes" as unknown as boolean },
      },
    };
    expect(validateExchangeSpec(invalidOpen).some((e) => e.includes("Invalid open flag"))).toBe(
      true,
    );
  });
});
