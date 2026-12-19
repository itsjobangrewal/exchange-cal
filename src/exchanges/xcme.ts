import { defineExchange } from "../core/validate.js";

export const XCME = defineExchange({
  mic: "XCME",
  name: "CME Globex (Equity Index Futures)",
  country: "US",
  timezone: "America/Chicago",
  assetClass: "futures",
  weekdays: [0, 1, 2, 3, 4, 5],
  // Note: 08:30-15:15 CT is the equity index settlement window, not the Globex continuous session.
  regular: { start: "08:30", end: "15:15" },
  sourceUrl: "https://www.cmegroup.com/trading-hours.html",
  calendarThrough: "2028-12-31",
  continuous: {
    sundayOpen: "17:00",
    fridayClose: "16:00",
    maintenanceBreak: { start: "16:00", end: "17:00" },
  },
  // Full-day closures only (New Year's Day, Good Friday, Christmas observed).
  // Federal-holiday midday halts (12:00 CT, reopen 17:00 CT) and early closes are in earlyCloses.
  holidays: {
    "2025-01-01": "New Year's Day",
    "2025-04-18": "Good Friday",
    "2025-12-25": "Christmas Day",
    "2026-01-01": "New Year's Day",
    "2026-04-03": "Good Friday",
    "2026-12-25": "Christmas Day",
    "2027-01-01": "New Year's Day",
    "2027-03-26": "Good Friday",
    "2027-12-24": "Christmas Day (Observed)",
    // 2028 projected (not yet officially published by CME)
    "2028-04-14": "Good Friday",
    "2028-12-25": "Christmas Day",
  },
  earlyCloses: {
    "2025-07-03": { close: "12:15", reason: "Independence Day Eve" },
    "2025-11-27": { close: "12:00", reason: "Thanksgiving Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2025-11-28": { close: "12:15", reason: "Day after Thanksgiving" },
    "2025-12-24": { close: "12:15", reason: "Christmas Eve" },
    // 2026 federal-holiday halts and early closes (Dec 31 regular/no evening)
    "2026-01-19": {
      close: "12:00",
      reason: "Martin Luther King, Jr. Day (halt 12:00 CT, reopen 17:00 CT)",
    },
    "2026-02-16": { close: "12:00", reason: "Presidents' Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2026-05-25": { close: "12:00", reason: "Memorial Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2026-06-19": { close: "12:00", reason: "Juneteenth National Independence Day (no reopen)" },
    "2026-07-03": { close: "12:00", reason: "Independence Day (Observed, no reopen)" },
    "2026-09-07": { close: "12:00", reason: "Labor Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2026-11-26": { close: "12:00", reason: "Thanksgiving Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2026-11-27": { close: "12:15", reason: "Day after Thanksgiving" },
    "2026-12-24": { close: "12:15", reason: "Christmas Eve (no reopen)" },
    // 2027 published/provisional (Dec 31 regular)
    "2027-01-18": {
      close: "12:00",
      reason: "Martin Luther King, Jr. Day (halt 12:00 CT, reopen 17:00 CT)",
    },
    "2027-02-15": { close: "12:00", reason: "Presidents' Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2027-05-31": { close: "12:00", reason: "Memorial Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2027-06-18": {
      close: "12:00",
      reason: "Juneteenth National Independence Day (Observed, no reopen)",
    },
    "2027-07-05": {
      close: "12:00",
      reason: "Independence Day (Observed, halt 12:00 CT, reopen 17:00 CT)",
    },
    "2027-09-06": { close: "12:00", reason: "Labor Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2027-11-25": { close: "12:00", reason: "Thanksgiving Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2027-11-26": { close: "12:15", reason: "Day after Thanksgiving (no reopen)" },
    // 2028 projected (not yet officially published by CME)
    "2028-01-17": {
      close: "12:00",
      reason: "Martin Luther King, Jr. Day (halt 12:00 CT, reopen 17:00 CT)",
    },
    "2028-02-21": { close: "12:00", reason: "Presidents' Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2028-05-29": { close: "12:00", reason: "Memorial Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2028-06-19": {
      close: "12:00",
      reason: "Juneteenth National Independence Day (halt 12:00 CT, reopen 17:00 CT)",
    },
    "2028-07-03": { close: "12:15", reason: "Independence Day Eve (presumed reopen)" },
    "2028-07-04": { close: "12:00", reason: "Independence Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2028-09-04": { close: "12:00", reason: "Labor Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2028-11-23": { close: "12:00", reason: "Thanksgiving Day (halt 12:00 CT, reopen 17:00 CT)" },
    "2028-11-24": { close: "12:15", reason: "Day after Thanksgiving (no reopen)" },
  },
});
