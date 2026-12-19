import type { LocalDateTimeParts } from "./types.js";

const MS_PER_DAY = 86_400_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_MINUTE = 60_000;

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = formatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(timeZone, fmt);
  }
  return fmt;
}

export function assertValidDate(date: Date): void {
  if (Object.prototype.toString.call(date) !== "[object Date]") {
    throw new TypeError("Expected a Date instance.");
  }
  if (!Number.isFinite(date.getTime())) {
    throw new RangeError("Invalid Date.");
  }
}

function formatDateStr(year: number, month: number, day: number): string {
  const sign = year < 0 ? "-" : "";
  const yy = String(Math.abs(year)).padStart(4, "0");
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${sign}${yy}-${mm}-${dd}`;
}

// Howard Hinnant's Gregorian calendar algorithms (allocation-free, no 1900 quirk)
function daysFromCivil(y: number, m: number, d: number): number {
  const yr = m <= 2 ? y - 1 : y;
  const era = Math.floor(yr / 400);
  const yoe = yr - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function civilFromDays(z: number): [number, number, number] {
  const zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  return [m <= 2 ? y + 1 : y, m, d];
}

export function dateStrToEpochDay(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number) as [number, number, number];
  return daysFromCivil(y, m, d);
}

export function epochDayToDateStr(epochDay: number): string {
  const [y, m, d] = civilFromDays(epochDay);
  return formatDateStr(y, m, d);
}

export function weekdayOfEpochDay(epochDay: number): number {
  return (((epochDay + 4) % 7) + 7) % 7;
}

export function parseTimeToMinutes(timeStr: string): number {
  const parts = timeStr.split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  return h * 60 + m;
}

export function minutesToTimeStr(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getLocalParts(date: Date, timeZone: string): LocalDateTimeParts {
  assertValidDate(date);
  const parts = getFormatter(timeZone).formatToParts(date);
  let year = 0;
  let month = 0;
  let day = 0;
  let weekday = 0;
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    switch (part.type) {
      case "year":
        year = Number(part.value);
        break;
      case "month":
        month = Number(part.value);
        break;
      case "day":
        day = Number(part.value);
        break;
      case "weekday":
        weekday = WEEKDAY_MAP[part.value] ?? 0;
        break;
      case "hour":
        hour = Number(part.value) % 24;
        break;
      case "minute":
        minute = Number(part.value);
        break;
      case "second":
        second = Number(part.value);
        break;
    }
  }

  return {
    year,
    month,
    day,
    weekday,
    hour,
    minute,
    second,
    dateStr: formatDateStr(year, month, day),
    minutesOfDay: hour * 60 + minute,
  };
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  return epochDayToDateStr(dateStrToEpochDay(dateStr) + days);
}

export function weekdayOfDateStr(dateStr: string): number {
  return weekdayOfEpochDay(dateStrToEpochDay(dateStr));
}

function getLocalAsUtcMs(utcMs: number, timeZone: string): number {
  const p = getLocalParts(new Date(utcMs), timeZone);
  return (
    daysFromCivil(p.year, p.month, p.day) * MS_PER_DAY +
    p.hour * MS_PER_HOUR +
    p.minute * MS_PER_MINUTE +
    p.second * 1000
  );
}

function getOffsetMs(utcMs: number, timeZone: string): number {
  return getLocalAsUtcMs(utcMs, timeZone) - utcMs;
}

export function localDateTimeToUtc(dateStr: string, timeStr: string, timeZone: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number) as [number, number, number];
  const [hh, mm] = timeStr.split(":").map(Number) as [number, number];
  const targetLocalMs = daysFromCivil(y, m, d) * MS_PER_DAY + hh * MS_PER_HOUR + mm * MS_PER_MINUTE;

  const probeOffsets = [-36, -12, 0, 12, 36];
  const candidateSet = new Set<number>();
  for (const h of probeOffsets) {
    const off = getOffsetMs(targetLocalMs + h * MS_PER_HOUR, timeZone);
    candidateSet.add(targetLocalMs - off);
  }
  const candidates = [...candidateSet].sort((a, b) => a - b);

  // Return the earliest UTC instant that maps back to the target local time
  // (for DST folds, this deterministically picks the first occurrence).
  for (const cand of candidates) {
    if (getLocalAsUtcMs(cand, timeZone) === targetLocalMs) {
      return new Date(cand);
    }
  }

  // DST gap: no instant maps to targetLocalMs. Find the exact transition instant
  // (first valid instant after the gap) between a pre-transition and post-transition candidate.
  for (let i = 0; i < candidates.length - 1; i++) {
    let lo = candidates[i] as number;
    let hi = candidates[i + 1] as number;
    const offLo = getOffsetMs(lo, timeZone);
    const offHi = getOffsetMs(hi, timeZone);
    if (offLo === offHi) continue;

    if (
      getLocalAsUtcMs(lo, timeZone) < targetLocalMs &&
      getLocalAsUtcMs(hi, timeZone) > targetLocalMs
    ) {
      while (hi - lo > 1000) {
        const mid = lo + Math.floor((hi - lo) / 2000) * 1000;
        if (getOffsetMs(mid, timeZone) === offLo) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      return new Date(hi);
    }
  }

  return new Date(candidates[candidates.length - 1] as number);
}
