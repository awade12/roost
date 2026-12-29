import { Link } from "@tanstack/react-router";
import { cn } from "../../../lib/cn.ts";
import { formatAgo, formatCount } from "../../../lib/format.ts";
import type { AlertFiring } from "../api/use-alerts.ts";

/** Latest alerts sent. A channel that didn't answer is said in words, so a broken webhook gets noticed. */
export function AlertHistory({ history }: { history: AlertFiring[] }) {
  if (history.length === 0) return <p className="px-5 py-4 text-muted">Nothing sent yet.</p>;
  return (
    <ul>
      {history.map((f) => {
        const result = f.error ? `Not delivered: ${f.error}` : `Sent to ${formatCount(f.delivered, "channel")}`;
        return (
          <li key={f.id} className="border-b border-border">
            <Link to="/issues/$issueId" params={{ issueId: f.issueId }} className="flex gap-3 px-5 py-2.5 outline-none hover:bg-hover/60 focus-visible:bg-hover">
              <span aria-hidden className={cn("mt-[5px] size-2 shrink-0 rounded-full", f.error ? "bg-danger" : "bg-ok")} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-medium">{f.issueMessage || f.issueType}</span>
                <span className="break-words text-muted">
                  #{f.issueNumber}, {f.ruleName}. <span className={f.error ? "text-danger" : undefined}>{result}</span>
                </span>
              </span>
              <span className="shrink-0 text-dim">{formatAgo(f.firedAt)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
