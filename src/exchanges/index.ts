import type { ExchangeSpec } from "../core/types.js";
import { BVMF } from "./bvmf.js";
import { XASX } from "./xasx.js";
import { XBOM } from "./xbom.js";
import { XCME } from "./xcme.js";
import { XETR } from "./xetr.js";
import { XHKG } from "./xhkg.js";
import { XJSE } from "./xjse.js";
import { XKRX } from "./xkrx.js";
import { XLON } from "./xlon.js";
import { XNAS } from "./xnas.js";
import { XNSE } from "./xnse.js";
import { XNYS } from "./xnys.js";
import { XPAR } from "./xpar.js";
import { XSES } from "./xses.js";
import { XSHG } from "./xshg.js";
import { XSWX } from "./xswx.js";
import { XTKS } from "./xtks.js";
import { XTSE } from "./xtse.js";

export {
  BVMF,
  XASX,
  XBOM,
  XCME,
  XETR,
  XHKG,
  XJSE,
  XKRX,
  XLON,
  XNAS,
  XNSE,
  XNYS,
  XPAR,
  XSES,
  XSHG,
  XSWX,
  XTKS,
  XTSE,
};

export const EXCHANGES = {
  XNYS,
  XNAS,
  XCME,
  XTSE,
  XNSE,
  XLON,
  XETR,
  XTKS,
  XHKG,
  XASX,
  XKRX,
  XPAR,
  XSWX,
  XSES,
  BVMF,
  XBOM,
  XJSE,
  XSHG,
} satisfies Record<string, ExchangeSpec>;
