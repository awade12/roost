import type { IssueStatus } from "../../api/use-issues.ts";

export type IssueGroup = "regressed" | "new" | "ongoing";
export type IssueMark = IssueGroup | "resolved" | "ignored";

const NEW_FOR_MS = 7 * 86_400_000; // Same week as the sidebar count (core's issueBadgeCounts).

/** Came back = seen again after being fixed. New = first seen in the last 7 days. */
export function groupOf(issue: { regressedAt: string | null; firstSeenAt: string }): IssueGroup {
  if (issue.regressedAt) return "regressed";
  return Date.now() - new Date(issue.firstSeenAt).getTime() < NEW_FOR_MS ? "new" : "ongoing";
}

export function markOf(issue: { status: IssueStatus; regressedAt: string | null; firstSeenAt: string }): IssueMark {
  return issue.status === "unresolved" ? groupOf(issue) : issue.status;
}

export const MARK_LABEL: Record<IssueMark, string> = {
  regressed: "Came back",
  new: "New this week",
  ongoing: "Still happening",
  resolved: "Fixed",
  ignored: "Ignored",
};

const line = { stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const cut = { ...line, className: "stroke-panel" };

const MARKS: Record<IssueMark, { color: string; shape: React.ReactNode }> = {
  regressed: {
    color: "text-warn",
    shape: (
      <>
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="M5.2 8.2A2.9 2.9 0 1 0 6.2 5.9M5.4 4.6v2h2" {...cut} />
      </>
    ),
  },
  new: {
    color: "text-danger",
    shape: (
      <>
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="M8 4.6v3.8M8 11.1v.1" {...cut} strokeWidth={1.7} />
      </>
    ),
  },
  ongoing: {
    color: "text-dim",
    shape: (
      <>
        <circle cx="8" cy="8" r="6.2" {...line} />
        <circle cx="8" cy="8" r="2" fill="currentColor" />
      </>
    ),
  },
  resolved: {
    color: "text-ok",
    shape: (
      <>
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="M5 8.2l2.1 2.1L11 6.2" {...cut} />
      </>
    ),
  },
  ignored: {
    color: "text-dim",
    shape: (
      <>
        <circle cx="8" cy="8" r="6.2" {...line} />
        <path d="M5.5 8h5" {...line} />
      </>
    ),
  },
};

/** Always shown next to its label or group heading, so status is never color alone. */
export function StatusIcon({ mark }: { mark: IssueMark }) {
  const { color, shape } = MARKS[mark];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden className={`shrink-0 ${color}`}>
      {shape}
    </svg>
  );
}
