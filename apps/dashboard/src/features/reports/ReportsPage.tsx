import { useState } from "react";
import { Loading, NoGame } from "../../components/page/Page.tsx";
import { EmptyState, ErrorNote, Pills } from "../../components/ui/index.ts";
import { useEnvironment } from "../studio/index.ts";
import { useReports, type ReportStatus } from "./api/use-reports.ts";
import { ReportList } from "./components/ReportList.tsx";

const TABS: { value: ReportStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
];

/** The API sends at most this many. */
const MOST = 200;

function Empty({ status }: { status: ReportStatus }) {
  if (status === "closed") return <EmptyState title="Nothing closed yet">Reports you close show up here.</EmptyState>;
  return (
    <EmptyState title="No open reports">
      When players write to you from the game, it shows up here with their screenshot and what they did before. Send one with <code className="font-mono text-xs">roost.report()</code>.
    </EmptyState>
  );
}

function Reports({ environmentId }: { environmentId: string }) {
  const [status, setStatus] = useState<ReportStatus>("open");
  const reports = useReports(environmentId, status);
  return (
    <div className="flex flex-col pb-6">
      <div className="px-5 pt-1 pb-3">
        <Pills label="Report status" options={TABS} value={status} onChange={setStatus} />
      </div>
      {reports.isPending && <p className="px-5 py-3 text-muted">Loading…</p>}
      {reports.isError && <ErrorNote error={reports.error} onRetry={() => void reports.refetch()} className="px-5 py-3" />}
      {reports.data?.length === 0 && <Empty status={status} />}
      {reports.data && reports.data.length > 0 && <ReportList reports={reports.data} />}
      {reports.data?.length === MOST && <p className="px-5 py-4 text-dim">These are the {MOST} most recent.{status === "open" && " Close some to see older ones."}</p>}
    </div>
  );
}

/** What players wrote from inside the game, for the selected environment. */
export function ReportsPage() {
  const { selected, games } = useEnvironment();
  if (games.isPending) return <Loading />;
  if (!selected) return <NoGame>What players write to you from the game shows up here.</NoGame>;
  return <Reports key={selected.env.id} environmentId={selected.env.id} />;
}
