import { describe, expect, it } from "vitest";
import { functionName, issueTitle } from "../issue-title.ts";
import { parseStack } from "../stack.ts";
import { beforeText, timesText } from "../wording.ts";

describe("issue titles", () => {
  it("names the function from any culprit shape", () => {
    expect(functionName("ShopScreen (index.bundle:4021:31)")).toBe("ShopScreen");
    expect(functionName("game::pathfind::astar (pathfind.rs)")).toBe("astar");
    expect(functionName("TextureAtlas.load (atlas.ts)")).toBe("TextureAtlas.load");
    expect(functionName("a.b.c.Shop.open (shop.ts)")).toBe("Shop.open");
    expect(functionName("load@app.js")).toBe("load");
  });

  it("falls back to the type alone", () => {
    for (const culprit of [null, "? (app.js)", "<anonymous> (app.js)", "app.js"]) {
      expect(issueTitle({ type: "TypeError", culprit })).toBe("TypeError");
    }
  });
});

describe("parseStack", () => {
  it("reads V8 and Safari frames and skips the message the page already shows", () => {
    const heading = "TypeError: a\nsecond line";
    expect(parseStack("TypeError: a\nsecond line\n    at async load (app.ts:4:2)\n    at app.ts:9:1", heading)).toEqual({
      intro: [],
      lines: [
        { fn: "load", at: "app.ts:4:2" },
        { fn: "(unnamed)", at: "app.ts:9:1" },
      ],
    });
    expect(parseStack("tick@ai.js:2:1", "")?.lines).toEqual([{ fn: "tick", at: "ai.js:2:1" }]);
  });

  it("joins a Rust function with the place under it and keeps text the page doesn't show", () => {
    expect(parseStack("panicked at src/main.rs:4\n   0: game::run\n             at src/main.rs:4:5\n   1: main", "panic: boom")).toEqual({
      intro: ["panicked at src/main.rs:4"],
      lines: [
        { fn: "game::run", at: "src/main.rs:4:5" },
        { fn: "main", at: "" },
      ],
    });
  });

  it("gives up rather than drop a line it can't read", () => {
    expect(parseStack("Error: x\n at load (a.ts:1:1)\nCaused by: disk full", "Error: x")).toBeNull();
    expect(parseStack("Error: x", "Error: x")).toBeNull();
  });
});

describe("wording", () => {
  it("says how long before, in a unit people read", () => {
    expect([6100, 725_000, 3_600_000, 200_000_000, -5].map(beforeText)).toEqual(["6.1s before", "12 min before", "1 hour before", "2 days before", "0.0s before"]);
  });

  it("counts crashes and other events", () => {
    expect(timesText("crash", 1, "1")).toBe("1 crash");
    expect(timesText("crash", 1200, "1,200")).toBe("1,200 crashes");
    expect(timesText("error", 1, "1")).toBe("once");
    expect(timesText("message", 20, "20")).toBe("20 times");
  });
});
