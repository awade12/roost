import { Link } from "@tanstack/react-router";
import { BarList } from "../../../components/charts/BarList.tsx";
import { Block } from "../../../components/page/Block.tsx";
import { chDate, formatAgo, formatNumber } from "../../../lib/format.ts";
import type { PlayerData } from "../api/use-players.ts";

const row = "flex gap-6 border-t border-border py-2.5 outline-none hover:bg-hover/50 focus-visible:bg-hover";

function Lines({ title, detail, when }: { title: string; detail: string; when: string }) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="line-clamp-2 font-medium break-words">{title}</span>
        <span className="truncate text-muted">{detail}</span>
      </span>
      <span className="shrink-0 text-dim">{when}</span>
    </>
  );
}

export function TopEvents({ events }: { events: PlayerData["profile"]["topEvents"] }) {
  return (
    <Block title="What they did most">
      <BarList items={events.map((e) => ({ name: e.name, value: e.count, shown: formatNumber(e.count) }))} />
    </Block>
  );
}

export function PlayerCrashes({ crashes }: { crashes: PlayerData["profile"]["crashes"] }) {
  return (
    <Block title="Crashes and errors">
      {crashes.length === 0 && <p className="text-muted">Nothing has gone wrong for this player.</p>}
      <ul>
        {crashes.map((c) => (
          <li key={c.id}>
            <Link to="/issues/$issueId" params={{ issueId: c.issue_id }} className={row}>
              <Lines title={c.message || c.type} detail={[c.issueNumber && `#${c.issueNumber}`, c.type, `version ${c.build}`].filter(Boolean).join(", ")} when={formatAgo(chDate(c.occurred_at))} />
            </Link>
          </li>
        ))}
      </ul>
    </Block>
  );
}

export function PlayerReports({ reports }: { reports: PlayerData["reports"] }) {
  return (
    <Block title="What they wrote">
      {reports.length === 0 && <p className="text-muted">This player hasn't written to you.</p>}
      <ul>
        {reports.map((r) => (
          <li key={r.id}>
            <Link to="/reports/$reportId" params={{ reportId: r.id }} className={row}>
              <Lines title={r.message} detail={`${r.category.charAt(0).toUpperCase()}${r.category.slice(1)}, ${r.status}`} when={formatAgo(r.receivedAt)} />
            </Link>
          </li>
        ))}
      </ul>
    </Block>
  );
}
