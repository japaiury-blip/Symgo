import { describe, expect, it } from "vitest";
import { queryPolicy, tenantQueryKey } from "./query-policy";

describe("private query policy", () => {
  it("separates tenants and users in cache keys", () => {
    const key = tenantQueryKey("u1", "t1", "agenda");
    expect(key).not.toEqual(tenantQueryKey("u1", "t2", "agenda"));
    expect(key).not.toEqual(tenantQueryKey("u2", "t1", "agenda"));
  });

  it("rejects missing scope", () => {
    expect(() => tenantQueryKey("", "t1", "agenda")).toThrow();
    expect(() => tenantQueryKey("u1", "", "agenda")).toThrow();
  });

  it("does not treat critical values as fresh", () => {
    expect(queryPolicy.critical).toBe(0);
  });
});
