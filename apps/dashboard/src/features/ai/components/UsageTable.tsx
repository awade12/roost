import type { ReactNode } from "react";
import { ListHeading } from "../../../components/page/Block.tsx";
import { cn } from "../../../lib/cn.ts";
import { formatCount, formatNumber } from "../../../lib/format.ts";
import { useCostFormat } from "../api/cost-precision.ts";
import type { AiData } from "../api/use-ai.ts";

export type Usage = AiData["usage"]["byTemplate"][number];
export type UsageRow = { id: string; name: string; version: number; detail: string; usage: Usage | undefined; onEdit?: (() => void) | undefined };

type Props = {
  title: string;
  rows: UsageRow[];
  /** Tokens for prompts, characters for speech; decisions have neither. */
  volume?: { label: string; of: (u: Usage) => string };
  empty: ReactNode;
};

const cell = "hidden shrink-0 text-right sm:block";

function Row({ row, volume }: { row: UsageRow; volume: Props["volume"] }) {
  const cost = useCostFormat();
  const { usage: u } = row;
  const errors = u?.errors ?? 0;
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 gap-2">
          <span className="truncate font-medium" title={row.name}>
            {row.name}
          </span>
          <span className="shrink-0 text-dim">v{row.version}</span>
        </span>
        <span className="truncate text-muted" title={row.detail}>
          {row.detail}
        </span>
        <span className="truncate text-muted sm:hidden">
          {formatCount(u?.requests ?? 0, "call")}, {cost(u?.costUsd ?? 0)}
          {errors > 0 && <span className="text-danger">, {formatCount(errors, "error")}</span>}
        </span>
      </span>
      <span className={cn(cell, "w-16")}>{formatNumber(u?.requests ?? 0)}</span>
      {volume && <span className={cn(cell, "w-32 max-lg:hidden")}>{u ? volume.of(u) : "0"}</span>}
      <span className={cn(cell, "w-24")}>{cost(u?.costUsd ?? 0)}</span>
      <span className={cn(cell, "w-14", errors > 0 ? "text-danger" : "text-dim")}>{formatNumber(errors)}</span>
    </>
  );
  const look = "flex w-full items-center gap-4 px-5 py-2.5 text-left";
  return (
    <li className="border-b border-border">
      {row.onEdit ? (
        <button type="button" onClick={row.onEdit} className={cn(look, "outline-none hover:bg-hover/60 focus-visible:bg-hover")}>
          {body}
        </button>
      ) : (
        <div className={look}>{body}</div>
      )}
    </li>
  );
}

/** What each thing the game asks AI for costs and how often it fails, over the last 30 days. */
export function UsageTable({ title, rows, volume, empty }: Props) {
  return (
    <section>
      <ListHeading
        title={title}
        note={rows.length > 0 ? "Last 30 days" : undefined}
        columns={
          rows.length > 0 && (
            <>
              <span className={cn(cell, "w-16")}>Calls</span>
              {volume && <span className={cn(cell, "w-32 max-lg:hidden")}>{volume.label}</span>}
              <span className={cn(cell, "w-24")}>Cost</span>
              <span className={cn(cell, "w-14")}>Errors</span>
            </>
          )
        }
      />
      {rows.length === 0 ? (
        <p className="max-w-3xl px-5 py-4 leading-5 text-muted">{empty}</p>
      ) : (
        <ul>
          {rows.map((r) => (
            <Row key={r.id} row={r} volume={volume} />
          ))}
        </ul>
      )}
    </section>
  );
}
