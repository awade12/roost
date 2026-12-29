import { useState } from "react";
import { BarList } from "../../../../components/charts/BarList.tsx";
import { MoreButton, SideCard } from "../../../../components/page/Block.tsx";
import { ErrorNote } from "../../../../components/ui/index.ts";
import { formatAgo, formatNumber, formatPercent, platformName } from "../../../../lib/format.ts";
import { useSendToLinear } from "../../api/use-issue-collab.ts";
import type { IssueDetailData } from "../../api/use-issues.ts";
import { AssigneeSelect } from "../fields/AssigneeSelect.tsx";
import { LabelPicker } from "../fields/LabelPicker.tsx";
import { timesText } from "../../text/wording.ts";
import { MARK_LABEL, markOf, StatusIcon } from "../list/StatusIcon.tsx";

function Linear({ issue, canEdit }: { issue: IssueDetailData["issue"]; canEdit: boolean }) {
  const send = useSendToLinear(issue.id);
  if (issue.linearUrl) {
    return (
      <a href={issue.linearUrl} target="_blank" rel="noreferrer" className="flex h-7 items-center font-medium underline-offset-2 hover:underline">
        {issue.linearIdentifier} in Linear
      </a>
    );
  }
  if (!canEdit) return null;
  return (
    <>
      <button type="button" disabled={send.isPending} onClick={() => send.mutate()} className="flex h-7 items-center font-medium text-soft hover:text-fg disabled:opacity-50">
        {send.isPending ? "Sending…" : "Send to Linear"}
      </button>
      {send.error && <ErrorNote error={send.error} className="text-xs" />}
    </>
  );
}

type Tag = IssueDetailData["tags"][number];

/** Each value's share of all the times it happened. */
function Shares({ items, total }: { items: { name: string; count: number }[]; total: number }) {
  return <BarList compact of={total} items={items.map((i) => ({ name: i.name, value: i.count, shown: formatPercent(i.count / Math.max(total, 1), 0) }))} />;
}

/** The value a tag had every single time, or null when it varied. */
const always = (t: Tag, total: number) => (t.values.length === 1 && t.values[0]?.count === total ? t.values[0].value : null);

/** Tags that never varied: a bar at 100% each would say less than a line does. */
function SameEveryTime({ tags, total }: { tags: Tag[]; total: number }) {
  return (
    <SideCard title="The same every time">
      <dl className="flex flex-col gap-2">
        {tags.map((t) => (
          <div key={t.key} className="flex items-baseline gap-3">
            <dt className="w-20 shrink-0 truncate text-dim" title={t.key}>
              {t.key}
            </dt>
            <dd className="line-clamp-3 min-w-0 flex-1 break-words text-soft">{always(t, total)}</dd>
          </div>
        ))}
      </dl>
    </SideCard>
  );
}

const TAGS = 4;

export function IssueSidebar({ data, canEdit }: { data: IssueDetailData; canEdit: boolean }) {
  const { issue, detail, tags } = data;
  const mark = markOf(issue);
  const [allTags, setAllTags] = useState(false);
  const fixed = tags.filter((t) => always(t, detail.events) !== null);
  const varied = tags.filter((t) => always(t, detail.events) === null);
  const shownTags = allTags ? varied : varied.slice(0, TAGS);
  const shownFixed = allTags ? fixed : fixed.slice(0, TAGS * 2);
  const hidden = tags.length - shownTags.length - shownFixed.length;
  return (
    <>
      <SideCard title="Details">
        <div className="flex flex-col gap-1.5">
          <p className="flex h-7 items-center gap-2.5 font-medium">
            <StatusIcon mark={mark} />
            {MARK_LABEL[mark]}
          </p>
          <AssigneeSelect issueId={issue.id} assigneeId={issue.assigneeId} disabled={!canEdit} />
          <LabelPicker gameId={data.gameId} issueId={issue.id} current={issue.labels} disabled={!canEdit} />
          <Linear issue={issue} canEdit={canEdit} />
        </div>
      </SideCard>
      <SideCard title="Who it hit">
        <p className="flex items-baseline gap-2">
          <span className="text-xl leading-7 font-semibold">
            {formatNumber(detail.players)} {detail.players === 1 ? "player" : "players"}
          </span>
          <span className="text-muted">
            {timesText(issue.kind, detail.events, formatNumber(detail.events))}
          </span>
        </p>
        <Shares items={detail.platforms.map((p) => ({ ...p, name: platformName(p.name) }))} total={detail.events} />
      </SideCard>
      <SideCard title="Game versions">
        <Shares items={detail.builds} total={detail.events} />
        <p className="break-words text-muted">
          First seen {formatAgo(issue.firstSeenAt)} in {issue.firstBuild}
          <br />
          Last seen {formatAgo(issue.lastSeenAt)} in {issue.lastBuild}
        </p>
      </SideCard>
      {shownTags.map((t) => (
        <SideCard key={t.key} title={t.key}>
          <Shares items={t.values.map((v) => ({ name: v.value, count: v.count }))} total={detail.events} />
        </SideCard>
      ))}
      {shownFixed.length > 0 && <SameEveryTime tags={shownFixed} total={detail.events} />}
      {hidden > 0 && <MoreButton onClick={() => setAllTags(true)}>{`Show ${hidden} more ${hidden === 1 ? "tag" : "tags"}`}</MoreButton>}
    </>
  );
}
