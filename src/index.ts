import type { EXCHANGES } from "./exchanges/index.js";

export {
  getExchange,
  getSessionStatus,
  isEarlyClose,
  isHoliday,
  isOpen,
  isTradingDay,
  listExchanges,
  nextClose,
  nextOpen,
  tradingDaysBetween,
} from "./core/calendar.js";

export { createCalendar } from "./core/create-calendar.js";

export type {
  AssetClass,
  EarlyClose,
  ExchangeSpec,
  IsOpenOptions,
  LocalDateTimeParts,
  SeasonalSession,
  SessionOverride,
  SessionStatus,
  SessionWindow,
} from "./core/types.js";

export { defineExchange, validateExchangeSpec } from "./core/validate.js";

export {
  BVMF,
  EXCHANGES,
  XASX,
  XBOM,
  XCME,
  XETR,
  XHKG,
  XJSE,
  XKRX,
  XLON,
  XNAS,
  XNSE,
  XNYS,
  XPAR,
  XSES,
  XSHG,
  XSWX,
  XTKS,
  XTSE,
} from "./exchanges/index.js";

export type BuiltInMic = keyof typeof EXCHANGES;
