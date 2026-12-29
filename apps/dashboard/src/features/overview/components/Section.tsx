import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

type Props = { title: string; note?: string; more?: { to: "/issues" | "/reports" | "/events"; label: string }; children: ReactNode };

/** A titled part of the Overview, with a link to the page that has the rest. */
export function Section({ title, note, more, children }: Props) {
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <header className="flex items-baseline gap-2">
        <h2 className="text-[15px] leading-[22px] font-semibold">{title}</h2>
        {note && <span className="text-dim">{note}</span>}
        {more && (
          <Link to={more.to} className="ml-auto font-medium text-muted hover:text-fg">
            {more.label}
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}
