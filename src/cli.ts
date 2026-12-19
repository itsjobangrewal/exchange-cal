import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getExchange,
  getSessionStatus,
  isOpen,
  listExchanges,
  nextClose,
  nextOpen,
} from "./index.js";

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

const DEFAULT_IO: CliIo = {
  stdout: (text) => console.log(text),
  stderr: (text) => console.error(text),
};

function readVersion(): string {
  const pkgPath = new URL("../package.json", import.meta.url);
  const raw = readFileSync(pkgPath, "utf8");
  const parsed = JSON.parse(raw) as { version?: string };
  return parsed.version ?? "0.0.0";
}

function formatSingleLineError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  return message.replace(/\s+/g, " ").trim();
}

function formatLocalTime(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const map = new Map(parts.map((p) => [p.type, p.value]));
  const year = map.get("year") ?? "0000";
  const month = map.get("month") ?? "00";
  const day = map.get("day") ?? "00";
  const rawHour = map.get("hour") ?? "00";
  const hour = rawHour === "24" ? "00" : rawHour;
  const minute = map.get("minute") ?? "00";
  const second = map.get("second") ?? "00";

  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
}

function getHelpText(): string {
  const mics = listExchanges()
    .map((ex) => ex.mic)
    .join(", ");

  return `exchange-cal — Zero-dependency exchange & futures trading calendar

Usage:
  exchange-cal list
  exchange-cal status <MIC> [--date <ISO>]
  exchange-cal --version | -v
  exchange-cal --help | -h

Supported MICs:
  ${mics}

Run "exchange-cal list" for full details.`;
}

function getListHelpText(): string {
  return `Usage: exchange-cal list

Lists all built-in exchanges with MIC, country, IANA timezone, and name.`;
}

function getStatusHelpText(): string {
  return `Usage: exchange-cal status <MIC> [--date <ISO>]

Prints JSON session status for an exchange MIC at the given ISO-8601 timestamp (default: now).

Options:
  --date <ISO>   ISO-8601 date/time to evaluate (for example 2026-01-02T15:00:00Z)
  --help, -h     Show this help message`;
}

function parseDateArg(value: string): Date {
  const date = new Date(value);
  if (!value.trim() || Number.isNaN(date.getTime())) {
    throw new Error(`Invalid --date value "${value}". Expected an ISO-8601 date/time.`);
  }
  return date;
}

function parseStatusArgs(
  args: string[],
): { help: true } | { help: false; mic: string; date: Date } {
  let mic: string | undefined;
  let dateValue: string | undefined;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? "";
    if (arg === "--help" || arg === "-h") {
      return { help: true };
    }
    if (arg === "--date") {
      if (dateValue !== undefined) {
        throw new Error("Duplicate --date option.");
      }
      const next = args[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error("Missing value for --date. Expected an ISO-8601 date/time.");
      }
      dateValue = next;
      i += 1;
      continue;
    }
    if (arg.startsWith("--date=")) {
      if (dateValue !== undefined) {
        throw new Error("Duplicate --date option.");
      }
      dateValue = arg.slice("--date=".length);
      if (!dateValue) {
        throw new Error("Missing value for --date. Expected an ISO-8601 date/time.");
      }
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    }
    if (mic !== undefined) {
      throw new Error(`Unexpected extra argument: ${arg}`);
    }
    mic = arg;
  }

  if (!mic) {
    throw new Error(
      "Missing required <MIC> argument. Usage: exchange-cal status <MIC> [--date <ISO>]",
    );
  }

  const date = dateValue !== undefined ? parseDateArg(dateValue) : new Date();
  return { help: false, mic, date };
}

export function runCli(argv: string[], io: CliIo = DEFAULT_IO): number {
  try {
    const [command, ...rest] = argv;

    if (!command || command === "--help" || command === "-h" || command === "help") {
      if (command === "help" && rest.length > 0) {
        io.stderr(`Unexpected extra argument: ${rest[0]}`);
        return 1;
      }
      io.stdout(getHelpText());
      return 0;
    }

    if (command === "--version" || command === "-v") {
      if (rest.length > 0) {
        io.stderr(`Unexpected extra argument: ${rest[0]}`);
        return 1;
      }
      io.stdout(readVersion());
      return 0;
    }

    if (command === "list") {
      if (rest.length === 1 && (rest[0] === "--help" || rest[0] === "-h")) {
        io.stdout(getListHelpText());
        return 0;
      }
      if (rest.length > 0) {
        const first = rest[0] ?? "";
        const label = first.startsWith("-") ? "option" : "argument";
        io.stderr(`Unexpected ${label} for list: ${first}`);
        return 1;
      }

      const exchanges = listExchanges();
      const micWidth = Math.max(...exchanges.map((ex) => ex.mic.length), 0);
      const countryWidth = Math.max(...exchanges.map((ex) => ex.country.length), 0);
      const tzWidth = Math.max(...exchanges.map((ex) => ex.timezone.length), 0);

      for (const ex of exchanges) {
        io.stdout(
          `${ex.mic.padEnd(micWidth)}  ${ex.country.padEnd(countryWidth)}  ${ex.timezone.padEnd(tzWidth)}  ${ex.name}`,
        );
      }
      return 0;
    }

    if (command === "status") {
      const parsed = parseStatusArgs(rest);
      if (parsed.help) {
        io.stdout(getStatusHelpText());
        return 0;
      }

      const ex = getExchange(parsed.mic);
      const status = getSessionStatus(ex.mic, parsed.date);
      io.stdout(
        JSON.stringify(
          {
            mic: ex.mic,
            name: ex.name,
            timezone: ex.timezone,
            open: isOpen(ex.mic, parsed.date),
            status,
            localTime: formatLocalTime(parsed.date, ex.timezone),
            nextOpen: nextOpen(ex.mic, parsed.date).toISOString(),
            nextClose: nextClose(ex.mic, parsed.date).toISOString(),
          },
          null,
          2,
        ),
      );
      return 0;
    }

    if (command.startsWith("-")) {
      io.stderr(`Unknown option: ${command}`);
      return 1;
    }

    io.stderr(`Unknown command: ${command}`);
    return 1;
  } catch (err) {
    io.stderr(`Error: ${formatSingleLineError(err)}`);
    return 1;
  }
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return resolve(entry) === fileURLToPath(import.meta.url);
}

if (isExecutedDirectly()) {
  process.exitCode = runCli(process.argv.slice(2));
}
