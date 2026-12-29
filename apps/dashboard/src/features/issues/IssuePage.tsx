import { useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LongText } from "../../components/page/Block.tsx";
import { CantOpen, DetailPage, Loading, PageTitle } from "../../components/page/Page.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { Button, CopyButton, ErrorNote } from "../../components/ui/index.ts";
import { cn } from "../../lib/cn.ts";
import { selectEnvironment, useCurrentOrg } from "../studio/index.ts";
import { useIssueEvent, useIssueEvents } from "./api/use-issue-events.ts";
import { useIssue, useSetIssueStatus, type IssueDetailData, type IssueStatus } from "./api/use-issues.ts";
import { Activity } from "./components/detail/Activity.tsx";
import { EventData } from "./components/detail/EventData.tsx";
import { Breadcrumbs, EventNavigator, StackTrace } from "./components/detail/EventPanel.tsx";
import { IssueSidebar } from "./components/detail/IssueSidebar.tsx";
import { issueTitle } from "./text/issue-title.ts";

function EventSection({ issueId }: { issueId: string }) {
  const events = useIssueEvents(issueId);
  const [index, setIndex] = useState(0);
  const event = useIssueEvent(issueId, events.data?.[index]?.id ?? null);
  if (events.isError) return <ErrorNote error={events.error} onRetry={() => void events.refetch()} />;
  if (events.isPending) return <p className="text-muted">Loading events…</p>;
  if (!events.data?.length) return <p className="text-muted">No events stored for this issue.</p>;
  return (
    <>
      <EventNavigator events={events.data} index={index} onIndex={setIndex} />
      {event.isError && <ErrorNote error={event.error} onRetry={() => void event.refetch()} />}
      {event.data && (
        <div className={cn("flex flex-col gap-9 transition-opacity", event.isPlaceholderData && "opacity-50")}>
          <Breadcrumbs event={event.data} />
          <StackTrace event={event.data} />
          <EventData event={event.data} />
        </div>
      )}
    </>
  );
}

const ACTIONS: Record<IssueStatus, { to: IssueStatus; label: string }[]> = {
  unresolved: [
    { to: "ignored", label: "Ignore" },
    { to: "resolved", label: "Mark as fixed" },
  ],
  resolved: [{ to: "unresolved", label: "Reopen" }],
  ignored: [
    { to: "unresolved", label: "Reopen" },
    { to: "resolved", label: "Mark as fixed" },
  ],
};

function TopBar({ issue, canEdit }: { issue: IssueDetailData["issue"]; canEdit: boolean }) {
  const setStatus = useSetIssueStatus();
  const crumb = (
    <>
      <span aria-hidden className="text-faint">
        /
      </span>
      <span className="font-medium">#{issue.number}</span>
    </>
  );
  const actions = (
    <>
      <CopyButton text={window.location.href} label="Copy link" size="bar" className="max-sm:hidden" />
      {canEdit &&
        ACTIONS[issue.status].map(({ to, label }) => (
          <Button
            key={to}
            variant={to === "resolved" ? "primary" : "ghost"}
            className="h-[30px] font-medium"
            disabled={setStatus.isPending}
            onClick={() => setStatus.mutate({ issueId: issue.id, status: to })}
          >
            {label}
          </Button>
        ))}
    </>
  );
  return (
    <>
      <PageBar crumb={crumb} actions={actions} />
      {setStatus.error && <ErrorNote error={setStatus.error} className="px-5 pt-3 md:px-10" />}
    </>
  );
}

export function IssuePage() {
  const { issueId } = useParams({ from: "/issues/$issueId" });
  const issue = useIssue(issueId);
  const environmentId = issue.data?.issue.environmentId;
  // A link can lead to another game's issue: switch to that game so the sidebar and the page agree.
  useEffect(() => {
    if (environmentId) selectEnvironment(environmentId);
  }, [environmentId]);
  const canEdit = (useCurrentOrg()?.role ?? "viewer") !== "viewer";
  if (issue.isPending) return <Loading />;
  if (!issue.data) {
    return (
      <CantOpen
        title="This issue can't be opened"
        why="The link may be wrong, or the issue belongs to a studio you're not in."
        error={issue.error}
        onRetry={() => void issue.refetch()}
        back={{ to: "/issues", label: "All issues" }}
      />
    );
  }
  const { issue: i } = issue.data;
  return (
    <>
      <TopBar issue={i} canEdit={canEdit} />
      <DetailPage key={i.id} asideLabel="Issue details" aside={<IssueSidebar data={issue.data} canEdit={canEdit} />}>
        <PageTitle title={issueTitle(i)}>{i.message && <LongText text={i.message} />}</PageTitle>
        <EventSection issueId={i.id} />
        <Activity issueId={i.id} />
      </DetailPage>
    </>
  );
}
