import type { ReactNode } from "react";
import type { ReportSummary } from "../api/use-reports.ts";

const LOOK: Record<ReportSummary["category"], { color: string; shape: ReactNode }> = {
  crash: { color: "text-danger", shape: <path d="M8.8 1.8L3.5 9h4l-.8 5.2L12.5 7h-4z" /> },
  bug: { color: "text-warn", shape: <path d="M5 6.5a3 3 0 0 1 6 0v3.4a3 3 0 0 1-6 0zM8 6.8v6M5 8.7H2.2M13.8 8.7H11M5 6.2L3 4.6M11 6.2l2-1.6M5.3 11.4l-1.9 1.5M10.7 11.4l1.9 1.5" /> },
  feedback: { color: "text-ok", shape: <path d="M8 13.2S2.3 10 2.3 6.2A2.9 2.9 0 0 1 8 5.1a2.9 2.9 0 0 1 5.7 1.1C13.7 10 8 13.2 8 13.2z" /> },
  other: { color: "text-dim", shape: <path d="M2.5 3.5h11v7.5H7.2l-3 2.5v-2.5H2.5z" /> },
};

/** Always next to the category's name, or with it one click away, so it's never color alone. */
export function CategoryIcon({ category }: { category: ReportSummary["category"] }) {
  const { color, shape } = LOOK[category];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${color}`}>
      {shape}
    </svg>
  );
}
