import { describe, expect, it } from "vitest";
import { parsePaymentCents, reversePaymentInput, voidSaleInput } from "./sale-input";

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

describe("financial correction input", () => {
  const id = "123e4567-e89b-42d3-a456-426614174000";
  const base = { tenantId: id, saleId: id, reason: "  Registro incorreto  " };

  it("validates and trims a correction reason", () => {
    expect(voidSaleInput.parse(base).reason).toBe("Registro incorreto");
    expect(reversePaymentInput.parse({ ...base, paymentId: id, requestId: id }).reason).toBe(
      "Registro incorreto",
    );
  });

  it("rejects short reasons, oversized reasons and invalid references", () => {
    expect(voidSaleInput.safeParse({ ...base, reason: "  " }).success).toBe(false);
    expect(voidSaleInput.safeParse({ ...base, reason: "x".repeat(241) }).success).toBe(false);
    expect(reversePaymentInput.safeParse({ ...base, paymentId: "invalid", requestId: id }).success).toBe(
      false,
    );
    expect(reversePaymentInput.safeParse({ ...base, paymentId: id }).success).toBe(false);
  });
});
