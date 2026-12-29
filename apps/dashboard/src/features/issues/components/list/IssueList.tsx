import { Link } from "@tanstack/react-router";
import { ListHeading } from "../../../../components/page/Block.tsx";
import { Avatar } from "../../../../components/ui/index.ts";
import { formatAgo, formatNumber, personName } from "../../../../lib/format.ts";
import type { IssueRow } from "../../api/use-issues.ts";
import { issueTitle } from "../../text/issue-title.ts";
import { LABEL_DOT } from "./LabelChip.tsx";
import { groupOf, MARK_LABEL, markOf, StatusIcon, type IssueGroup } from "./StatusIcon.tsx";

/** The first label by name; the rest as a count, so the column keeps its width. */
function Labels({ labels }: { labels: IssueRow["labels"] }) {
  const [first, ...rest] = labels;
  return (
    <span className="hidden w-28 shrink-0 items-center gap-2 text-soft min-[1280px]:flex" title={labels.map((l) => l.name).join(", ")}>
      {first && (
        <>
          <span className={`size-2 shrink-0 rounded-full ${LABEL_DOT[first.color] ?? LABEL_DOT.gray}`} />
          <span className="truncate">{first.name}</span>
          {rest.length > 0 && <span className="text-dim">+{rest.length}</span>}
        </>
      )}
    </span>
  );
}

function Row({ issue, assignee }: { issue: IssueRow; assignee: string | undefined }) {
  const person = assignee && personName(assignee);
  const players = `${formatNumber(issue.players)} ${issue.players === 1 ? "player" : "players"}`;
  return (
    <li>
      <Link
        to="/issues/$issueId"
        params={{ issueId: issue.id }}
        className="flex h-14 items-center gap-3 px-5 sm:h-10 outline-none hover:bg-hover/60 focus-visible:bg-hover"
      >
        <StatusIcon mark={markOf(issue)} />
        <span className="hidden min-w-9 shrink-0 text-dim sm:block">#{issue.number}</span>
        <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:gap-2.5">
          <span className="max-w-full shrink-0 truncate font-medium">{issueTitle(issue)}</span>
          <span className="hidden truncate text-muted sm:block">{issue.message}</span>
          <span className="truncate text-muted sm:hidden">
            {players}, {formatAgo(issue.lastSeenAt)}
          </span>
        </span>
        {issue.linearIdentifier && <span className="hidden shrink-0 text-dim xl:block">{issue.linearIdentifier}</span>}
        <Labels labels={issue.labels} />
        <span className="hidden w-24 shrink-0 truncate text-right sm:block" title={`${formatNumber(issue.events)} times in the last 30 days`}>
          {players}
        </span>
        <span className="hidden w-16 shrink-0 truncate text-right text-muted md:block" title={`Last seen in ${issue.lastBuild}`}>
          {issue.lastBuild}
        </span>
        <span className="flex shrink-0 items-center gap-2 sm:pl-3 min-[1280px]:w-28" title={assignee ? `Assigned to ${assignee}` : "Assigned to no one"}>
          <Avatar name={person} />
          <span className={`hidden truncate min-[1280px]:block ${person ? "text-soft" : "text-dim"}`}>{person ?? "No one"}</span>
        </span>
        <span className="hidden w-24 shrink-0 text-right text-dim sm:block">{formatAgo(issue.lastSeenAt)}</span>
      </Link>
    </li>
  );
}

type Props = { issues: IssueRow[]; grouped: boolean; members: Map<string, string> };

export function IssueList({ issues, grouped, members }: Props) {
  const row = (i: IssueRow) => <Row key={i.id} issue={i} assignee={i.assigneeId ? members.get(i.assigneeId) : undefined} />;
  if (!grouped) return <ul>{issues.map(row)}</ul>;
  const groups: IssueGroup[] = ["regressed", "new", "ongoing"];
  return groups.map((group) => {
    const rows = issues.filter((i) => groupOf(i) === group);
    if (rows.length === 0) return null;
    return (
      <section key={group}>
        <ListHeading icon={<StatusIcon mark={group} />} title={MARK_LABEL[group]} note={rows.length} />
        <ul>{rows.map(row)}</ul>
      </section>
    );
  });
}
