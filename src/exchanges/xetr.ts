import { defineExchange } from "../core/validate.js";

export const XETR = defineExchange({
  mic: "XETR",
  name: "Deutsche Boerse Xetra",
  country: "DE",
  timezone: "Europe/Berlin",
  assetClass: "equities",
  weekdays: [1, 2, 3, 4, 5],
  regular: { start: "09:00", end: "17:30" },
  sourceUrl:
    "https://www.cashmarket.deutsche-boerse.com/cash-en/Trading-Calendar-and-Trading-Hours-4302118",
  calendarThrough: "2028-12-31",
  // Note: 2026-12-30 final trading day early close time is unverified and omitted;
  // 2027-12-30 may similarly deviate. Ascension, Whit Monday, and Corpus Christi are trading days.
  holidays: {
    "2025-01-01": "New Year's Day",
    "2025-04-18": "Good Friday",
    "2025-04-21": "Easter Monday",
    "2025-05-01": "Labour Day",
    "2025-12-24": "Christmas Eve",
    "2025-12-25": "Christmas Day",
    "2025-12-26": "Boxing Day",
    "2025-12-31": "New Year's Eve",
    "2026-01-01": "New Year's Day",
    "2026-04-03": "Good Friday",
    "2026-04-06": "Easter Monday",
    "2026-05-01": "Labour Day",
    "2026-12-24": "Christmas Eve",
    "2026-12-25": "Christmas Day",
    "2026-12-31": "New Year's Eve",
    "2027-01-01": "New Year's Day",
    "2027-03-26": "Good Friday",
    "2027-03-29": "Easter Monday",
    "2027-12-24": "Christmas Eve",
    "2027-12-31": "New Year's Eve",
    // Official Deutsche Boerse calendar published through 2032
    "2028-04-14": "Good Friday",
    "2028-04-17": "Easter Monday",
    "2028-05-01": "Labour Day",
    "2028-12-25": "Christmas Day",
    "2028-12-26": "Boxing Day",
  },
});
