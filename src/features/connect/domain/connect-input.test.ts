import { describe, expect, it } from "vitest";
import { connectInput, normalizeWhatsapp } from "./connect-input";

describe("Connect configuration", () => {
  const draft = {
    tenantId: "f0000000-0000-4000-8000-000000000001",
    bio: "",
    theme: "midnight",
    showServices: true,
    showHours: true,
    whatsapp: "",
    address: "",
  };

  it("accepts optional contact fields", () => {
    expect(connectInput.safeParse(draft).success).toBe(true);
  });

  it("normalizes Brazilian contact numbers", () => {
    expect(normalizeWhatsapp("(71) 99999-9999")).toBe("5571999999999");
    expect(normalizeWhatsapp("+55 71 99999-9999")).toBe("5571999999999");
  });

  it("rejects unknown themes and invalid contacts", () => {
    expect(connectInput.safeParse({ ...draft, theme: "custom" }).success).toBe(false);
    expect(connectInput.safeParse({ ...draft, whatsapp: "123" }).success).toBe(false);
    expect(connectInput.safeParse({ ...draft, bio: "x".repeat(241) }).success).toBe(false);
  });
});
