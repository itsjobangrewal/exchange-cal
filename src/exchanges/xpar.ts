import { defineExchange } from "../core/validate.js";

export const XPAR = defineExchange({
  mic: "XPAR",
  name: "Euronext Paris",
  country: "FR",
  timezone: "Europe/Paris",
  assetClass: "equities",
  weekdays: [1, 2, 3, 4, 5],
  // Pre-open call auction phase 07:30-09:00 CET/CEST.
  preMarket: { start: "07:30", end: "09:00" },
  regular: { start: "09:00", end: "17:30" },
  sourceUrl: "https://www.euronext.com/en/trading/trading-hours-holidays",
  calendarThrough: "2028-12-31",
  holidays: {
    "2025-01-01": "New Year's Day",
    "2025-04-18": "Good Friday",
    "2025-04-21": "Easter Monday",
    "2025-05-01": "Labour Day",
    "2025-12-25": "Christmas Day",
    "2025-12-26": "Boxing Day",
    "2026-01-01": "New Year's Day",
    "2026-04-03": "Good Friday",
    "2026-04-06": "Easter Monday",
    "2026-05-01": "Labour Day",
    "2026-12-25": "Christmas Day",
    "2027-01-01": "New Year's Day",
    "2027-03-26": "Good Friday",
    "2027-03-29": "Easter Monday",
    // 2028 provisional (rule-derived; official Euronext calendar not yet published)
    "2028-04-14": "Good Friday",
    "2028-04-17": "Easter Monday",
    "2028-05-01": "Labour Day",
    "2028-12-25": "Christmas Day",
    "2028-12-26": "Boxing Day",
  },
  earlyCloses: {
    "2025-12-24": { close: "14:05", reason: "Christmas Eve" },
    "2025-12-31": { close: "14:05", reason: "New Year's Eve" },
    "2026-12-24": { close: "14:05", reason: "Christmas Eve" },
    "2026-12-31": { close: "14:05", reason: "New Year's Eve" },
    // 2027 half-days follow historical pattern; official appendix XLSX pending
    "2027-12-24": { close: "14:05", reason: "Christmas Eve" },
    "2027-12-31": { close: "14:05", reason: "New Year's Eve" },
  },
});
