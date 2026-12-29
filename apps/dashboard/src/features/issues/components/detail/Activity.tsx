import { useState, type FormEvent, type ReactNode } from "react";
import { Avatar, Button, ErrorNote, Textarea } from "../../../../components/ui/index.ts";
import { formatAgo, personName } from "../../../../lib/format.ts";
import { useMe } from "../../../session/index.ts";
import { useActivity, useComment, type Activity as Entry } from "../../api/use-issue-collab.ts";
import type { IssueStatus } from "../../api/use-issues.ts";
import { MARK_LABEL, StatusIcon } from "../list/StatusIcon.tsx";
import { Block } from "../../../../components/page/Block.tsx";

type Data = Record<string, string | null | undefined>;
// Activity data is free-form JSON whose shape depends on the kind; every field is optional here.
const dataOf = (a: Entry) => (a.data ?? {}) as Data;

const STATUS_CHANGE: Record<IssueStatus, string> = { unresolved: "reopened this", resolved: "marked this as fixed", ignored: "ignored this" };

/** One line for each non-comment change. */
function describe(a: Entry): string {
  const d = dataOf(a);
  switch (a.kind) {
    case "status":
      if (d.reason === "regression") return `Came back in ${d.build ?? "a new version"} and reopened`;
      if (d.reason === "auto") return `Marked as fixed after ${d.days ?? "some"} quiet days`;
      return STATUS_CHANGE[d.to as IssueStatus] ?? `changed the status to ${d.to}`; // unknown statuses fall through to the raw value
    case "assigned":
      return d.to ? "assigned this" : "unassigned this";
    case "labeled":
      return `added the label ${d.label}`;
    case "unlabeled":
      return `removed the label ${d.label}`;
    case "linear":
      return `sent this to Linear as ${d.identifier}`;
    default:
      return "";
  }
}

function Change({ entry }: { entry: Entry }) {
  const d = dataOf(entry);
  const automatic = entry.kind === "status" && (d.reason === "regression" || d.reason === "auto");
  const who = entry.userEmail ? personName(entry.userEmail) : d.via === "mcp" ? "An agent (MCP)" : "Roost";
  let icon: ReactNode = <span className="size-1.5 rounded-full bg-faint" />;
  if (automatic) icon = <StatusIcon mark={d.reason === "regression" ? "regressed" : "resolved"} />;
  else if (entry.kind === "status" && d.to && d.to in MARK_LABEL) icon = <StatusIcon mark={d.to === "resolved" ? "resolved" : "ignored"} />;
  return (
    <li className="flex items-baseline gap-2.5">
      <span className="flex h-4 w-5 shrink-0 items-center justify-center self-center">{icon}</span>
      <span className="min-w-0 break-words text-soft">
        {!automatic && <span className="font-medium text-fg">{who} </span>}
        {describe(entry)}
      </span>
      <span className="shrink-0 text-dim">{formatAgo(entry.createdAt)}</span>
    </li>
  );
}

function Comment({ entry, mine, onDelete }: { entry: Entry; mine: boolean; onDelete: () => void }) {
  const who = entry.userEmail ? personName(entry.userEmail) : "Someone";
  return (
    <li className="group flex gap-2.5">
      <Avatar name={who} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <span className="font-medium" title={entry.userEmail ?? undefined}>
            {who}
          </span>
          <span className="text-dim">{formatAgo(entry.createdAt)}</span>
          {mine && (
            <button type="button" className="ml-auto text-dim opacity-0 group-hover:opacity-100 hover:text-danger focus-visible:opacity-100" onClick={onDelete}>
              Delete
            </button>
          )}
        </div>
        <p className="text-sm leading-[22px] break-words whitespace-pre-wrap text-soft">{entry.body}</p>
      </div>
    </li>
  );
}

/** Notes from the team and every change to the issue, with a box to write one. */
export function Activity({ issueId }: { issueId: string }) {
  const activity = useActivity(issueId);
  const { add, remove } = useComment(issueId);
  const myId = useMe().data?.id;
  const [body, setBody] = useState("");
  const failed = add.error ?? remove.error;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    add.mutate(body.trim(), { onSuccess: () => setBody("") });
  };
  return (
    <Block title="Notes">
      {activity.isPending && <p className="text-muted">Loading…</p>}
      {activity.isError && <ErrorNote error={activity.error} onRetry={() => void activity.refetch()} />}
      {activity.data && activity.data.length > 0 && (
        <ol className="flex flex-col gap-3.5">
          {activity.data.map((a) =>
            a.kind === "comment" ? <Comment key={a.id} entry={a} mine={a.userId === myId} onDelete={() => remove.mutate(a.id)} /> : <Change key={a.id} entry={a} />,
          )}
        </ol>
      )}
      <form onSubmit={submit} className="flex flex-col gap-2">
        <Textarea aria-label="Write a note" placeholder="Write a note" rows={body ? 3 : 1} className="!min-h-10" maxLength={10_000} value={body} onChange={(e) => setBody(e.target.value)} />
        {failed && <ErrorNote error={failed} />}
        {body.trim() && (
          <Button variant="primary" className="self-end" disabled={add.isPending}>
            {add.isPending ? "Adding…" : "Add note"}
          </Button>
        )}
      </form>
    </Block>
  );
}
