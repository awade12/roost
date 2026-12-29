import { describe, expect, it } from "vitest";
import { ruleText } from "../rule-text.ts";

const envs = [{ id: "e1", name: "production" }];
const channels = [
  { id: "c1", name: "#crashes" },
  { id: "c2", name: "On-call" },
];
const rule = { trigger: "new_issue" as const, kinds: ["crash" as const, "error" as const], threshold: 50, windowMinutes: 60, environmentId: "e1", channelIds: ["c1", "c2"] };

describe("ruleText", () => {
  it("says what, where and who", () => {
    expect(ruleText(rule, envs, channels)).toBe("The first time a crash or error shows up in production, tells #crashes and On-call");
  });

  it("covers fixed issues coming back and spikes", () => {
    expect(ruleText({ ...rule, trigger: "regression", kinds: ["crash"] }, envs, channels)).toBe("When a fixed crash comes back in production, tells #crashes and On-call");
    expect(ruleText({ ...rule, trigger: "spike", kinds: ["error"], channelIds: ["c1"] }, envs, channels)).toBe("When an error happens 50 times in 60 minutes in production, tells #crashes");
  });

  it("says when nobody would hear it", () => {
    expect(ruleText({ ...rule, channelIds: ["gone"] }, envs, channels)).toContain("nobody hears it");
  });
});
