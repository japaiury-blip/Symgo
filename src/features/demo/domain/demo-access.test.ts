import { describe, expect, it } from "vitest";
import { shouldOpenDemo } from "./demo-access";

const preview = "id-preview--36e0ce83-742a-430b-8011-e9b724cbd684.lovable.app";

describe("demo entry selection", () => {
  it("opens the isolated demo on the exact preview host without query parameters", () => {
    expect(shouldOpenDemo(preview, "")).toBe(true);
    expect(shouldOpenDemo(preview, "?demo=1")).toBe(true);
  });

  it("keeps other hosts in the normal flow unless the demo is explicitly requested", () => {
    expect(shouldOpenDemo("symgo.lovable.app", "")).toBe(false);
    expect(shouldOpenDemo(preview + ".example.invalid", "")).toBe(false);
    expect(shouldOpenDemo("localhost", "?demo=1")).toBe(true);
  });

  it("preserves the normal flow for authentication callbacks and explicit opt-out", () => {
    expect(shouldOpenDemo(preview, "?demo=0")).toBe(false);
    expect(shouldOpenDemo(preview, "?demo=1&code=test")).toBe(false);
    expect(shouldOpenDemo(preview, "?error=denied")).toBe(false);
    expect(shouldOpenDemo(preview, "?error_code=test")).toBe(false);
  });
});
