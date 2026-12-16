import { describe, expect, it } from "vitest";
import { authInput, callbackInput } from "./auth-input";

describe("authentication input", () => {
  it("accepts an existing short password at login", () => {
    expect(
      authInput.safeParse({ mode: "login", email: "a@example.invalid", password: "old" }).success,
    ).toBe(true);
  });
  it("requires a stronger password when creating or recovering an account", () => {
    expect(
      authInput.safeParse({ mode: "signup", email: "a@example.invalid", password: "short" })
        .success,
    ).toBe(false);
    expect(
      authInput.safeParse({ mode: "new-password", password: "long-test-password" }).success,
    ).toBe(true);
  });
  it("rejects invalid email and oversized callback", () => {
    expect(authInput.safeParse({ mode: "reset", email: "not-email" }).success).toBe(false);
    expect(callbackInput.safeParse({ code: "a".repeat(2049) }).success).toBe(false);
  });
});
