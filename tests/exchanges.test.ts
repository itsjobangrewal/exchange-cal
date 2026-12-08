import { describe, expect, it } from "vitest";
import { EXCHANGES, validateExchangeSpec } from "../src/index.js";

describe("Exchange specs", () => {
  for (const [mic, spec] of Object.entries(EXCHANGES)) {
    it(`${mic} passes schema validation`, () => {
      expect(spec.mic).toBe(mic);
      expect(validateExchangeSpec(spec)).toEqual([]);
    });
  }
});
