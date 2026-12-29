import { describe, expect, it } from "vitest";
import { smoothPath } from "../path.ts";

const ys = (path: string) => [...path.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]));

describe("smoothPath", () => {
  it("passes through every point", () => {
    const path = smoothPath([[0, 10], [10, 0], [20, 30]]);
    expect(path.startsWith("M0.0,10.0")).toBe(true);
    expect(path).toContain(" 10.0,0.0");
    expect(path.endsWith(" 20.0,30.0")).toBe(true);
  });

  it("never goes past the highest or lowest value", () => {
    const values = [5, 80, 82, 3, 3, 60];
    const all = ys(smoothPath(values.map((y, i) => [i * 10, y] as const)));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...all)).toBeLessThanOrEqual(82);
  });

  it("handles no points and one point", () => {
    expect(smoothPath([])).toBe("");
    expect(smoothPath([[4, 2]])).toBe("M4.0,2.0");
  });
});
