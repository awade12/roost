import { describe, expect, it } from "vitest";
import { fitLabel, labelsCollide, labelSpan, xLabelIndexes, yTicks } from "../scale.ts";

describe("yTicks", () => {
  it("never splits a count into fractions", () => {
    expect(yTicks(1)).toEqual([0, 1]);
    expect(yTicks(2)).toEqual([0, 1, 2]);
    expect(yTicks(4)).toEqual([0, 2, 4, 6]);
    expect(yTicks(577)).toEqual([0, 200, 400, 600]);
  });
});

describe("xLabelIndexes", () => {
  it("keeps dates the same distance apart", () => {
    expect(xLabelIndexes(30)).toEqual([0, 7, 14, 21, 29]);
    expect(xLabelIndexes(24)).toEqual([0, 6, 12, 18, 23]);
    expect(xLabelIndexes(3)).toEqual([0, 1, 2]);
  });
  it("always ends on the last one, without repeats", () => {
    for (let n = 1; n <= 100; n++) {
      for (const count of [3, 5]) {
        const at = xLabelIndexes(n, count);
        expect(at.at(-1)).toBe(n - 1);
        expect(new Set(at).size).toBe(at.length);
      }
    }
  });
});

describe("chart labels", () => {
  const today = labelSpan("Today so far", 325, "end");

  it("spots a version label running into today's on a phone", () => {
    expect(labelsCollide(labelSpan("1.4.2 came out", 235, "middle"), today)).toBe(true);
    expect(labelsCollide(labelSpan("1.4.2 came out", 120, "middle"), today)).toBe(false);
  });

  it("keeps a very long version inside the chart", () => {
    const label = fitLabel("2026.12.28-nightly+build.98765432-very-long-hash came out", 300, 40, 325);
    const [from, to] = labelSpan(label.text, label.x, "middle");
    expect(label.text.endsWith("…")).toBe(true);
    expect(from).toBeGreaterThanOrEqual(40);
    expect(to).toBeLessThanOrEqual(325);
  });
});
