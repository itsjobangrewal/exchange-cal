import type { ExchangeSpec } from "../core/types.js";
import { XCME } from "./xcme.js";
import { XLON } from "./xlon.js";
import { XNAS } from "./xnas.js";
import { XNSE } from "./xnse.js";
import { XNYS } from "./xnys.js";
import { XTSE } from "./xtse.js";

export { XCME, XLON, XNAS, XNSE, XNYS, XTSE };

export const EXCHANGES: Record<string, ExchangeSpec> = {
  XNYS,
  XNAS,
  XCME,
  XTSE,
  XNSE,
  XLON,
};
