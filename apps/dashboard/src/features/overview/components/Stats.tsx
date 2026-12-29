import { Stat } from "../../../components/page/Stats.tsx";
import { formatChange, formatCompact, formatNumber, formatPercent, formatUsd } from "../../../lib/format.ts";
import { useAi } from "../../ai/index.ts";
import type { OverviewData } from "../api/use-overview.ts";

function versusLastWeek(change: number | null): string | undefined {
  if (change === null) return undefined;
  return `${formatChange(change).slice(1)} ${change >= 0 ? "more" : "fewer"}`;
}

export function Stats({ data }: { data: OverviewData }) {
  const { newPlayers, events } = data.summary;
  const { rate, retained, cohort } = data.d1;
  return (
    <dl className="contents gap-6 min-[1180px]:grid min-[1180px]:grid-cols-[1fr_1.3fr_1fr]">
      <Stat label="New players a day" value={formatNumber(newPlayers.value)} note={versusLastWeek(newPlayers.change)} />
      <Stat
        label="Back the next day"
        value={rate === null ? null : formatPercent(rate)}
        note={rate === null ? "Too early to say" : `${formatNumber(retained)} of ${formatNumber(cohort)}`}
      />
      <Stat label="Events a day" value={formatCompact(events.value)} note={versusLastWeek(events.change)} />
    </dl>
  );
}

/** This month's OpenRouter bill against the game's cap. */
export function AiSpend({ gameId }: { gameId: string }) {
  const ai = useAi(gameId);
  const cap = (ai.data?.limits.monthlyCapCents ?? 0) / 100;
  const note = ai.isError ? "Couldn't load" : ai.data ? `of ${formatUsd(cap)}` : "Loading…";
  return (
    <dl className="contents min-[1180px]:flex">
      <Stat label="AI spend this month" value={ai.data ? formatUsd(ai.data.usage.spendMonthUsd) : null} note={note} />
    </dl>
  );
}
