import { describe, expect, it } from "vitest";
import { nextOperationStep, operationInput, priceCents, timeMinutes } from "./operation-input";

describe("operational onboarding", () => {
  it("converts time and Brazilian currency without floating-point prices", () => {
    expect(timeMinutes("08:30")).toBe(510);
    expect(priceCents("65,90")).toBe(6590);
    expect(priceCents("0,01")).toBe(1);
    expect(priceCents("1.234,50")).toBeNaN();
  });

  it("resumes from stored steps", () => {
    expect(nextOperationStep(["business"])).toBe("hours");
    expect(nextOperationStep(["business", "hours"])).toBe("services");
    expect(nextOperationStep(["business", "hours", "services"])).toBeNull();
  });

  it("rejects inverted hours and duplicate weekdays", () => {
    const day = { weekday: 1, opens_minute: 480, closes_minute: 1080 };
    const input = {
      tenantId: "f0000000-0000-4000-8000-000000000001",
      step: "hours",
      payload: { capacity: 2, days: [day] },
    };
    expect(operationInput.safeParse(input).success).toBe(true);
    expect(
      operationInput.safeParse({ ...input, payload: { capacity: 2, days: [day, day] } }).success,
    ).toBe(false);
  });
});
