import { useState, type FormEvent } from "react";
import { Button, Input, Select } from "../../../components/ui/index.ts";
import { formatCompact, platformName } from "../../../lib/format.ts";
import { EMPTY_QUERY, type EventQuery, type Facets } from "../api/use-events.ts";

type Facet = { value: string; count: number };

const options = (all: string, list: Facet[] | undefined, current: string, name = (v: string) => v) => {
  const items = (list ?? []).map((f) => ({ value: f.value, label: name(f.value), hint: formatCompact(f.count) }));
  // Keep a value picked elsewhere (e.g. from a row) selectable even if it's not in the top list.
  if (current && !items.some((i) => i.value === current)) items.unshift({ value: current, label: name(current), hint: "" });
  return [{ value: "", label: all, hint: "" }, ...items];
};

type Props = { query: EventQuery; facets: Facets | undefined; onChange: (q: EventQuery) => void };

const pick = (q: EventQuery) => ({ player: q.player, propKey: q.propKey, propValue: q.propValue });

/** Player and property are typed, so they apply on Enter rather than on every keystroke. */
function useTyped(query: EventQuery, onChange: Props["onChange"]) {
  const [text, setText] = useState(pick(query));
  const [synced, setSynced] = useState(query);
  // A filter set from outside (clicking a player in the list) replaces what's typed.
  if (synced !== query) {
    setSynced(query);
    setText(pick(query));
  }
  return {
    text,
    changed: JSON.stringify(text) !== JSON.stringify(pick(query)),
    field: (key: keyof typeof text) => (e: { target: { value: string } }) => setText((t) => ({ ...t, [key]: e.target.value })),
    apply: (e: FormEvent) => {
      e.preventDefault();
      onChange({ ...query, ...text });
    },
  };
}

/** Menus apply at once; typed filters on Enter. One line on wide windows, two columns on phones. */
export function EventFilters({ query, facets, onChange }: Props) {
  const set = (patch: Partial<EventQuery>) => onChange({ ...query, ...patch });
  const { text, changed, field, apply } = useTyped(query, onChange);
  const active = JSON.stringify({ ...query, range: "" }) !== JSON.stringify({ ...EMPTY_QUERY, range: "" });
  const menu = "sm:w-[132px]";
  return (
    <form onSubmit={apply} className="grid grid-cols-2 gap-2 px-5 pt-1 pb-4 sm:flex sm:flex-wrap sm:items-center">
      <Select aria-label="Event" size="sm" className="sm:w-44" value={query.name} options={options("All events", facets?.names, query.name)} onChange={(name) => set({ name })} />
      <Select aria-label="Version" size="sm" className={menu} value={query.build} options={options("All versions", facets?.builds, query.build)} onChange={(build) => set({ build })} />
      <Select aria-label="Platform" size="sm" className={menu} value={query.platform} options={options("All platforms", facets?.platforms, query.platform, platformName)} onChange={(platform) => set({ platform })} />
      <Input size="sm" className="sm:w-36" placeholder="Player ID" aria-label="Player ID" value={text.player} onChange={field("player")} />
      <Input size="sm" className="sm:w-28" placeholder="Property" aria-label="Property" value={text.propKey} onChange={field("propKey")} />
      <Input size="sm" className="sm:w-28" placeholder="Its value" aria-label="Property value" value={text.propValue} onChange={field("propValue")} />
      {/* Always there for screen readers and Enter; only seen once there is something to apply. */}
      <Button size="sm" disabled={!changed} className={changed ? undefined : "sr-only"}>
        Apply
      </Button>
      {active && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ ...EMPTY_QUERY, range: query.range })}>
          Clear filters
        </Button>
      )}
    </form>
  );
}
