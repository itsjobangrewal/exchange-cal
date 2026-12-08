export type AssetClass = "equities" | "futures" | "multi";

export type SessionStatus =
  | "pre-market"
  | "regular"
  | "after-hours"
  | "maintenance"
  | "closed";

export interface SessionWindow {
  /** Local exchange start time in 24-hour HH:MM format */
  start: string;
  /** Local exchange end time in 24-hour HH:MM format */
  end: string;
}

export interface EarlyClose {
  /** Local exchange close time in 24-hour HH:MM format */
  close: string;
  /** Human-readable reason (e.g., "Day after Thanksgiving") */
  reason: string;
}

export interface ExchangeSpec {
  /** ISO-10383 Market Identifier Code (e.g., "XNYS", "XCME") */
  mic: string;
  /** Official exchange name */
  name: string;
  /** ISO 3166-1 alpha-2 country code */
  country: string;
  /** IANA timezone identifier (e.g., "America/New_York") */
  timezone: string;
  /** Primary asset class */
  assetClass: AssetClass;
  /** Trading weekdays (0 = Sunday ... 6 = Saturday) */
  weekdays: readonly number[];
  /** Regular trading hours */
  regular: SessionWindow;
  /** Optional pre-market session */
  preMarket?: SessionWindow;
  /** Optional after-hours session */
  afterHours?: SessionWindow;
  /**
   * For nearly-24h futures exchanges (e.g., CME Globex):
   * opens on Sunday at sundayOpen, runs continuously through Friday at fridayClose,
   * with a daily maintenanceBreak window.
   */
  continuous?: {
    sundayOpen: string;
    fridayClose: string;
    maintenanceBreak: SessionWindow;
  };
  /** Full-day market holidays keyed by YYYY-MM-DD */
  holidays: Record<string, string>;
  /** Early-close dates keyed by YYYY-MM-DD */
  earlyCloses?: Record<string, EarlyClose>;
}

export interface IsOpenOptions {
  /** Include pre-market and after-hours sessions (default: false) */
  includeExtended?: boolean;
}

export interface LocalDateTimeParts {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
  second: number;
  dateStr: string;
  minutesOfDay: number;
}
