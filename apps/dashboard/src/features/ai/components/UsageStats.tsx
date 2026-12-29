import { Stat, Stats } from "../../../components/page/Stats.tsx";
import { formatNumber, formatPercent, formatUsd } from "../../../lib/format.ts";
import { useCostFormat } from "../api/cost-precision.ts";
import type { AiData } from "../api/use-ai.ts";

const NEARLY = 0.9;

/** The month's bill against its limit, and how the last 30 days of calls went. */
export function UsageStats({ data }: { data: AiData }) {
  const cost = useCostFormat();
  const { usage, limits } = data;
  const cap = limits.monthlyCapCents / 100;
  const close = cap > 0 && usage.spendMonthUsd >= cap * NEARLY;
  return (
    <Stats>
      <Stat label="Spend this month" value={cost(usage.spendMonthUsd)} note={<span className={close ? "text-warn" : undefined}>of {formatUsd(cap)}</span>} />
      <Stat label="Calls" value={formatNumber(usage.requests30d)} note="in 30 days" />
      <Stat label="Usual wait" value={usage.p50LatencyMs ? `${(usage.p50LatencyMs / 1000).toFixed(1)} s` : null} note={usage.p50LatencyMs ? "for an answer" : "No calls yet"} />
      <Stat label="Stopped by a limit" value={formatPercent(usage.blockedRate)} note="of calls" />
    </Stats>
  );
}
