import { describe, expect, it } from "vitest";
import { canCancelOperation, nextOperation, transitionInput } from "./agenda-input";

describe("operational state rules", () => {
  const id = "f0000000-0000-4000-8000-000000000001";
  const base = {
    tenantId: id,
    appointmentId: id,
    requestId: id,
    expected: "scheduled",
    next: "received",
    reason: "",
  };
  it("advances only one stage", () => {
    expect(nextOperation("scheduled")).toBe("received");
    expect(nextOperation("ready")).toBe("delivered");
    expect(nextOperation("delivered")).toBeNull();
    expect(transitionInput.safeParse({ ...base, next: "delivered" }).success).toBe(false);
  });
  it("requires a cancellation reason before service starts", () => {
    expect(canCancelOperation("received")).toBe(true);
    expect(canCancelOperation("in_service")).toBe(false);
    expect(transitionInput.safeParse({ ...base, next: "cancelled" }).success).toBe(false);
    expect(
      transitionInput.safeParse({ ...base, next: "cancelled", reason: "Cliente pediu" }).success,
    ).toBe(true);
  });
  it("rejects irrelevant reasons and accepts valid progression", () => {
    expect(transitionInput.safeParse(base).success).toBe(true);
    expect(transitionInput.safeParse({ ...base, reason: "Unexpected" }).success).toBe(false);
  });
});
