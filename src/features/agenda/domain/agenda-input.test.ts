import { describe, expect, it } from "vitest";
import { bookingInput, minuteLabel, normalizePlate, vehicleLookupInput } from "./agenda-input";

describe("agenda input", () => {
  const id = "f0000000-0000-4000-8000-000000000001";
  it("normalizes Brazilian vehicle plates", () => {
    expect(normalizePlate("abc-1d23")).toBe("ABC1D23");
    expect(vehicleLookupInput.safeParse({ tenantId: id, plate: "ABC1234" }).success).toBe(true);
    expect(vehicleLookupInput.safeParse({ tenantId: id, plate: "ABC" }).success).toBe(false);
  });
  it("formats a slot in local minutes", () => {
    expect(minuteLabel(510)).toBe("08:30");
  });
  it("rejects out-of-range booking minutes", () => {
    const input = {
      tenantId: id,
      day: "2026-12-16",
      serviceIds: [id],
      vehicleId: id,
      customerId: id,
      requestId: id,
    };
    expect(bookingInput.safeParse({ ...input, startMinute: 480 }).success).toBe(true);
    expect(bookingInput.safeParse({ ...input, startMinute: 1440 }).success).toBe(false);
    expect(bookingInput.safeParse({ ...input, serviceIds: [], startMinute: 480 }).success).toBe(
      false,
    );
    expect(
      bookingInput.safeParse({ ...input, serviceIds: [id, id], startMinute: 480 }).success,
    ).toBe(false);
  });
});
