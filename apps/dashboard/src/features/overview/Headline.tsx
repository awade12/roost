import { formatChange, formatNumber } from "../../lib/format.ts";
import type { OverviewData } from "./api/use-overview.ts";

type Counts = { issues: { new: number; regressed: number }; reports: { open: number } };

export function playersLine({ value, change }: OverviewData["summary"]["players"], today: number): string {
  // The average only covers full days, so a game's first day would read "0 players".
  if (value === 0) return today > 0 ? `${formatNumber(today)} ${today === 1 ? "player" : "players"} so far today` : "No players this week";
  const players = `${formatNumber(value)} ${value === 1 ? "player" : "players"} a day`;
  if (change === null) return players;
  const percent = formatChange(change).slice(1);
  if (percent === "0.0%") return `${players}, same as last week`;
  return `${players}, ${percent} ${change > 0 ? "more" : "fewer"} than last week`;
}

/** What needs attention, in a sentence or two. */
export function attentionLine({ issues, reports }: Counts): string {
  const count = (n: number) => `${formatNumber(n)} ${n === 1 ? "issue" : "issues"}`;
  const back = issues.regressed > 0 && `${count(issues.regressed)} came back`;
  // "2 are new" only reads right after "1 issue came back".
  const fresh = issues.new > 0 && `${back ? formatNumber(issues.new) : count(issues.new)} ${issues.new === 1 ? "is" : "are"} new this week`;
  const crashes = [back, fresh].filter(Boolean);
  const wrote = `${formatNumber(reports.open)} player ${reports.open === 1 ? "report is" : "reports are"} waiting.`;
  return `${crashes.length ? `${crashes.join(" and ")}.` : "No new issues this week."} ${reports.open > 0 ? wrote : "No player reports waiting."}`;
}

/** The two things you open this page for: how many people play, and what needs you. */
export function Headline({ data, counts }: { data: OverviewData; counts: Counts | undefined }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl leading-8 font-semibold tracking-[-0.02em] text-balance md:text-[28px] md:leading-9">{playersLine(data.summary.players, data.days.at(-1)?.players ?? 0)}</h1>
      <p className="min-h-6 text-[15px] leading-6 text-soft">{counts && attentionLine(counts)}</p>
    </div>
  );
}
