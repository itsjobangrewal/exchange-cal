import { EXCHANGES } from "../exchanges/index.js";
import {
  getSessionStatusForSpec,
  isEarlyCloseForSpec,
  isHolidayForSpec,
  isOpenForSpec,
  isTradingDayForSpec,
  nextCloseForSpec,
  nextOpenForSpec,
  tradingDaysBetweenForSpec,
} from "./create-calendar.js";
import type { ExchangeSpec, IsOpenOptions, SessionStatus } from "./types.js";

export function getExchange(mic: string): ExchangeSpec {
  const key = mic.toUpperCase();
  const registry: Record<string, ExchangeSpec> = EXCHANGES;
  const spec = Object.prototype.hasOwnProperty.call(registry, key) ? registry[key] : undefined;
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

function resolveSpec(exchange: string | ExchangeSpec): ExchangeSpec {
  return typeof exchange === "string" ? getExchange(exchange) : exchange;
}

export function isHoliday(exchange: string | ExchangeSpec, date: Date = new Date()): boolean {
  return isHolidayForSpec(resolveSpec(exchange), date);
}

export function isEarlyClose(exchange: string | ExchangeSpec, date: Date = new Date()): boolean {
  return isEarlyCloseForSpec(resolveSpec(exchange), date);
}

export function isTradingDay(exchange: string | ExchangeSpec, date: Date = new Date()): boolean {
  return isTradingDayForSpec(resolveSpec(exchange), date);
}

export function getSessionStatus(
  exchange: string | ExchangeSpec,
  date: Date = new Date(),
): SessionStatus {
  return getSessionStatusForSpec(resolveSpec(exchange), date);
}

export function isOpen(
  exchange: string | ExchangeSpec,
  date: Date = new Date(),
  options: IsOpenOptions = {},
): boolean {
  return isOpenForSpec(resolveSpec(exchange), date, options);
}

export function nextOpen(exchange: string | ExchangeSpec, date: Date = new Date()): Date {
  return nextOpenForSpec(resolveSpec(exchange), date);
}

export function nextClose(exchange: string | ExchangeSpec, date: Date = new Date()): Date {
  return nextCloseForSpec(resolveSpec(exchange), date);
}

export function tradingDaysBetween(
  exchange: string | ExchangeSpec,
  start: Date,
  end: Date,
): string[] {
  return tradingDaysBetweenForSpec(resolveSpec(exchange), start, end);
}
