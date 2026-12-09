import type { ExchangeSpec } from "./types.js";

const MIC_RE = /^[A-Z0-9]{4}$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateExchangeSpec(spec: ExchangeSpec): string[] {
  const errors: string[] = [];

  if (!MIC_RE.test(spec.mic)) {
    errors.push(`Invalid MIC "${spec.mic}": expected 4 uppercase alphanumeric chars.`);
  }
  if (!COUNTRY_RE.test(spec.country)) {
    errors.push(`Invalid country "${spec.country}": expected ISO 3166-1 alpha-2.`);
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: spec.timezone });
  } catch {
    errors.push(`Invalid IANA timezone "${spec.timezone}".`);
  }

  if (!TIME_RE.test(spec.regular.start) || !TIME_RE.test(spec.regular.end)) {
    errors.push(`Invalid regular session window on ${spec.mic}.`);
  }
  if (
    spec.preMarket &&
    (!TIME_RE.test(spec.preMarket.start) || !TIME_RE.test(spec.preMarket.end))
  ) {
    errors.push(`Invalid preMarket window on ${spec.mic}.`);
  }
  if (
    spec.afterHours &&
    (!TIME_RE.test(spec.afterHours.start) || !TIME_RE.test(spec.afterHours.end))
  ) {
    errors.push(`Invalid afterHours window on ${spec.mic}.`);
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
    }
  }

  for (const dateKey of Object.keys(spec.holidays)) {
    if (!DATE_RE.test(dateKey)) {
      errors.push(`Invalid holiday date "${dateKey}" on ${spec.mic}.`);
    }
  }
  if (spec.earlyCloses) {
    for (const [dateKey, ec] of Object.entries(spec.earlyCloses)) {
      if (!DATE_RE.test(dateKey)) {
        errors.push(`Invalid earlyClose date "${dateKey}" on ${spec.mic}.`);
      }
      if (!TIME_RE.test(ec.close)) {
        errors.push(`Invalid earlyClose time "${ec.close}" for ${dateKey} on ${spec.mic}.`);
      }
    }
  }

  return errors;
}

export function defineExchange(spec: ExchangeSpec): ExchangeSpec {
  return Object.freeze(spec);
}
