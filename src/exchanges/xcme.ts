import { defineExchange } from "../core/validate.js";

export const XCME = defineExchange({
  mic: "XCME",
  name: "CME Globex (Equity Index Futures)",
  country: "US",
  timezone: "America/Chicago",
  assetClass: "futures",
  weekdays: [0, 1, 2, 3, 4, 5],
  regular: { start: "08:30", end: "15:15" },
  continuous: {
    sundayOpen: "17:00",
    fridayClose: "16:00",
    maintenanceBreak: { start: "16:00", end: "17:00" },
  },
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
  },
  earlyCloses: {
    "2025-07-03": { close: "12:15", reason: "Independence Day Eve" },
    "2025-11-27": { close: "12:00", reason: "Thanksgiving Day" },
    "2025-11-28": { close: "12:15", reason: "Day after Thanksgiving" },
    "2025-12-24": { close: "12:15", reason: "Christmas Eve" },
    "2026-07-03": { close: "12:00", reason: "Independence Day (Observed)" },
    "2026-11-26": { close: "12:00", reason: "Thanksgiving Day" },
    "2026-11-27": { close: "12:15", reason: "Day after Thanksgiving" },
    "2026-12-24": { close: "12:15", reason: "Christmas Eve" },
  },
});
