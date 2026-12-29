import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ListHeading } from "../../../components/page/Block.tsx";
import { CopyButton } from "../../../components/ui/index.ts";
import { cn } from "../../../lib/cn.ts";
import { byDay, chDate, platformName } from "../../../lib/format.ts";
import type { EventItem } from "../api/use-events.ts";

function parse(raw: string): Record<string, unknown> {
  try {
    // The SDK contract only accepts an object here.
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** `{ level: 12, item: "lantern" }` → "level 12, item lantern". */
const preview = (props: Record<string, unknown>) =>
  Object.entries(props)
    .map(([k, v]) => `${k} ${typeof v === "string" ? v : JSON.stringify(v)}`)
    .join(", ");

type RowProps = { event: EventItem; onPlayer: (id: string) => void; onName: (name: string) => void };

function Row({ event, onPlayer, onName }: RowProps) {
  const [open, setOpen] = useState(false);
  const props = parse(event.props);
  const at = chDate(event.occurred_at);
  const text = [event.value !== null && `value ${event.value}`, preview(props)].filter(Boolean).join(", ");
  const filter = "truncate text-left outline-none hover:underline hover:underline-offset-2 focus-visible:underline";
  return (
    <li className={cn(open && "border-b border-border bg-raised")}>
      {/* The whole row opens it for the mouse; the arrow is the button for keyboards and screen readers. */}
      <div onClick={() => setOpen(!open)} className="grid cursor-default grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-x-4 px-5 py-2.5 hover:bg-hover/60 sm:h-9 sm:grid-cols-[176px_144px_minmax(0,1fr)_64px_16px] sm:py-0 lg:grid-cols-[176px_144px_minmax(0,1fr)_152px_64px_16px]">
        <button type="button" title={`Only ${event.name}`} onClick={(e) => (e.stopPropagation(), onName(event.name))} className={cn(filter, "font-medium")}>
          {event.name}
        </button>
        <button type="button" title={`Only ${event.player_id}`} onClick={(e) => (e.stopPropagation(), onPlayer(event.player_id))} className={cn(filter, "text-muted hover:text-fg max-sm:col-start-1 max-sm:row-start-2")}>
          {event.player_id}
        </button>
        <span className="truncate text-muted max-sm:hidden">{text}</span>
        <span className="truncate text-dim max-lg:hidden">
          {platformName(event.platform)}, {event.build}
        </span>
        <span className="text-right text-dim max-sm:col-start-2 max-sm:row-start-1" title={at.toISOString()}>
          {at.toISOString().slice(11, 19)}
        </span>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`Details of ${event.name}`}
          onClick={(e) => (e.stopPropagation(), setOpen(!open))}
          className="flex size-4 items-center justify-center rounded text-dim outline-none focus-visible:ring-2 focus-visible:ring-muted/60 max-sm:col-start-3 max-sm:row-start-1"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={open ? "rotate-90" : undefined}>
            <path d="M6.5 5l3 3-3 3" />
          </svg>
        </button>
      </div>
      {open && <Detail event={event} props={props} at={at} />}
    </li>
  );
}

function Detail({ event, props, at }: { event: EventItem; props: Record<string, unknown>; at: Date }) {
  const json = JSON.stringify(props, null, 2);
  return (
    <div className="flex flex-col gap-3 px-5 pt-1 pb-4">
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-muted">
        <span>{at.toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC")}</span>
        <span>
          {platformName(event.platform)}, version {event.build}
        </span>
        <span className="break-all">Session {event.session_id}</span>
        <Link to="/players/$playerId" params={{ playerId: event.player_id }} className="font-medium text-soft hover:text-fg">
          Look up this player
        </Link>
      </p>
      <div className="relative rounded-[10px] border border-border bg-bg">
        <pre className="max-h-80 overflow-auto px-4 py-3 pr-16 font-mono text-xs leading-5 text-soft">{json}</pre>
        <CopyButton text={json} className="absolute top-1.5 right-1.5" />
      </div>
    </div>
  );
}

/** Newest first, by day. A row opens to everything it carried; its name and player filter the list. */
export function EventStream({ events, ...actions }: { events: EventItem[] } & Omit<RowProps, "event">) {
  return byDay(events, (e) => chDate(e.occurred_at), true).map((group) => (
    <section key={group.day}>
      <ListHeading title={group.day} columns={<span>UTC</span>} />
      <ul className="py-1">
        {group.items.map((e) => (
          <Row key={e.id} event={e} {...actions} />
        ))}
      </ul>
    </section>
  ));
}
