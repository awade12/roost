import type { AlertRule, IssueKind } from "./api/use-alerts.ts";

export const KIND_LABEL: Record<IssueKind, string> = { crash: "Crashes", error: "Errors", message: "Messages" };
const ONE: Record<IssueKind, string> = { crash: "crash", error: "error", message: "message" };

type Rule = Pick<AlertRule, "trigger" | "kinds" | "threshold" | "windowMinutes" | "environmentId" | "channelIds">;
type Named = { id: string; name: string };

/** "a", "a or b", "a, b or c". */
const list = (items: string[], word: string) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`);

/** A rule as one sentence: "The first time a crash or error shows up in production, tells #crashes". */
export function ruleText(rule: Rule, environments: Named[], channels: Named[]): string {
  const kinds = list(rule.kinds.map((k) => ONE[k]), "or");
  const a = /^[aeiou]/.test(kinds) ? "an" : "a";
  const where = `in ${environments.find((e) => e.id === rule.environmentId)?.name ?? "a deleted environment"}`;
  const when: Record<Rule["trigger"], string> = {
    new_issue: `The first time ${a} ${kinds} shows up ${where}`,
    regression: `When a fixed ${kinds} comes back ${where}`,
    spike: `When ${a} ${kinds} happens ${rule.threshold} times in ${rule.windowMinutes} minutes ${where}`,
  };
  const who = list(channels.filter((c) => rule.channelIds.includes(c.id)).map((c) => c.name), "and");
  return `${when[rule.trigger]}, ${who ? `tells ${who}` : "but no channel is set, so nobody hears it"}`;
}
