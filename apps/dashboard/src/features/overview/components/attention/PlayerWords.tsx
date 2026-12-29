import { Link } from "@tanstack/react-router";
import { ErrorNote } from "../../../../components/ui/index.ts";
import { formatAgo, formatNumber, platformName } from "../../../../lib/format.ts";
import { useReports, type ReportSummary } from "../../../reports/index.ts";
import { Section } from "../Section.tsx";

const SHOWN = 4;
/** The API sends at most this many, so past it the number isn't the real count. */
const MOST = 200;

function details(report: ReportSummary): string {
  const device = report.deviceModel ?? platformName(report.platform);
  return [device, `version ${report.build}`, report.screenshot && "with a screenshot"].filter(Boolean).join(", ");
}

function Row({ report }: { report: ReportSummary }) {
  return (
    <li className="border-t border-border">
      <Link to="/reports/$reportId" params={{ reportId: report.id }} className="flex gap-6 py-2.5 outline-none hover:bg-hover/50 focus-visible:bg-hover">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="line-clamp-2 font-medium break-words">{report.message}</span>
          <span className="truncate text-muted">{details(report)}</span>
        </span>
        <span className="shrink-0 text-dim">{formatAgo(report.receivedAt)}</span>
      </Link>
    </li>
  );
}

/** The newest open reports, in the players' own words. */
export function PlayerWords({ environmentId }: { environmentId: string }) {
  const reports = useReports(environmentId, "open");
  const count = reports.data?.length ?? 0;
  return (
    <Section title="What players wrote" more={{ to: "/reports", label: count > SHOWN && count < MOST ? `All ${formatNumber(count)}` : "All reports" }}>
      {reports.isPending && <p className="text-muted">Loading…</p>}
      {reports.isError && <ErrorNote error={reports.error} onRetry={() => void reports.refetch()} />}
      {reports.data && count === 0 && <p className="text-muted">No open reports. When players write to you from the game, it shows up here.</p>}
      {reports.data && count > 0 && (
        <ul>
          {reports.data.slice(0, SHOWN).map((r) => (
            <Row key={r.id} report={r} />
          ))}
        </ul>
      )}
    </Section>
  );
}
