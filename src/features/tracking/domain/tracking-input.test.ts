import { describe, expect, it } from "vitest";
import {
  trackingToken,
  trackingMessage,
  trackingWhatsApp,
  trackingProjection,
} from "./tracking-input";

describe("tracking privacy and sharing", () => {
  it("requires an opaque 256-bit hex token", () => {
    expect(trackingToken.safeParse("a".repeat(64)).success).toBe(true);
    expect(trackingToken.safeParse("ABC1D23").success).toBe(false);
  });
  it("encodes the private fragment in the WhatsApp message", () => {
    const url = "https://example.invalid/?track=1#" + "a".repeat(64);
    const message = trackingMessage("ready", "Corolla", url);
    expect(message).toContain("pronto para retirada");
    const target = trackingWhatsApp("5571999999999", message);
    expect(new URL(target!).searchParams.get("text")).toBe(message);
    expect(trackingWhatsApp("invalid", message)).toBeNull();
  });
  it("strips unexpected private projection fields", () => {
    const result = trackingProjection.parse({
      business: "Example",
      vehicle: "Corolla",
      plate_masked: "ABC••23",
      state: "received",
      updated_at: "2026-12-16T00:00:00Z",
      timezone: "America/Bahia",
      scheduled_at: null,
      items: [{ name: "Lavagem", price_cents: 5000, quantity: 1 }],
      phone: "private",
    });
    expect(result).not.toHaveProperty("phone");
  });
});
