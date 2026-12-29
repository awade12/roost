import { Link } from "@tanstack/react-router";
import { ErrorNote } from "../../../../components/ui/index.ts";
import { formatAgo, formatNumber } from "../../../../lib/format.ts";
import { groupOf, issueTitle, StatusIcon, useIssues, type IssueRow } from "../../../issues/index.ts";
import { Section } from "../Section.tsx";

const SHOWN = 4;

function why(issue: IssueRow): string {
  const start = groupOf(issue) === "regressed" ? "Came back" : `New in ${issue.firstBuild}`;
  return `${start}, ${formatNumber(issue.players)} ${issue.players === 1 ? "player" : "players"}`;
}

function Row({ issue }: { issue: IssueRow }) {
  return (
    <li className="border-t border-border">
      <Link to="/issues/$issueId" params={{ issueId: issue.id }} className="flex gap-3 py-2.5 outline-none hover:bg-hover/50 focus-visible:bg-hover">
        <span className="pt-px">
          <StatusIcon mark={groupOf(issue)} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-medium">{issueTitle(issue)}</span>
          <span className="truncate text-muted">{why(issue)}</span>
        </span>
        <span className="shrink-0 text-dim">{formatAgo(issue.lastSeenAt)}</span>
      </Link>
    </li>
  );
}

/** Issues that came back or are new this week: came back first, then most recent. */
export function CrashList({ environmentId }: { environmentId: string }) {
  const issues = useIssues(environmentId, "unresolved");
  const attention = (issues.data ?? []).filter((i) => groupOf(i) !== "ongoing");
  const sorted = [...attention.filter((i) => groupOf(i) === "regressed"), ...attention.filter((i) => groupOf(i) === "new")];
  return (
    <Section title="Issues to look at" more={{ to: "/issues", label: "All issues" }}>
      {issues.isPending && <p className="text-muted">Loading…</p>}
      {issues.isError && <ErrorNote error={issues.error} onRetry={() => void issues.refetch()} />}
      {issues.data && sorted.length === 0 && <p className="text-muted">Nothing new this week, and nothing came back.</p>}
      {sorted.length > 0 && (
        <ul>
          {sorted.slice(0, SHOWN).map((i) => (
            <Row key={i.id} issue={i} />
          ))}
        </ul>
      )}
    </Section>
  );
}
