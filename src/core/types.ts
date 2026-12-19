export type AssetClass = "equities" | "futures" | "multi";

export type SessionStatus =
  | "overnight"
  | "pre-market"
  | "regular"
  | "break"
  | "after-hours"
  | "maintenance"
  | "closed";

export interface SessionWindow {
  /** Local exchange start time in 24-hour HH:MM format */
  start: string;
  /** Local exchange end time in 24-hour HH:MM format */
  end: string;
}

export interface SessionOverride {
  /** Force a date open (even on weekends/holidays) or closed (even on normal trading days) */
  open?: boolean;
  /** Override regular trading hours for the date/season */
  regular?: SessionWindow;
  /** Override pre-market hours; null removes pre-market for the date/season */
  preMarket?: SessionWindow | null;
  /** Override after-hours session; null removes after-hours for the date/season */
  afterHours?: SessionWindow | null;
  /** Override intraday breaks inside the regular session */
  breaks?: readonly SessionWindow[];
}

export interface SeasonalSession extends SessionOverride {
  /** Inclusive start date in YYYY-MM-DD format */
  from: string;
  /** Inclusive end date in YYYY-MM-DD format */
  to: string;
}

export interface EarlyClose {
  /** Local exchange close time in 24-hour HH:MM format */
  close: string;
  /** Human-readable reason (e.g., "Day after Thanksgiving") */
  reason: string;
  /** Optional shortened after-hours window; omitted means no after-hours session. */
  afterHours?: SessionWindow;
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
  /** Optional intraday breaks inside the regular session (for example lunch). */
  breaks?: readonly SessionWindow[];
  /** Official exchange hours/holiday-calendar source used for this spec. */
  sourceUrl?: string;
  /** Last local calendar date (YYYY-MM-DD) covered by holiday/early-close data. */
  calendarThrough?: string;
  /** Optional overnight session; start > end crosses local midnight and belongs to next trade date */
  overnight?: SessionWindow;
  /** Optional pre-market session */
  preMarket?: SessionWindow;
  /** Optional after-hours session */
  afterHours?: SessionWindow;
  /** Single-date session overrides keyed by YYYY-MM-DD */
  sessionOverrides?: Record<string, SessionOverride>;
  /** Seasonal session overrides covering inclusive [from, to] YYYY-MM-DD date ranges */
  seasonalSessions?: readonly SeasonalSession[];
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
