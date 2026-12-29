import { describe, expect, it } from "vitest";
import { keepWithin } from "../query-client.ts";

describe("keepWithin", () => {
  it("keeps the last result when only a filter changed", () => {
    expect(keepWithin("env-a")(["old"], { queryKey: ["players", "env-a", "bar"] })).toEqual(["old"]);
  });

  it("drops the last result when the game changed", () => {
    expect(keepWithin("env-b")(["old"], { queryKey: ["players", "env-a", "bar"] })).toBeUndefined();
  });

  it("has nothing to keep on the first load", () => {
    expect(keepWithin("env-a")(undefined, undefined)).toBeUndefined();
  });
});
