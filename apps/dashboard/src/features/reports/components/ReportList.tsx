import { Link } from "@tanstack/react-router";
import { ListHeading } from "../../../components/page/Block.tsx";
import { byDay, formatAgo, formatCount, platformName } from "../../../lib/format.ts";
import type { ReportSummary } from "../api/use-reports.ts";
import { CategoryIcon } from "./CategoryIcon.tsx";

export const CATEGORY: Record<ReportSummary["category"], string> = { bug: "Bug", feedback: "Feedback", crash: "Crash", other: "Other" };

function details(r: ReportSummary): string {
  const files = r.attachmentCount > 0 && formatCount(r.attachmentCount, "file");
  return [r.deviceModel ?? platformName(r.platform), `version ${r.build}`, files, r.hasEmail && "wants a reply"].filter(Boolean).join(", ");
}

function Row({ report: r }: { report: ReportSummary }) {
  return (
    <li className="border-b border-border last:border-b-0">
      <Link to="/reports/$reportId" params={{ reportId: r.id }} className="flex gap-3 px-5 py-2.5 outline-none hover:bg-hover/60 focus-visible:bg-hover">
        <span className="pt-0.5">
          <CategoryIcon category={r.category} />
          <span className="sr-only sm:hidden">{CATEGORY[r.category]}: </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="line-clamp-2 font-medium break-words">{r.message}</span>
          <span className="truncate text-muted">{details(r)}</span>
        </span>
        <span className="hidden w-40 shrink-0 truncate pl-4 text-right text-muted lg:block" title={r.playerId}>
          {r.playerId}
        </span>
        <span className="hidden w-20 shrink-0 text-right text-muted sm:block">{CATEGORY[r.category]}</span>
        <span className="w-24 shrink-0 text-right text-dim">{formatAgo(r.receivedAt)}</span>
      </Link>
    </li>
  );
}

/** By the day they came in. The players' own words first; who and where underneath. */
export function ReportList({ reports }: { reports: ReportSummary[] }) {
  return byDay(reports, (r) => new Date(r.receivedAt)).map((group) => (
    <section key={group.day}>
      <ListHeading title={group.day} note={group.items.length} />
      <ul>
        {group.items.map((r) => (
          <Row key={r.id} report={r} />
        ))}
      </ul>
    </section>
  ));
}
