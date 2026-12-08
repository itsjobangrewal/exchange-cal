import { defineExchange } from "../core/validate.js";
import { XNYS } from "./xnys.js";

export const XNAS = defineExchange({
  ...XNYS,
  mic: "XNAS",
  name: "NASDAQ Stock Market",
});
