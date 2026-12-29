import { describe, expect, it } from "vitest";
import { byDay, dayName, formatLongDay, formatShortDay } from "../format.ts";

const now = new Date("2026-03-01T00:30:00Z");

describe("dayName", () => {
  it("counts days in UTC, across a month's end", () => {
    expect(dayName(new Date("2026-03-01T00:01:00Z"), true, now)).toBe("Today");
    expect(dayName(new Date("2026-02-28T23:59:00Z"), true, now)).toBe("Yesterday");
    expect(dayName(new Date("2026-02-27T12:00:00Z"), true, now)).toBe("Fri, Feb 27");
  });
});

describe("byDay", () => {
  it("splits a sorted list where the day changes, and loses nothing", () => {
    const times = ["2026-02-20T10:00:00Z", "2026-02-20T01:00:00Z", "2026-02-19T23:00:00Z"];
    const groups = byDay(times, (t) => new Date(t), true);
    expect(groups.map((g) => g.items.length)).toEqual([2, 1]);
    expect(groups.flatMap((g) => g.items)).toEqual(times);
  });
});

describe("formatShortDay and formatLongDay", () => {
  // The events chart gets its days as timestamps, which crashed the page on 7 and 30 days.
  it("take a plain day or the timestamp it starts at", () => {
    for (const day of ["2026-12-22", "2026-12-22T00:00:00Z"]) {
      expect(formatShortDay(day)).toBe("Dec 22");
      expect(formatLongDay(day)).toBe("Tue, Dec 22");
    }
  });
});
