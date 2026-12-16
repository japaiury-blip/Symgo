import { describe, expect, it } from "vitest";
import { parsePaymentCents } from "./sale-input";

describe("manual payment input", () => {
  it("parses BRL decimals exactly", () => {
    expect(parsePaymentCents("30,05")).toBe(3005);
    expect(parsePaymentCents("0,01")).toBe(1);
    expect(parsePaymentCents("80")).toBe(8000);
  });
  it("rejects zero, negative, fractional cents and malformed amounts", () => {
    for (const value of ["0", "-10", "1,999", "1e3", "1.000,00", "99999999", ""]) {
      expect(parsePaymentCents(value)).toBeNull();
    }
  });
});
