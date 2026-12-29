import type { ReactNode } from "react";
import { formatBytes } from "../../lib/format.ts";

export type Fact = [label: string, value: ReactNode];

/** Names and values in two columns (one on phones). Very long values are cut to four lines. */
export function Facts({ entries }: { entries: Fact[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 md:grid-cols-2">
      {entries.map(([label, value]) => (
        <div key={label} className="flex min-h-7 items-baseline gap-3 py-1">
          <dt className="w-28 shrink-0 truncate text-dim" title={label}>
            {label}
          </dt>
          <dd className="line-clamp-4 min-w-0 flex-1 break-words text-soft" title={typeof value === "string" ? value : undefined}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Whatever a game attached (any JSON value), as facts. */
export const factsOf = (values: Record<string, unknown>): Fact[] => Object.entries(values).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]);

/** Files a game sent. Always downloads, never opened: a player could have sent anything. */
export function Files({ files }: { files: { id: string; name: string; size: number }[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {files.map((f) => (
        <li key={f.id} className="flex h-10 items-center gap-3 rounded-lg border border-border bg-raised px-3.5">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden className="shrink-0 text-dim">
            <path d="M4 2.5h5l3 3v8H4zM9 2.5v3h3" />
          </svg>
          <span className="min-w-0 flex-1 truncate font-medium" title={f.name}>
            {f.name}
          </span>
          <span className="shrink-0 text-dim">{formatBytes(f.size)}</span>
          <a className="font-medium text-soft hover:text-fg" href={`/admin/attachments/${f.id}`} download={f.name}>
            Download
          </a>
        </li>
      ))}
    </ul>
  );
}
