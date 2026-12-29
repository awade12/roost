import type { ReactNode } from "react";

/** One number with its name above it. Without a number, the note says why. Goes inside a <dl>. */
export function Stat({ label, value, note }: { label: string; value: string | null; note?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <dt className="text-muted">{label}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-2">
        {value !== null && <span className="text-xl leading-7 font-semibold">{value}</span>}
        {note && <span className={value === null ? "leading-7 text-dim" : "text-muted"}>{note}</span>}
      </dd>
    </div>
  );
}

/** A row of numbers. Two by two when there isn't room for one row, never three and one. */
export function Stats({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-6 min-[1000px]:grid-cols-4">{children}</dl>;
}
