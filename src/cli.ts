import {
  getExchange,
  getSessionStatus,
  isOpen,
  listExchanges,
  nextClose,
  nextOpen,
} from "./index.js";

const [, , command, micArg] = process.argv;

if (!command || command === "--help" || command === "-h") {
  console.log(`exchange-cal — Zero-dependency exchange & futures trading calendar

Usage:
  exchange-cal list
  exchange-cal status <MIC>   (e.g. XNYS, XNAS, XCME, XTSE, XNSE, XLON)`);
  process.exit(0);
}

if (command === "list") {
  for (const ex of listExchanges()) {
    console.log(`${ex.mic}  ${ex.country}  ${ex.timezone.padEnd(18)}  ${ex.name}`);
  }
  process.exit(0);
}

if (command === "status" && micArg) {
  const ex = getExchange(micArg);
  const now = new Date();
  const status = getSessionStatus(ex.mic, now);
  console.log(
    JSON.stringify(
      {
        mic: ex.mic,
        name: ex.name,
        timezone: ex.timezone,
        open: isOpen(ex.mic, now),
        status,
        nextOpen: nextOpen(ex.mic, now).toISOString(),
        nextClose: nextClose(ex.mic, now).toISOString(),
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

console.error(`Unknown command: ${command}`);
process.exit(1);
