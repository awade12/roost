import { useState } from "react";
import { AreaChart } from "../../components/charts/AreaChart.tsx";
import { Loading, NoGame } from "../../components/page/Page.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { Button, EmptyState, ErrorNote, Select } from "../../components/ui/index.ts";
import { formatCount } from "../../lib/format.ts";
import { useEnvironment } from "../studio/index.ts";
import { EMPTY_QUERY, useEventFacets, useEventSeries, useEventStream, type EventQuery, type Range } from "./api/use-events.ts";
import { EventFilters } from "./components/EventFilters.tsx";
import { EventStream } from "./components/EventStream.tsx";

const RANGES: { value: Range; label: string }[] = [
  { value: "1h", label: "Last hour" },
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

type Props = { envId: string; query: EventQuery };

function Chart({ envId, query }: Props) {
  const series = useEventSeries(envId, query);
  const hourly = query.range === "1h" || query.range === "24h";
  const total = series.data?.reduce((n, s) => n + s.events, 0) ?? 0;
  return (
    <section className="flex flex-col gap-4 px-5 pt-3 pb-7">
      <h2 className="text-xl leading-7 font-semibold">
        {series.data ? formatCount(total, "event") : "Events"}
        <span className="text-[13px] font-normal text-muted"> each {hourly ? "hour" : "day"}, UTC</span>
      </h2>
      {series.isError && <ErrorNote error={series.error} onRetry={() => void series.refetch()} />}
      {series.data && series.data.length > 1 && <AreaChart data={series.data.map((s) => ({ day: s.bucket, value: s.events }))} label="Events" unit={hourly ? "hour" : "day"} height={180} />}
      {series.data?.length === 1 && <p className="text-muted">Too little for a chart. Pick a longer time.</p>}
    </section>
  );
}

function Stream({ envId, query, onQuery }: Props & { onQuery: (q: EventQuery) => void }) {
  const stream = useEventStream(envId, query);
  const events = stream.data?.pages.flatMap((p) => p.events) ?? [];
  return (
    <section>
      {stream.isPending && <p className="px-5 py-3 text-muted">Loading…</p>}
      {stream.isError && <ErrorNote error={stream.error} onRetry={() => void stream.refetch()} className="px-5 py-3" />}
      {stream.data && events.length === 0 && <EmptyState title="No events match">Try a longer time or fewer filters.</EmptyState>}
      {events.length > 0 && <EventStream events={events} onPlayer={(player) => onQuery({ ...query, player })} onName={(name) => onQuery({ ...query, name })} />}
      {stream.hasNextPage && (
        <div className="px-3 pt-3">
          <Button variant="ghost" className="font-medium" disabled={stream.isFetchingNextPage} onClick={() => void stream.fetchNextPage()}>
            {stream.isFetchingNextPage ? "Loading…" : "Show older events"}
          </Button>
        </div>
      )}
    </section>
  );
}

function Events({ envId, initialPlayer }: { envId: string; initialPlayer: string | undefined }) {
  const [query, setQuery] = useState<EventQuery>({ ...EMPTY_QUERY, player: initialPlayer ?? "" });
  const facets = useEventFacets(envId, query.range);
  return (
    <div className="flex flex-col pb-6">
      <PageBar actions={<Select quiet aria-label="Time range" align="end" value={query.range} options={RANGES} onChange={(range) => setQuery({ ...query, range })} />} />
      <EventFilters query={query} facets={facets.data} onChange={setQuery} />
      <Chart envId={envId} query={query} />
      <Stream envId={envId} query={query} onQuery={setQuery} />
    </div>
  );
}

/** Every event the game sent, filtered by name, player, version, platform or anything it carried. */
export function EventsPage({ initialPlayer }: { initialPlayer?: string | undefined }) {
  const { selected, games } = useEnvironment();
  if (games.isPending) return <Loading />;
  if (!selected) return <NoGame>Everything your game sends shows up here.</NoGame>;
  // Keyed: another game has other events, versions and players, so its filters start empty.
  return <Events key={`${selected.env.id} ${initialPlayer ?? ""}`} envId={selected.env.id} initialPlayer={initialPlayer} />;
}
