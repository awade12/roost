import { useState } from "react";
import { Block } from "../../components/page/Block.tsx";
import { Loading, NoGame, Page, PageTitle } from "../../components/page/Page.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { Stat, Stats } from "../../components/page/Stats.tsx";
import { EmptyState, ErrorNote, Select } from "../../components/ui/index.ts";
import { formatCount, formatPercent, platformName } from "../../lib/format.ts";
import { useEventFacets } from "../events/index.ts";
import { useEnvironment } from "../studio/index.ts";
import { useRetention, type RetentionData, type RetentionQuery } from "./api/use-retention.ts";
import { CohortGrid } from "./components/CohortGrid.tsx";

const RANGES = (["30", "60", "90"] as const).map((d) => ({ value: d, label: `Last ${d} days` }));
const LATER = [
  [3, "After 3 days"],
  [7, "After a week"],
  [14, "After 2 weeks"],
  [30, "After a month"],
] as const;

function Result({ data, days }: { data: RetentionData; days: string }) {
  if (data.cohorts.length === 0) return <EmptyState title="No new players">Nobody started playing in this time. Pick a longer one, or fewer filters.</EmptyState>;
  const players = data.cohorts.reduce((n, c) => n + c.size, 0);
  const next = data.average[1] ?? null;
  // Nobody started long enough ago: numbers and a grid would only repeat that.
  const early = data.cohorts.every((c) => data.days.every((d) => d === 0 || c.retained[d] === undefined));
  return (
    <>
      <PageTitle title={next === null ? "Too early to say who comes back" : `${formatPercent(next)} come back the next day`}>
        {formatCount(players, "person", "people")} started playing in the last {days} days
      </PageTitle>
      {!early && (
        <>
          <Stats>
            {LATER.map(([day, label]) => {
              const value = data.average[day] ?? null;
              return <Stat key={day} label={label} value={value === null ? null : formatPercent(value)} note={value === null ? "Too early to say" : undefined} />;
            })}
          </Stats>
          <Block title="By the day they started">
            <p className="-mt-2 text-muted">Of the people who first played on a day, how many were back that many days later. Days are UTC.</p>
            <CohortGrid data={data} />
          </Block>
        </>
      )}
    </>
  );
}

function Retention({ envId }: { envId: string }) {
  const [q, setQ] = useState<RetentionQuery>({ days: "30", build: "", platform: "" });
  const facets = useEventFacets(envId, "30d");
  const data = useRetention(envId, q);
  const opts = (all: string, list: { value: string }[] | undefined, name = (v: string) => v) => [{ value: "", label: all }, ...(list ?? []).map((f) => ({ value: f.value, label: name(f.value) }))];
  return (
    <>
      <PageBar actions={<Select quiet aria-label="Started playing in the" align="end" value={q.days} options={RANGES} onChange={(days) => setQ({ ...q, days })} />} />
      <div className="grid grid-cols-2 gap-2 px-5 pt-1 sm:flex md:px-10">
        <Select aria-label="First version played" size="sm" className="sm:w-44" value={q.build} options={opts("Any first version", facets.data?.builds)} onChange={(build) => setQ({ ...q, build })} />
        <Select aria-label="Platform" size="sm" className="sm:w-36" value={q.platform} options={opts("All platforms", facets.data?.platforms, platformName)} onChange={(platform) => setQ({ ...q, platform })} />
      </div>
      {data.isPending && <Loading />}
      {data.isError && <ErrorNote error={data.error} onRetry={() => void data.refetch()} className="px-5 pt-6 md:px-10" />}
      {data.data && (
        <Page>
          <Result data={data.data} days={q.days} />
        </Page>
      )}
    </>
  );
}

/** Of the people who started on each day, how many came back 1, 2, 3, 7, 14 and 30 days later. */
export function RetentionPage() {
  const { selected, games } = useEnvironment();
  if (games.isPending) return <Loading />;
  if (!selected) return <NoGame>How many players come back shows up here.</NoGame>;
  return <Retention key={selected.env.id} envId={selected.env.id} />;
}
