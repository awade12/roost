import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { EmptyState, ErrorNote } from "../ui/index.ts";

/** The space around a page's content. Lists skip it: their rows run edge to edge. */
export function Page({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("flex max-w-[1440px] flex-col gap-10 px-5 pt-6 pb-12 md:px-10", className)}>{children}</div>;
}

/** One thing in full, with its facts in a column beside it (below it on narrow windows). */
export function DetailPage({ aside, asideLabel, children }: { aside: ReactNode; asideLabel: string; children: ReactNode }) {
  return (
    <div className="flex max-w-[1440px] flex-col gap-10 px-5 pt-6 pb-12 md:pr-6 md:pl-10 min-[1180px]:flex-row min-[1180px]:gap-14">
      <div className="flex min-w-0 flex-1 flex-col gap-9">{children}</div>
      <aside aria-label={asideLabel} className="grid shrink-0 grid-cols-1 items-start gap-2.5 sm:grid-cols-2 min-[1180px]:flex min-[1180px]:w-72 min-[1180px]:flex-col min-[1180px]:items-stretch">
        {aside}
      </aside>
    </div>
  );
}

/** The big line at the top: the page's answer in one sentence, or the name of the thing it shows. */
export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="flex min-w-0 flex-col gap-1">
      <h1 title={title} className="line-clamp-3 text-2xl leading-8 font-semibold tracking-[-0.02em] text-balance break-words md:text-[28px] md:leading-9">
        {title}
      </h1>
      {children && <div className="text-[15px] leading-6 break-words text-soft">{children}</div>}
    </header>
  );
}

export function Loading() {
  return <p className="px-5 py-6 text-muted md:px-10">Loading…</p>;
}

/** Every page about one game shows this until the studio has a game. */
export function NoGame({ children }: { children: ReactNode }) {
  return (
    <EmptyState title="No game yet">
      <p>{children}</p>
      <Link to="/settings/games" className="mt-2 inline-block font-medium text-soft hover:text-fg">
        Create a game
      </Link>
    </EmptyState>
  );
}

type CantOpenProps = { title: string; why: string; error: Error; onRetry: () => void; back: { to: "/issues" | "/reports" | "/players"; label: string } };

/** A link to something that is gone, elsewhere, or not yours. */
export function CantOpen({ title, why, error, onRetry, back }: CantOpenProps) {
  return (
    <EmptyState title={title}>
      <p>{why}</p>
      <ErrorNote error={error} onRetry={onRetry} className="mt-3 justify-center" />
      <Link to={back.to} className="mt-1 inline-block font-medium text-soft hover:text-fg">
        {back.label}
      </Link>
    </EmptyState>
  );
}
