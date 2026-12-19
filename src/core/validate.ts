import { parseTimeToMinutes } from "./timezone.js";
import type { ExchangeSpec, SessionOverride, SessionWindow } from "./types.js";

const MIC_RE = /^[A-Z0-9]{4}$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

function isValidDateStr(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number) as [number, number, number];
  if (m < 1 || m > 12) return false;
  if (d < 1 || d > daysInMonth(y, m)) return false;
  return true;
}

function isValidHttpUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function parseValidWindow(
  win: SessionWindow | undefined,
): { start: number; end: number; raw: SessionWindow } | null {
  if (!win || !TIME_RE.test(win.start) || !TIME_RE.test(win.end)) {
    return null;
  }
  const start = parseTimeToMinutes(win.start);
  const end = parseTimeToMinutes(win.end);
  if (start >= end) {
    return null;
  }
  return { start, end, raw: win };
}

function validateBreaks(
  mic: string,
  label: string,
  breaks: readonly SessionWindow[],
  effectiveReg: { start: number; end: number; raw: SessionWindow } | null,
  errors: string[],
): void {
  let prevBreakEnd = -1;
  for (let i = 0; i < breaks.length; i++) {
    const brk = breaks[i];
    if (!brk || !TIME_RE.test(brk.start) || !TIME_RE.test(brk.end)) {
      errors.push(`Invalid break window at index ${i} in ${label} on ${mic}.`);
      continue;
    }
    const bStart = parseTimeToMinutes(brk.start);
    const bEnd = parseTimeToMinutes(brk.end);
    if (bStart >= bEnd) {
      errors.push(
        `Invalid break ordering in ${label} on ${mic}: ${brk.start} must be before ${brk.end}.`,
      );
      continue;
    }
    if (effectiveReg && (bStart <= effectiveReg.start || bEnd >= effectiveReg.end)) {
      errors.push(
        `Break ${brk.start}-${brk.end} in ${label} on ${mic} must lie strictly inside regular session ${effectiveReg.raw.start}-${effectiveReg.raw.end}.`,
      );
    }
    if (prevBreakEnd !== -1 && bStart < prevBreakEnd) {
      errors.push(
        `Break ${brk.start}-${brk.end} in ${label} on ${mic} is out of order or overlaps previous break.`,
      );
    }
    prevBreakEnd = Math.max(prevBreakEnd, bEnd);
  }
}

function validateOvernightOverlap(
  mic: string,
  label: string,
  overnight: { start: number; end: number; raw: SessionWindow },
  pre: { start: number; end: number; raw: SessionWindow } | null,
  reg: { start: number; end: number; raw: SessionWindow } | null,
  post: { start: number; end: number; raw: SessionWindow } | null,
  errors: string[],
): void {
  const crossesMidnight = overnight.start > overnight.end;

  if (pre) {
    const overlapsPre = crossesMidnight
      ? overnight.end > pre.start
      : overnight.end > pre.start && overnight.start < pre.end;
    if (overlapsPre) {
      errors.push(
        `Invalid overnight window in ${label} on ${mic}: overlaps preMarket (${overnight.raw.start}-${overnight.raw.end} vs ${pre.raw.start}-${pre.raw.end}).`,
      );
    }
  }

  if (reg) {
    const overlapsReg = crossesMidnight
      ? overnight.end > reg.start || overnight.start < reg.end
      : overnight.end > reg.start && overnight.start < reg.end;
    if (overlapsReg) {
      errors.push(
        `Invalid overnight window in ${label} on ${mic}: overlaps regular session (${overnight.raw.start}-${overnight.raw.end} vs ${reg.raw.start}-${reg.raw.end}).`,
      );
    }
  }

  if (post) {
    const overlapsPost = crossesMidnight
      ? post.end > overnight.start
      : overnight.end > post.start && overnight.start < post.end;
    if (overlapsPost) {
      errors.push(
        `Invalid overnight window in ${label} on ${mic}: overlaps afterHours (${overnight.raw.start}-${overnight.raw.end} vs ${post.raw.start}-${post.raw.end}).`,
      );
    }
  }
}

function validateSessionOverride(
  mic: string,
  label: string,
  override: SessionOverride,
  base: {
    regular: SessionWindow;
    preMarket?: SessionWindow;
    afterHours?: SessionWindow;
    breaks?: readonly SessionWindow[];
  },
  overnight: { start: number; end: number; raw: SessionWindow } | null,
  errors: string[],
): void {
  if (override.open !== undefined && typeof override.open !== "boolean") {
    errors.push(`Invalid open flag in ${label} on ${mic}: expected boolean.`);
  }

  let effReg = parseValidWindow(base.regular);
  let effPre = parseValidWindow(base.preMarket);
  let effPost = parseValidWindow(base.afterHours);

  if (override.regular !== undefined) {
    if (!TIME_RE.test(override.regular.start) || !TIME_RE.test(override.regular.end)) {
      errors.push(`Invalid regular window in ${label} on ${mic}.`);
      effReg = null;
    } else {
      const s = parseTimeToMinutes(override.regular.start);
      const e = parseTimeToMinutes(override.regular.end);
      if (s >= e) {
        errors.push(
          `Invalid regular ordering in ${label} on ${mic}: ${override.regular.start} must be before ${override.regular.end}.`,
        );
        effReg = null;
      } else {
        effReg = { start: s, end: e, raw: override.regular };
      }
    }
  }

  if (override.preMarket === null) {
    effPre = null;
  } else if (override.preMarket !== undefined) {
    if (!TIME_RE.test(override.preMarket.start) || !TIME_RE.test(override.preMarket.end)) {
      errors.push(`Invalid preMarket window in ${label} on ${mic}.`);
      effPre = null;
    } else {
      const s = parseTimeToMinutes(override.preMarket.start);
      const e = parseTimeToMinutes(override.preMarket.end);
      if (s >= e) {
        errors.push(
          `Invalid preMarket ordering in ${label} on ${mic}: ${override.preMarket.start} must be before ${override.preMarket.end}.`,
        );
        effPre = null;
      } else {
        effPre = { start: s, end: e, raw: override.preMarket };
      }
    }
  }

  if (override.afterHours === null) {
    effPost = null;
  } else if (override.afterHours !== undefined) {
    if (!TIME_RE.test(override.afterHours.start) || !TIME_RE.test(override.afterHours.end)) {
      errors.push(`Invalid afterHours window in ${label} on ${mic}.`);
      effPost = null;
    } else {
      const s = parseTimeToMinutes(override.afterHours.start);
      const e = parseTimeToMinutes(override.afterHours.end);
      if (s >= e) {
        errors.push(
          `Invalid afterHours ordering in ${label} on ${mic}: ${override.afterHours.start} must be before ${override.afterHours.end}.`,
        );
        effPost = null;
      } else {
        effPost = { start: s, end: e, raw: override.afterHours };
      }
    }
  }

  if (effPre && effReg && (override.preMarket !== undefined || override.regular !== undefined)) {
    if (effPre.end > effReg.start) {
      errors.push(
        `Invalid preMarket window in ${label} on ${mic}: overlaps regular session (${effPre.raw.end} > ${effReg.raw.start}).`,
      );
    }
  }

  if (effPost && effReg && (override.afterHours !== undefined || override.regular !== undefined)) {
    if (effPost.start < effReg.end) {
      errors.push(
        `Invalid afterHours window in ${label} on ${mic}: overlaps regular session (${effPost.raw.start} < ${effReg.raw.end}).`,
      );
    }
  }

  const effBreaks = override.breaks ?? base.breaks;
  if (override.breaks !== undefined) {
    validateBreaks(mic, label, override.breaks, effReg, errors);
  } else if (override.regular !== undefined && effBreaks && effBreaks.length > 0 && effReg) {
    validateBreaks(mic, label, effBreaks, effReg, errors);
  }

  if (overnight) {
    const checkPre =
      override.preMarket !== undefined && override.preMarket !== null ? effPre : null;
    const checkReg = override.regular !== undefined ? effReg : null;
    const checkPost =
      override.afterHours !== undefined && override.afterHours !== null ? effPost : null;
    if (checkPre || checkReg || checkPost) {
      validateOvernightOverlap(mic, label, overnight, checkPre, checkReg, checkPost, errors);
    }
  }
}

function resolveEffectiveRegularForValidation(spec: ExchangeSpec, dateStr: string): SessionWindow {
  let reg = spec.regular;
  if (spec.seasonalSessions) {
    for (const season of spec.seasonalSessions) {
      if (
        isValidDateStr(season.from) &&
        isValidDateStr(season.to) &&
        season.from <= season.to &&
        dateStr >= season.from &&
        dateStr <= season.to
      ) {
        if (season.regular) reg = season.regular;
        break;
      }
    }
  }
  if (
    spec.sessionOverrides &&
    Object.prototype.hasOwnProperty.call(spec.sessionOverrides, dateStr)
  ) {
    const ov = spec.sessionOverrides[dateStr];
    if (ov?.regular) reg = ov.regular;
  }
  return reg;
}

function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (value === null || typeof value !== "object") {
    return value;
  }
  const obj = value as object;
  if (seen.has(obj)) {
    return value;
  }
  seen.add(obj);
  for (const key of Object.keys(obj)) {
    const prop = (obj as Record<string, unknown>)[key];
    if (prop !== null && typeof prop === "object") {
      deepFreeze(prop, seen);
    }
  }
  return Object.freeze(value);
}

export function validateExchangeSpec(spec: ExchangeSpec): string[] {
  const errors: string[] = [];

  if (!MIC_RE.test(spec.mic)) {
    errors.push(`Invalid MIC "${spec.mic}": expected 4 uppercase alphanumeric chars.`);
  }
  if (typeof spec.name !== "string" || spec.name.trim().length === 0) {
    errors.push(`Invalid name on ${spec.mic}: must be a non-empty string.`);
  }
  if (!COUNTRY_RE.test(spec.country)) {
    errors.push(`Invalid country "${spec.country}": expected ISO 3166-1 alpha-2.`);
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: spec.timezone });
  } catch {
    errors.push(`Invalid IANA timezone "${spec.timezone}".`);
  }

  if (!Array.isArray(spec.weekdays) || spec.weekdays.length === 0) {
    errors.push(`Invalid weekdays on ${spec.mic}: must be a non-empty array.`);
  } else {
    const seenWeekdays = new Set<number>();
    for (const wd of spec.weekdays) {
      if (!Number.isInteger(wd) || wd < 0 || wd > 6) {
        errors.push(`Invalid weekday "${wd}" on ${spec.mic}: expected integer 0-6.`);
      } else if (seenWeekdays.has(wd)) {
        errors.push(`Duplicate weekday "${wd}" on ${spec.mic}.`);
      } else {
        seenWeekdays.add(wd);
      }
    }
  }

  if (spec.sourceUrl !== undefined && !isValidHttpUrl(spec.sourceUrl)) {
    errors.push(`Invalid sourceUrl "${spec.sourceUrl}" on ${spec.mic}: expected http(s) URL.`);
  }
  if (spec.calendarThrough !== undefined && !isValidDateStr(spec.calendarThrough)) {
    errors.push(`Invalid calendarThrough date "${spec.calendarThrough}" on ${spec.mic}.`);
  }

  const regStartValid = TIME_RE.test(spec.regular.start);
  const regEndValid = TIME_RE.test(spec.regular.end);
  let regStart = 0;
  let regEnd = 0;
  let hasValidRegular = false;

  if (!regStartValid || !regEndValid) {
    errors.push(`Invalid regular session window on ${spec.mic}.`);
  } else {
    regStart = parseTimeToMinutes(spec.regular.start);
    regEnd = parseTimeToMinutes(spec.regular.end);
    if (regStart >= regEnd) {
      errors.push(
        `Invalid regular session ordering on ${spec.mic}: ${spec.regular.start} must be before ${spec.regular.end}.`,
      );
    } else {
      hasValidRegular = true;
    }
  }

  let validPre: { start: number; end: number; raw: SessionWindow } | null = null;
  if (spec.preMarket) {
    if (!TIME_RE.test(spec.preMarket.start) || !TIME_RE.test(spec.preMarket.end)) {
      errors.push(`Invalid preMarket window on ${spec.mic}.`);
    } else {
      const preStart = parseTimeToMinutes(spec.preMarket.start);
      const preEnd = parseTimeToMinutes(spec.preMarket.end);
      if (preStart >= preEnd) {
        errors.push(
          `Invalid preMarket ordering on ${spec.mic}: ${spec.preMarket.start} must be before ${spec.preMarket.end}.`,
        );
      } else {
        validPre = { start: preStart, end: preEnd, raw: spec.preMarket };
        if (hasValidRegular && preEnd > regStart) {
          errors.push(
            `Invalid preMarket window on ${spec.mic}: overlaps regular session (${spec.preMarket.end} > ${spec.regular.start}).`,
          );
        }
      }
    }
  }

  if (spec.breaks) {
    validateBreaks(
      spec.mic,
      "base spec",
      spec.breaks,
      hasValidRegular ? { start: regStart, end: regEnd, raw: spec.regular } : null,
      errors,
    );
  }

  let validPost: { start: number; end: number; raw: SessionWindow } | null = null;
  if (spec.afterHours) {
    if (!TIME_RE.test(spec.afterHours.start) || !TIME_RE.test(spec.afterHours.end)) {
      errors.push(`Invalid afterHours window on ${spec.mic}.`);
    } else {
      const postStart = parseTimeToMinutes(spec.afterHours.start);
      const postEnd = parseTimeToMinutes(spec.afterHours.end);
      if (postStart >= postEnd) {
        errors.push(
          `Invalid afterHours ordering on ${spec.mic}: ${spec.afterHours.start} must be before ${spec.afterHours.end}.`,
        );
      } else {
        validPost = { start: postStart, end: postEnd, raw: spec.afterHours };
        if (hasValidRegular && postStart < regEnd) {
          errors.push(
            `Invalid afterHours window on ${spec.mic}: overlaps regular session (${spec.afterHours.start} < ${spec.regular.end}).`,
          );
        }
      }
    }
  }

  let validOvernight: { start: number; end: number; raw: SessionWindow } | null = null;
  if (spec.overnight) {
    if (!TIME_RE.test(spec.overnight.start) || !TIME_RE.test(spec.overnight.end)) {
      errors.push(`Invalid overnight window on ${spec.mic}.`);
    } else {
      const onStart = parseTimeToMinutes(spec.overnight.start);
      const onEnd = parseTimeToMinutes(spec.overnight.end);
      if (onStart === onEnd) {
        errors.push(
          `Invalid overnight window on ${spec.mic}: start and end must not be equal (${spec.overnight.start}).`,
        );
      } else {
        validOvernight = { start: onStart, end: onEnd, raw: spec.overnight };
        validateOvernightOverlap(
          spec.mic,
          "base spec",
          validOvernight,
          validPre,
          hasValidRegular ? { start: regStart, end: regEnd, raw: spec.regular } : null,
          validPost,
          errors,
        );
      }
    }
  }

  const validSeasons: Array<{ from: string; to: string; index: number }> = [];
  if (spec.seasonalSessions) {
    for (let i = 0; i < spec.seasonalSessions.length; i++) {
      const season = spec.seasonalSessions[i];
      if (!season) continue;
      const fromValid = isValidDateStr(season.from);
      const toValid = isValidDateStr(season.to);
      if (!fromValid) {
        errors.push(`Invalid seasonalSessions[${i}].from date "${season.from}" on ${spec.mic}.`);
      }
      if (!toValid) {
        errors.push(`Invalid seasonalSessions[${i}].to date "${season.to}" on ${spec.mic}.`);
      }
      if (fromValid && toValid) {
        if (season.from > season.to) {
          errors.push(
            `Invalid seasonalSessions[${i}] range on ${spec.mic}: ${season.from} must be on or before ${season.to}.`,
          );
        } else {
          validSeasons.push({ from: season.from, to: season.to, index: i });
        }
      }
      validateSessionOverride(
        spec.mic,
        `seasonalSessions[${i}]`,
        season,
        {
          regular: spec.regular,
          preMarket: spec.preMarket,
          afterHours: spec.afterHours,
          breaks: spec.breaks,
        },
        validOvernight,
        errors,
      );
    }

    validSeasons.sort((a, b) =>
      a.from !== b.from ? a.from.localeCompare(b.from) : a.to.localeCompare(b.to),
    );
    for (let i = 1; i < validSeasons.length; i++) {
      const prev = validSeasons[i - 1] as { from: string; to: string; index: number };
      const curr = validSeasons[i] as { from: string; to: string; index: number };
      if (curr.from <= prev.to) {
        errors.push(
          `Overlapping seasonalSessions ranges on ${spec.mic}: ${prev.from}..${prev.to} overlaps ${curr.from}..${curr.to}.`,
        );
      }
    }
  }

  if (spec.sessionOverrides) {
    for (const [dateKey, ov] of Object.entries(spec.sessionOverrides)) {
      if (!isValidDateStr(dateKey)) {
        errors.push(`Invalid sessionOverride date "${dateKey}" on ${spec.mic}.`);
      }
      let base = {
        regular: spec.regular,
        preMarket: spec.preMarket,
        afterHours: spec.afterHours,
        breaks: spec.breaks,
      };
      if (spec.seasonalSessions && isValidDateStr(dateKey)) {
        for (const season of spec.seasonalSessions) {
          if (
            isValidDateStr(season.from) &&
            isValidDateStr(season.to) &&
            season.from <= season.to &&
            dateKey >= season.from &&
            dateKey <= season.to
          ) {
            base = {
              regular: season.regular ?? base.regular,
              preMarket:
                season.preMarket === null ? undefined : (season.preMarket ?? base.preMarket),
              afterHours:
                season.afterHours === null ? undefined : (season.afterHours ?? base.afterHours),
              breaks: season.breaks ?? base.breaks,
            };
            break;
          }
        }
      }
      validateSessionOverride(
        spec.mic,
        `sessionOverrides["${dateKey}"]`,
        ov,
        base,
        validOvernight,
        errors,
      );
    }
  }

  if (spec.continuous) {
    const { sundayOpen, fridayClose, maintenanceBreak } = spec.continuous;
    if (
      !TIME_RE.test(sundayOpen) ||
      !TIME_RE.test(fridayClose) ||
      !TIME_RE.test(maintenanceBreak.start) ||
      !TIME_RE.test(maintenanceBreak.end)
    ) {
      errors.push(`Invalid continuous session config on ${spec.mic}.`);
    } else {
      const friCloseMins = parseTimeToMinutes(fridayClose);
      const brkStart = parseTimeToMinutes(maintenanceBreak.start);
      const brkEnd = parseTimeToMinutes(maintenanceBreak.end);
      if (brkStart >= brkEnd) {
        errors.push(
          `Invalid continuous maintenanceBreak ordering on ${spec.mic}: ${maintenanceBreak.start} must be before ${maintenanceBreak.end}.`,
        );
      }
      if (friCloseMins > brkStart) {
        errors.push(
          `Invalid continuous fridayClose on ${spec.mic}: ${fridayClose} must be at or before maintenanceBreak.start (${maintenanceBreak.start}).`,
        );
      }
    }
  }

  for (const dateKey of Object.keys(spec.holidays)) {
    if (!isValidDateStr(dateKey)) {
      errors.push(`Invalid holiday date "${dateKey}" on ${spec.mic}.`);
    }
  }

  if (spec.earlyCloses) {
    for (const [dateKey, ec] of Object.entries(spec.earlyCloses)) {
      if (!isValidDateStr(dateKey)) {
        errors.push(`Invalid earlyClose date "${dateKey}" on ${spec.mic}.`);
      }
      if (Object.prototype.hasOwnProperty.call(spec.holidays, dateKey)) {
        errors.push(`earlyClose date "${dateKey}" on ${spec.mic} overlaps a holiday.`);
      }
      if (!TIME_RE.test(ec.close)) {
        errors.push(`Invalid earlyClose time "${ec.close}" for ${dateKey} on ${spec.mic}.`);
      } else {
        const earlyMins = parseTimeToMinutes(ec.close);
        const effReg = parseValidWindow(resolveEffectiveRegularForValidation(spec, dateKey));
        if (effReg && (earlyMins <= effReg.start || earlyMins >= effReg.end)) {
          errors.push(
            `earlyClose time "${ec.close}" for ${dateKey} on ${spec.mic} must be strictly inside regular session ${effReg.raw.start}-${effReg.raw.end}.`,
          );
        }
        if (ec.afterHours) {
          if (!TIME_RE.test(ec.afterHours.start) || !TIME_RE.test(ec.afterHours.end)) {
            errors.push(`Invalid earlyClose afterHours window for ${dateKey} on ${spec.mic}.`);
          } else {
            const postStart = parseTimeToMinutes(ec.afterHours.start);
            const postEnd = parseTimeToMinutes(ec.afterHours.end);
            if (postStart >= postEnd) {
              errors.push(
                `Invalid earlyClose afterHours ordering for ${dateKey} on ${spec.mic}: ${ec.afterHours.start} must be before ${ec.afterHours.end}.`,
              );
            } else if (postStart < earlyMins) {
              errors.push(
                `Invalid earlyClose afterHours window for ${dateKey} on ${spec.mic}: starts before early close (${ec.afterHours.start} < ${ec.close}).`,
              );
            }
          }
        }
      }
    }
  }

  return errors;
}

export function defineExchange(spec: ExchangeSpec): ExchangeSpec {
  return deepFreeze(spec);
}
