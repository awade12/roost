import { useState } from "react";
import { Loading, NoGame } from "../../components/page/Page.tsx";
import { EmptyState, ErrorNote, Pills } from "../../components/ui/index.ts";
import { useCurrentOrg, useEnvironment, useMembers } from "../studio/index.ts";
import { useIssues, type IssueStatus } from "./api/use-issues.ts";
import { IssueList } from "./components/list/IssueList.tsx";

const TABS: { value: IssueStatus; label: string }[] = [
  { value: "unresolved", label: "Open" },
  { value: "resolved", label: "Fixed" },
  { value: "ignored", label: "Ignored" },
];

const EMPTY_TITLE: Record<IssueStatus, string> = { unresolved: "All clear", resolved: "Nothing fixed yet", ignored: "Nothing ignored" };

const EMPTY: Record<IssueStatus, string> = {
  unresolved: "No open crashes or errors. Reports from the SDK show up here, grouped by cause.",
  resolved: "Issues you mark as fixed show up here. If one happens again, it reopens by itself.",
  ignored: "Issues you ignore show up here.",
};

/** The API sends at most this many. */
const MOST = 200;

function Issues({ environmentId }: { environmentId: string }) {
  const [status, setStatus] = useState<IssueStatus>("unresolved");
  const issues = useIssues(environmentId, status);
  const members = useMembers(useCurrentOrg()?.id);
  const names = new Map((members.data ?? []).map((m) => [m.id, m.email]));
  return (
    <div className="flex flex-col">
      <div className="px-5 pt-1 pb-3">
        <Pills label="Issue status" options={TABS} value={status} onChange={setStatus} />
      </div>
      {issues.isPending && <p className="px-5 py-3 text-muted">Loading…</p>}
      {issues.isError && <ErrorNote error={issues.error} onRetry={() => void issues.refetch()} className="px-5 py-3" />}
      {issues.data?.length === 0 && <EmptyState title={EMPTY_TITLE[status]}>{EMPTY[status]}</EmptyState>}
      <IssueList issues={issues.data ?? []} grouped={status === "unresolved"} members={names} />
      {issues.data?.length === MOST && <p className="px-5 py-4 text-dim">These are the {MOST} most recent. Fix or ignore some to see older ones.</p>}
    </div>
  );
}

export function IssuesPage() {
  const { selected, games } = useEnvironment();
  if (games.isPending) return <Loading />;
  if (!selected) return <NoGame>Crashes and errors from your game show up here.</NoGame>;
  return <Issues environmentId={selected.env.id} />;
}
