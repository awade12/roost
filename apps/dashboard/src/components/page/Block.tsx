import { useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";

/** One titled part of a page. */
export function Block({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <header className="flex min-h-7 items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-[15px] leading-[22px] font-semibold">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

/** Longer than this is cut to four lines until asked for. */
const LONG = 320;

/** Text a game sent: any length, any line breaks. Long text is cut short with a button to show it all. */
export function LongText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > LONG || text.split("\n").length > 4;
  return (
    <div className="flex flex-col items-start gap-1">
      <p className={cn("max-w-full text-[15px] leading-6 break-words whitespace-pre-wrap text-soft", long && !open && "line-clamp-4")}>{text}</p>
      {long && <MoreButton onClick={() => setOpen(!open)}>{open ? "Show less" : "Show all"}</MoreButton>}
    </div>
  );
}

export function MoreButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="h-7 self-start font-medium text-muted hover:text-fg">
      {children}
    </button>
  );
}

/** A band above a group of full-width rows: what they are, how many, and the names of the columns under it. */
export function ListHeading({ icon, title, note, columns }: { icon?: ReactNode; title: string; note?: ReactNode; columns?: ReactNode }) {
  return (
    <header className="flex h-9 items-center gap-2.5 bg-raised px-5 font-medium">
      {icon}
      <h2 className="truncate">{title}</h2>
      {note !== undefined && <span className="shrink-0 font-normal text-dim">{note}</span>}
      {columns && <span className="ml-auto flex shrink-0 gap-4 font-normal text-dim">{columns}</span>}
    </header>
  );
}

/** One card in the column beside a detail page. */
export function SideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2.5 rounded-[10px] border border-border bg-raised p-4">
      <h2 className="truncate font-medium text-muted" title={title}>
        {title}
      </h2>
      {children}
    </section>
  );
}
