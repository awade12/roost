import { useState } from "react";
import { AreaChart } from "../../components/charts/AreaChart.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { ErrorNote, Select } from "../../components/ui/index.ts";
import { useNavCounts } from "../issues/index.ts";
import { useEnvironment } from "../studio/index.ts";
import { useOverview, type OverviewData, type Range } from "./api/use-overview.ts";
import { CrashList } from "./components/attention/CrashList.tsx";
import { PlayerWords } from "./components/attention/PlayerWords.tsx";
import { GetStarted } from "./components/GetStarted.tsx";
import { Section } from "./components/Section.tsx";
import { AiSpend, Stats } from "./components/Stats.tsx";
import { TopEvents } from "./components/TopEvents.tsx";
import { Headline } from "./Headline.tsx";

const RANGES = (["7", "30", "90"] as const).map((d) => ({ value: d, label: `Last ${d} days` }));

// Two columns that share one grid, so the numbers line up with what's under them.
const columns = "grid gap-x-14 gap-y-8 min-[1180px]:grid-cols-[minmax(0,1fr)_minmax(0,392px)]";

// Without the second column the four numbers are one group: one row, or two by two.
const numbers = "grid grid-cols-2 gap-6 min-[1000px]:grid-cols-4 min-[1180px]:grid-cols-[minmax(0,1fr)_minmax(0,392px)] min-[1180px]:gap-x-14";

function PlayersChart({ data }: { data: OverviewData }) {
  const { release } = data;
  return (
    <Section title="Players each day">
      <AreaChart
        data={data.days.map((d) => ({ day: d.day, value: d.players }))}
        label="Players each day"
        partialLast
        height={236}
        marker={release ? { day: release.day, label: `${release.build} came out` } : undefined}
      />
    </Section>
  );
}

function Dashboard({ data, gameId, environmentId }: { data: OverviewData; gameId: string; environmentId: string }) {
  const counts = useNavCounts(environmentId).data;
  return (
    <div className="flex max-w-[1440px] flex-col gap-8 px-5 pt-6 md:px-10 pb-12">
      <Headline data={data} counts={counts} />
      <div className={numbers}>
        <Stats data={data} />
        <AiSpend gameId={gameId} />
      </div>
      <div className={`${columns} pt-2`}>
        <div className="flex min-w-0 flex-col gap-10">
          <PlayersChart data={data} />
          <PlayerWords environmentId={environmentId} />
        </div>
        <div className="flex min-w-0 flex-col gap-10">
          <CrashList environmentId={environmentId} />
          <TopEvents events={data.topEvents} />
        </div>
      </div>
    </div>
  );
}

export function OverviewPage() {
  const [days, setDays] = useState<Range>(30);
  const { games, selected } = useEnvironment();
  const overview = useOverview(selected?.env.id ?? null, days);
  const data = overview.data;
  const loading = games.isPending || (selected !== null && overview.isPending);

  return (
    <>
      {data?.hasEvents && (
        <PageBar
          actions={
            <Select
              quiet
              aria-label="Date range"
              align="end"
              value={RANGES.find((r) => r.value === String(days))?.value ?? "30"}
              options={RANGES}
              // The options are exactly the Range values, as text.
              onChange={(value) => setDays(Number(value) as Range)}
            />
          }
        />
      )}
      {loading && <p className="px-5 py-6 text-muted md:px-10">Loading…</p>}
      {overview.isError && <ErrorNote error={overview.error} onRetry={() => void overview.refetch()} className="px-5 pt-6 md:px-10" />}
      {selected && data?.hasEvents && <Dashboard data={data} gameId={selected.game.id} environmentId={selected.env.id} />}
      {!loading && !overview.isError && !data?.hasEvents && (
        <div className="max-w-4xl px-5 py-6 md:px-10">
          <GetStarted gameId={selected?.game.id} />
        </div>
      )}
    </>
  );
}
