import { describe, expect, it } from "vitest";
import { businessInput, suggestSlug } from "./business-input";

describe("first merchant setup", () => {
  const valid = { name: "Prime Estética", slug: "prime-estetica", timezone: "America/Bahia" };

  it("normalizes a suggested slug", () => {
    expect(suggestSlug("  Prime Estética & Lavagem! ")).toBe("prime-estetica-lavagem");
    expect(suggestSlug("a".repeat(100))).toHaveLength(63);
  });

  it("accepts a valid establishment", () => {
    expect(businessInput.safeParse(valid).success).toBe(true);
  });

  it("rejects reserved and invalid addresses", () => {
    expect(businessInput.safeParse({ ...valid, slug: "admin" }).success).toBe(false);
    expect(businessInput.safeParse({ ...valid, slug: "a--b" }).success).toBe(false);
  });

  it("rejects unknown timezones", () => {
    expect(businessInput.safeParse({ ...valid, timezone: "Bad/Timezone" }).success).toBe(false);
  });
});
