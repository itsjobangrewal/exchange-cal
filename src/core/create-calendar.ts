import {
  addDaysToDateStr,
  assertValidDate,
  dateStrToEpochDay,
  epochDayToDateStr,
  getLocalParts,
  localDateTimeToUtc,
  minutesToTimeStr,
  parseTimeToMinutes,
  weekdayOfDateStr,
} from "./timezone.js";
import type {
  EarlyClose,
  ExchangeSpec,
  IsOpenOptions,
  SeasonalSession,
  SessionOverride,
  SessionStatus,
  SessionWindow,
} from "./types.js";

export interface ExchangeCalendar {
  readonly spec: ExchangeSpec;
  isHoliday(date?: Date): boolean;
  isEarlyClose(date?: Date): boolean;
  isTradingDay(date?: Date): boolean;
  getSessionStatus(date?: Date): SessionStatus;
  isOpen(date?: Date, options?: IsOpenOptions): boolean;
  nextOpen(date?: Date): Date;
  nextClose(date?: Date): Date;
  tradingDaysBetween(start: Date, end: Date): string[];
}

interface MinuteSegment {
  start: number;
  end: number;
}

interface UtcSegment {
  start: number;
  end: number;
  tradeDate: string;
}

interface EffectiveSessions {
  regular: SessionWindow;
  preMarket?: SessionWindow;
  afterHours?: SessionWindow;
  breaks?: readonly SessionWindow[];
}

const SEARCH_HORIZON_DAYS = 60;

function hasOwn<T extends object>(obj: T | undefined, key: string): boolean {
  return obj !== undefined && Object.prototype.hasOwnProperty.call(obj, key);
}

function getEarlyClose(spec: ExchangeSpec, dateStr: string): EarlyClose | undefined {
  if (!spec.earlyCloses || !hasOwn(spec.earlyCloses, dateStr)) {
    return undefined;
  }
  return spec.earlyCloses[dateStr];
}

function findSeasonalSession(spec: ExchangeSpec, dateStr: string): SeasonalSession | undefined {
  if (!spec.seasonalSessions) return undefined;
  for (const season of spec.seasonalSessions) {
    if (dateStr >= season.from && dateStr <= season.to) {
      return season;
    }
  }
  return undefined;
}

function applyOverride(base: EffectiveSessions, override: SessionOverride): EffectiveSessions {
  return {
    regular: override.regular ?? base.regular,
    preMarket: override.preMarket === null ? undefined : (override.preMarket ?? base.preMarket),
    afterHours: override.afterHours === null ? undefined : (override.afterHours ?? base.afterHours),
    breaks: override.breaks ?? base.breaks,
  };
}

function resolveEffectiveSessions(spec: ExchangeSpec, dateStr: string): EffectiveSessions {
  let effective: EffectiveSessions = {
    regular: spec.regular,
    preMarket: spec.preMarket,
    afterHours: spec.afterHours,
    breaks: spec.breaks,
  };

  const season = findSeasonalSession(spec, dateStr);
  if (season) {
    effective = applyOverride(effective, season);
  }

  if (spec.sessionOverrides && hasOwn(spec.sessionOverrides, dateStr)) {
    const dateOverride = spec.sessionOverrides[dateStr];
    if (dateOverride) {
      effective = applyOverride(effective, dateOverride);
    }
  }

  return effective;
}

function getOverrideOpen(spec: ExchangeSpec, dateStr: string): boolean | undefined {
  if (spec.sessionOverrides && hasOwn(spec.sessionOverrides, dateStr)) {
    const dateOverride = spec.sessionOverrides[dateStr];
    if (dateOverride?.open !== undefined) {
      return dateOverride.open;
    }
  }
  const season = findSeasonalSession(spec, dateStr);
  if (season?.open !== undefined) {
    return season.open;
  }
  return undefined;
}

function isContinuousTradeDate(spec: ExchangeSpec, dateStr: string): boolean {
  const overrideOpen = getOverrideOpen(spec, dateStr);
  if (overrideOpen !== undefined) return overrideOpen;
  const wd = weekdayOfDateStr(dateStr);
  if (wd < 1 || wd > 5) return false;
  return !hasOwn(spec.holidays, dateStr);
}

function isTradingDateStr(spec: ExchangeSpec, dateStr: string): boolean {
  if (spec.continuous) {
    return isContinuousTradeDate(spec, dateStr);
  }
  const overrideOpen = getOverrideOpen(spec, dateStr);
  if (overrideOpen !== undefined) return overrideOpen;
  const wd = weekdayOfDateStr(dateStr);
  if (!spec.weekdays.includes(wd)) return false;
  return !hasOwn(spec.holidays, dateStr);
}

function buildOvernightSegment(spec: ExchangeSpec, tradeDate: string): UtcSegment | null {
  const overnight = spec.overnight;
  if (!overnight || !isTradingDateStr(spec, tradeDate)) {
    return null;
  }

  const startMins = parseTimeToMinutes(overnight.start);
  const endMins = parseTimeToMinutes(overnight.end);
  if (startMins === endMins) return null;

  const startDate = startMins > endMins ? addDaysToDateStr(tradeDate, -1) : tradeDate;
  const start = localDateTimeToUtc(startDate, overnight.start, spec.timezone).getTime();
  const end = localDateTimeToUtc(tradeDate, overnight.end, spec.timezone).getTime();
  if (end <= start) return null;

  return { start, end, tradeDate };
}

function getRegularSegments(spec: ExchangeSpec, dateStr: string): MinuteSegment[] {
  const effective = resolveEffectiveSessions(spec, dateStr);
  const regStart = parseTimeToMinutes(effective.regular.start);
  const early = getEarlyClose(spec, dateStr);
  const regEnd = parseTimeToMinutes(early ? early.close : effective.regular.end);

  if (regStart >= regEnd) return [];

  const breaks = effective.breaks;
  if (!breaks || breaks.length === 0) {
    return [{ start: regStart, end: regEnd }];
  }

  const sortedBreaks = [...breaks]
    .map((b) => ({
      start: parseTimeToMinutes(b.start),
      end: parseTimeToMinutes(b.end),
    }))
    .sort((a, b) => a.start - b.start);

  const segments: MinuteSegment[] = [];
  let cursor = regStart;

  for (const brk of sortedBreaks) {
    if (brk.start >= regEnd) {
      break;
    }
    if (brk.end <= cursor) {
      continue;
    }
    if (brk.start > cursor) {
      segments.push({ start: cursor, end: brk.start });
    }
    if (brk.end >= regEnd) {
      cursor = regEnd;
      break;
    }
    cursor = brk.end;
  }

  if (cursor < regEnd) {
    segments.push({ start: cursor, end: regEnd });
  }

  return segments;
}

function buildContinuousSegment(spec: ExchangeSpec, tradeDate: string): UtcSegment | null {
  const continuous = spec.continuous;
  if (!continuous || !isContinuousTradeDate(spec, tradeDate)) {
    return null;
  }

  const wd = weekdayOfDateStr(tradeDate);
  const prevDate = addDaysToDateStr(tradeDate, -1);
  const startTime = wd === 1 ? continuous.sundayOpen : continuous.maintenanceBreak.end;

  const early = getEarlyClose(spec, tradeDate);
  const endTime = early
    ? early.close
    : wd === 5
      ? continuous.fridayClose
      : continuous.maintenanceBreak.start;

  const start = localDateTimeToUtc(prevDate, startTime, spec.timezone).getTime();
  const end = localDateTimeToUtc(tradeDate, endTime, spec.timezone).getTime();
  if (end <= start) return null;

  return { start, end, tradeDate };
}

export function isHolidayForSpec(spec: ExchangeSpec, date: Date = new Date()): boolean {
  const { dateStr } = getLocalParts(date, spec.timezone);
  return hasOwn(spec.holidays, dateStr);
}

export function isEarlyCloseForSpec(spec: ExchangeSpec, date: Date = new Date()): boolean {
  if (!spec.earlyCloses) return false;
  const { dateStr } = getLocalParts(date, spec.timezone);
  return hasOwn(spec.earlyCloses, dateStr);
}

export function isTradingDayForSpec(spec: ExchangeSpec, date: Date = new Date()): boolean {
  const { dateStr } = getLocalParts(date, spec.timezone);
  return isTradingDateStr(spec, dateStr);
}

export function getSessionStatusForSpec(
  spec: ExchangeSpec,
  date: Date = new Date(),
): SessionStatus {
  const local = getLocalParts(date, spec.timezone);
  const nowMs = date.getTime();
  const mins = local.minutesOfDay;

  if (spec.continuous) {
    const startCursor = addDaysToDateStr(local.dateStr, -1);
    for (let i = 0; i < 4; i++) {
      const candidateDate = addDaysToDateStr(startCursor, i);
      const seg = buildContinuousSegment(spec, candidateDate);
      if (seg && nowMs >= seg.start && nowMs < seg.end) {
        return "regular";
      }
    }

    const { maintenanceBreak } = spec.continuous;
    const breakStart = parseTimeToMinutes(maintenanceBreak.start);
    const breakEnd = parseTimeToMinutes(maintenanceBreak.end);
    if (mins >= breakStart && mins < breakEnd && local.weekday >= 1 && local.weekday <= 4) {
      if (isContinuousTradeDate(spec, local.dateStr) && !getEarlyClose(spec, local.dateStr)) {
        const tomorrow = addDaysToDateStr(local.dateStr, 1);
        if (isContinuousTradeDate(spec, tomorrow)) {
          return "maintenance";
        }
      }
    }

    return "closed";
  }

  if (spec.overnight) {
    const todaySeg = buildOvernightSegment(spec, local.dateStr);
    if (todaySeg && nowMs >= todaySeg.start && nowMs < todaySeg.end) {
      return "overnight";
    }
    const tomorrowSeg = buildOvernightSegment(spec, addDaysToDateStr(local.dateStr, 1));
    if (tomorrowSeg && nowMs >= tomorrowSeg.start && nowMs < tomorrowSeg.end) {
      return "overnight";
    }
  }

  if (!isTradingDateStr(spec, local.dateStr)) return "closed";

  const segments = getRegularSegments(spec, local.dateStr);
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i] as MinuteSegment;
    if (mins >= seg.start && mins < seg.end) {
      return "regular";
    }
    const nextSeg = segments[i + 1];
    if (nextSeg && mins >= seg.end && mins < nextSeg.start) {
      return "break";
    }
  }

  const effective = resolveEffectiveSessions(spec, local.dateStr);

  if (effective.preMarket) {
    const preStart = parseTimeToMinutes(effective.preMarket.start);
    const preEnd = parseTimeToMinutes(effective.preMarket.end);
    if (mins >= preStart && mins < preEnd) return "pre-market";
  }

  const early = getEarlyClose(spec, local.dateStr);
  const afterHoursWindow = early ? early.afterHours : effective.afterHours;
  if (afterHoursWindow) {
    const postStart = parseTimeToMinutes(afterHoursWindow.start);
    const postEnd = parseTimeToMinutes(afterHoursWindow.end);
    if (mins >= postStart && mins < postEnd) return "after-hours";
  }

  return "closed";
}

export function isOpenForSpec(
  spec: ExchangeSpec,
  date: Date = new Date(),
  options: IsOpenOptions = {},
): boolean {
  const status = getSessionStatusForSpec(spec, date);
  if (status === "regular") return true;
  if (
    options.includeExtended &&
    (status === "overnight" || status === "pre-market" || status === "after-hours")
  ) {
    return true;
  }
  return false;
}

export function nextOpenForSpec(spec: ExchangeSpec, date: Date = new Date()): Date {
  const local = getLocalParts(date, spec.timezone);
  const nowMs = date.getTime();

  if (spec.continuous) {
    const startCursor = addDaysToDateStr(local.dateStr, -1);
    for (let i = 0; i < SEARCH_HORIZON_DAYS; i++) {
      const candidateDate = addDaysToDateStr(startCursor, i);
      const seg = buildContinuousSegment(spec, candidateDate);
      if (seg && seg.start > nowMs) {
        return new Date(seg.start);
      }
    }
    throw new Error(`Could not find next open for ${spec.mic}`);
  }

  let cursor = local.dateStr;
  for (let i = 0; i < SEARCH_HORIZON_DAYS; i++) {
    if (isTradingDateStr(spec, cursor)) {
      const segments = getRegularSegments(spec, cursor);
      for (const seg of segments) {
        const candidate = localDateTimeToUtc(cursor, minutesToTimeStr(seg.start), spec.timezone);
        if (candidate.getTime() > nowMs) {
          return candidate;
        }
      }
    }
    cursor = addDaysToDateStr(cursor, 1);
  }
  throw new Error(`Could not find next open for ${spec.mic}`);
}

export function nextCloseForSpec(spec: ExchangeSpec, date: Date = new Date()): Date {
  const local = getLocalParts(date, spec.timezone);
  const nowMs = date.getTime();

  if (spec.continuous) {
    const startCursor = addDaysToDateStr(local.dateStr, -1);
    for (let i = 0; i < SEARCH_HORIZON_DAYS; i++) {
      const candidateDate = addDaysToDateStr(startCursor, i);
      const seg = buildContinuousSegment(spec, candidateDate);
      if (seg && seg.end > nowMs) {
        return new Date(seg.end);
      }
    }
    throw new Error(`Could not find next close for ${spec.mic}`);
  }

  let cursor = local.dateStr;
  for (let i = 0; i < SEARCH_HORIZON_DAYS; i++) {
    if (isTradingDateStr(spec, cursor)) {
      const segments = getRegularSegments(spec, cursor);
      for (const seg of segments) {
        const candidate = localDateTimeToUtc(cursor, minutesToTimeStr(seg.end), spec.timezone);
        if (candidate.getTime() > nowMs) {
          return candidate;
        }
      }
    }
    cursor = addDaysToDateStr(cursor, 1);
  }
  throw new Error(`Could not find next close for ${spec.mic}`);
}

export function tradingDaysBetweenForSpec(spec: ExchangeSpec, start: Date, end: Date): string[] {
  assertValidDate(start);
  assertValidDate(end);

  const startStr = getLocalParts(start, spec.timezone).dateStr;
  const endStr = getLocalParts(end, spec.timezone).dateStr;
  const startDay = dateStrToEpochDay(startStr);
  const endDay = dateStrToEpochDay(endStr);
  if (startDay > endDay) return [];

  const result: string[] = [];
  for (let day = startDay; day <= endDay; day++) {
    const dateStr = epochDayToDateStr(day);
    if (isTradingDateStr(spec, dateStr)) {
      result.push(dateStr);
    }
  }
  return result;
}

export function createCalendar(spec: ExchangeSpec): ExchangeCalendar {
  return {
    spec,
    isHoliday: (date = new Date()) => isHolidayForSpec(spec, date),
    isEarlyClose: (date = new Date()) => isEarlyCloseForSpec(spec, date),
    isTradingDay: (date = new Date()) => isTradingDayForSpec(spec, date),
    getSessionStatus: (date = new Date()) => getSessionStatusForSpec(spec, date),
    isOpen: (date = new Date(), options = {}) => isOpenForSpec(spec, date, options),
    nextOpen: (date = new Date()) => nextOpenForSpec(spec, date),
    nextClose: (date = new Date()) => nextCloseForSpec(spec, date),
    tradingDaysBetween: (start: Date, end: Date) => tradingDaysBetweenForSpec(spec, start, end),
  };
}
