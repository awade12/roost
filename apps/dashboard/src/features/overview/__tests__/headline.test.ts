import { describe, expect, it } from "vitest";
import { attentionLine, playersLine } from "../Headline.tsx";

const line = (regressed: number, fresh: number, open: number) => attentionLine({ issues: { regressed, new: fresh }, reports: { open } });

describe("attentionLine", () => {
  it("says what needs attention", () => {
    expect(line(1, 2, 12)).toBe("1 issue came back and 2 are new this week. 12 player reports are waiting.");
    expect(line(0, 1, 1)).toBe("1 issue is new this week. 1 player report is waiting.");
    expect(line(0, 2, 0)).toBe("2 issues are new this week. No player reports waiting.");
  });

  it("says when all is quiet", () => {
    expect(line(0, 0, 0)).toBe("No new issues this week. No player reports waiting.");
  });
});

describe("playersLine", () => {
  it("compares with last week", () => {
    expect(playersLine({ value: 518, change: 0.257 }, 9)).toBe("518 players a day, 25.7% more than last week");
    expect(playersLine({ value: 1, change: -0.5 }, 9)).toBe("1 player a day, 50.0% fewer than last week");
  });

  it("doesn't say 0 players on a game's first day", () => {
    expect(playersLine({ value: 0, change: null }, 1)).toBe("1 player so far today");
    expect(playersLine({ value: 0, change: -1 }, 0)).toBe("No players this week");
  });
});
