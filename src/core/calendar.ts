import { EXCHANGES } from "../exchanges/index.js";
import {
  addDaysToDateStr,
  getLocalParts,
  localDateTimeToUtc,
  parseTimeToMinutes,
  weekdayOfDateStr,
} from "./timezone.js";
import type { ExchangeSpec, IsOpenOptions, SessionStatus } from "./types.js";

export function getExchange(mic: string): ExchangeSpec {
  const key = mic.toUpperCase();
  const spec = EXCHANGES[key];
  if (!spec) {
    throw new Error(
      `Unknown exchange MIC "${mic}". Supported: ${Object.keys(EXCHANGES).join(", ")}`,
    );
  }
  return spec;
}

export function listExchanges(): ExchangeSpec[] {
  return Object.values(EXCHANGES);
}

export function isHoliday(mic: string, date: Date = new Date()): boolean {
  const spec = getExchange(mic);
  const { dateStr } = getLocalParts(date, spec.timezone);
  return Object.prototype.hasOwnProperty.call(spec.holidays, dateStr);
}

export function isEarlyClose(mic: string, date: Date = new Date()): boolean {
  const spec = getExchange(mic);
  if (!spec.earlyCloses) return false;
  const { dateStr } = getLocalParts(date, spec.timezone);
  return Object.prototype.hasOwnProperty.call(spec.earlyCloses, dateStr);
}

function isTradingDateStr(spec: ExchangeSpec, dateStr: string): boolean {
  const wd = weekdayOfDateStr(dateStr);
  if (!spec.weekdays.includes(wd)) return false;
  return !Object.prototype.hasOwnProperty.call(spec.holidays, dateStr);
}

export function isTradingDay(mic: string, date: Date = new Date()): boolean {
  const spec = getExchange(mic);
  const { dateStr } = getLocalParts(date, spec.timezone);
  return isTradingDateStr(spec, dateStr);
}

export function getSessionStatus(mic: string, date: Date = new Date()): SessionStatus {
  const spec = getExchange(mic);
  const local = getLocalParts(date, spec.timezone);
  const mins = local.minutesOfDay;

  if (spec.continuous) {
    const { sundayOpen, fridayClose, maintenanceBreak } = spec.continuous;
    const sunOpenMins = parseTimeToMinutes(sundayOpen);
    const friCloseMins = parseTimeToMinutes(fridayClose);
    const breakStart = parseTimeToMinutes(maintenanceBreak.start);
    const breakEnd = parseTimeToMinutes(maintenanceBreak.end);

    if (local.weekday === 6) return "closed";
    if (local.weekday === 0) {
      if (Object.prototype.hasOwnProperty.call(spec.holidays, local.dateStr)) return "closed";
      return mins >= sunOpenMins ? "regular" : "closed";
    }
    if (Object.prototype.hasOwnProperty.call(spec.holidays, local.dateStr)) {
      return "closed";
    }
    const early = spec.earlyCloses?.[local.dateStr];
    if (early) {
      const earlyMins = parseTimeToMinutes(early.close);
      if (mins >= earlyMins && mins < breakEnd) return "closed";
    }
    if (local.weekday === 5 && mins >= friCloseMins) return "closed";
    if (mins >= breakStart && mins < breakEnd) return "maintenance";
    return "regular";
  }

  if (!isTradingDateStr(spec, local.dateStr)) return "closed";

  const regStart = parseTimeToMinutes(spec.regular.start);
  const early = spec.earlyCloses?.[local.dateStr];
  const regEnd = parseTimeToMinutes(early ? early.close : spec.regular.end);

  if (mins >= regStart && mins < regEnd) return "regular";

  if (spec.preMarket) {
    const preStart = parseTimeToMinutes(spec.preMarket.start);
    const preEnd = parseTimeToMinutes(spec.preMarket.end);
    if (mins >= preStart && mins < preEnd) return "pre-market";
  }

  if (spec.afterHours && !early) {
    const postStart = parseTimeToMinutes(spec.afterHours.start);
    const postEnd = parseTimeToMinutes(spec.afterHours.end);
    if (mins >= postStart && mins < postEnd) return "after-hours";
  }

  return "closed";
}

export function isOpen(
  mic: string,
  date: Date = new Date(),
  options: IsOpenOptions = {},
): boolean {
  const status = getSessionStatus(mic, date);
  if (status === "regular") return true;
  if (options.includeExtended && (status === "pre-market" || status === "after-hours")) {
    return true;
  }
  return false;
}

export function nextOpen(mic: string, date: Date = new Date()): Date {
  const spec = getExchange(mic);
  const local = getLocalParts(date, spec.timezone);

  if (spec.continuous) {
    const { sundayOpen, maintenanceBreak } = spec.continuous;
    let cursor = local.dateStr;
    for (let i = 0; i < 14; i++) {
      const wd = weekdayOfDateStr(cursor);
      const isHol = Object.prototype.hasOwnProperty.call(spec.holidays, cursor);
      if (wd === 0 && !isHol) {
        const candidate = localDateTimeToUtc(cursor, sundayOpen, spec.timezone);
        if (candidate.getTime() > date.getTime()) return candidate;
      } else if (wd >= 1 && wd <= 4 && !isHol) {
        const candidate = localDateTimeToUtc(cursor, maintenanceBreak.end, spec.timezone);
        if (candidate.getTime() > date.getTime()) return candidate;
      }
      cursor = addDaysToDateStr(cursor, 1);
    }
    throw new Error(`Could not find next open for ${spec.mic}`);
  }

  let cursor = local.dateStr;
  for (let i = 0; i < 30; i++) {
    if (isTradingDateStr(spec, cursor)) {
      const candidate = localDateTimeToUtc(cursor, spec.regular.start, spec.timezone);
      if (candidate.getTime() > date.getTime()) return candidate;
    }
    cursor = addDaysToDateStr(cursor, 1);
  }
  throw new Error(`Could not find next open for ${spec.mic}`);
}

export function nextClose(mic: string, date: Date = new Date()): Date {
  const spec = getExchange(mic);
  const local = getLocalParts(date, spec.timezone);

  if (spec.continuous) {
    const { fridayClose, maintenanceBreak } = spec.continuous;
    let cursor = local.dateStr;
    for (let i = 0; i < 14; i++) {
      const wd = weekdayOfDateStr(cursor);
      const isHol = Object.prototype.hasOwnProperty.call(spec.holidays, cursor);
      if (wd >= 1 && wd <= 5 && !isHol) {
        const early = spec.earlyCloses?.[cursor];
        const closeTime = early ? early.close : wd === 5 ? fridayClose : maintenanceBreak.start;
        const candidate = localDateTimeToUtc(cursor, closeTime, spec.timezone);
        if (candidate.getTime() > date.getTime()) return candidate;
      }
      cursor = addDaysToDateStr(cursor, 1);
    }
    throw new Error(`Could not find next close for ${spec.mic}`);
  }

  let cursor = local.dateStr;
  for (let i = 0; i < 30; i++) {
    if (isTradingDateStr(spec, cursor)) {
      const early = spec.earlyCloses?.[cursor];
      const closeTime = early ? early.close : spec.regular.end;
      const candidate = localDateTimeToUtc(cursor, closeTime, spec.timezone);
      if (candidate.getTime() > date.getTime()) return candidate;
    }
    cursor = addDaysToDateStr(cursor, 1);
  }
  throw new Error(`Could not find next close for ${spec.mic}`);
}

export function tradingDaysBetween(mic: string, start: Date, end: Date): string[] {
  const spec = getExchange(mic);
  const startStr = getLocalParts(start, spec.timezone).dateStr;
  const endStr = getLocalParts(end, spec.timezone).dateStr;
  if (startStr > endStr) return [];

  const result: string[] = [];
  let cursor = startStr;
  while (cursor <= endStr) {
    if (isTradingDateStr(spec, cursor)) {
      result.push(cursor);
    }
    cursor = addDaysToDateStr(cursor, 1);
  }
  return result;
}
