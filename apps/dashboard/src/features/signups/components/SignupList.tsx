import type { ReactNode } from "react";
import { ListHeading } from "../../../components/page/Block.tsx";
import { cn } from "../../../lib/cn.ts";
import { formatAgo, formatNumber } from "../../../lib/format.ts";
import type { Signup } from "../api/use-signups.ts";

const PHONE = { iphone: "iPhone", android: "Android" } as const;

const cell = "hidden shrink-0 truncate sm:block";

function status(s: Signup): { label: string; dot: string } {
  if (s.invitedAt) return { label: "Invited", dot: "bg-muted" };
  return s.confirmedAt ? { label: "Confirmed", dot: "bg-ok" } : { label: "Not confirmed", dot: "border border-dim" };
}

function Tick({ label, checked, some = false, onChange }: { label: string; checked: boolean; some?: boolean; onChange: () => void }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      ref={(el) => {
        if (el) el.indeterminate = some && !checked;
      }}
      onChange={onChange}
      className="size-3.5 shrink-0 accent-fg outline-none focus-visible:ring-2 focus-visible:ring-muted/60"
    />
  );
}

function Row({ signup: s, picked, onPick }: { signup: Signup; picked: boolean; onPick: (() => void) | undefined }) {
  const { label, dot } = status(s);
  const phone = s.phone && PHONE[s.phone];
  const line = "flex h-14 items-center gap-4 px-5 sm:h-10";
  const body = (
    <>
      {onPick && <Tick label={`Pick ${s.email}`} checked={picked} onChange={onPick} />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium" title={s.email}>
          {s.email}
        </span>
        <span className="truncate text-muted sm:hidden">{[label, phone, s.otherGames && "other games too"].filter(Boolean).join(", ")}</span>
      </span>
      <span className={cn(cell, "w-20 text-soft")}>{phone}</span>
      <span className={cn(cell, "w-24 text-muted max-lg:hidden")}>{s.otherGames && "Yes"}</span>
      <span className={cn(cell, "w-32")} title={s.invitedAt ? `Invited ${formatAgo(s.invitedAt)}` : undefined}>
        <span aria-hidden className={cn("mr-2 inline-block size-2 rounded-full", dot)} />
        {label}
      </span>
      <span className="w-24 shrink-0 text-right text-dim">{formatAgo(s.createdAt)}</span>
    </>
  );
  // A label makes the whole row tick the box; people who can't change the list get plain text.
  return <li>{onPick ? <label className={cn(line, picked ? "bg-hover/60" : "hover:bg-hover/60")}>{body}</label> : <div className={line}>{body}</div>}</li>;
}

const Columns = () => (
  <>
    <span className={cn(cell, "w-20")}>Phone</span>
    <span className={cn(cell, "w-24 max-lg:hidden")}>Other games</span>
    <span className={cn(cell, "w-32")}>Status</span>
    <span className="w-24 text-right">Signed up</span>
  </>
);

type Props = {
  signups: Signup[];
  total: number;
  picked: ReadonlySet<string>;
  /** Left out for viewers, who can only read. */
  onPick: ((ids: ReadonlySet<string>) => void) | undefined;
  /** What can be done with the picked people, shown in place of the column names. */
  actions: ReactNode;
};

/** Everyone on the list, one line each. Picking some swaps the heading for what you can do with them. */
export function SignupList({ signups, total, picked, onPick, actions }: Props) {
  const all = signups.length > 0 && signups.every((s) => picked.has(s.id));
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    onPick?.(next);
  };
  return (
    <section>
      <ListHeading
        icon={
          onPick && (
            // The extra space lines the heading up with the emails under it.
            <span className="mr-1.5 flex">
              <Tick label="Pick everyone shown" checked={all} some={picked.size > 0} onChange={() => onPick(new Set(all ? [] : signups.map((s) => s.id)))} />
            </span>
          )
        }
        title={picked.size > 0 ? `${formatNumber(picked.size)} picked` : "People"}
        note={picked.size > 0 ? undefined : formatNumber(total)}
        columns={picked.size > 0 ? actions : <Columns />}
      />
      <ul>
        {signups.map((s) => (
          <Row key={s.id} signup={s} picked={picked.has(s.id)} onPick={onPick && (() => toggle(s.id))} />
        ))}
      </ul>
    </section>
  );
}
