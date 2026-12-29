import { BarList } from "../../../components/charts/BarList.tsx";
import { formatNumber } from "../../../lib/format.ts";
import { Section } from "./Section.tsx";

/** Most frequent events in the last 24 hours, with a proportional bar. */
export function TopEvents({ events }: { events: { name: string; count: number }[] }) {
  return (
    <Section title="What players did" note="Last 24 hours" more={{ to: "/events", label: "All events" }}>
      {events.length === 0 ? (
        <p className="text-muted">No events in the last 24 hours.</p>
      ) : (
        <BarList items={events.map((e) => ({ name: e.name, value: e.count, shown: formatNumber(e.count) }))} />
      )}
    </Section>
  );
}
