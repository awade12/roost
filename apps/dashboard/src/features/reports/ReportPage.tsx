import { useEffect } from "react";
import { LongText } from "../../components/page/Block.tsx";
import { CantOpen, DetailPage, Loading, PageTitle } from "../../components/page/Page.tsx";
import { PageBar } from "../../components/page/PageBar.tsx";
import { Button, CopyButton, ErrorNote } from "../../components/ui/index.ts";
import { formatAgo } from "../../lib/format.ts";
import { selectEnvironment, useCurrentOrg } from "../studio/index.ts";
import { useReport, useSetReportStatus, type ReportDetail } from "./api/use-reports.ts";
import { ReportData } from "./components/ReportData.tsx";
import { ReportFiles } from "./components/ReportFiles.tsx";
import { ReportSidebar } from "./components/ReportSidebar.tsx";

type Report = ReportDetail["report"];

const TITLE: Record<Report["category"], string> = { bug: "A player reported a bug", feedback: "A player sent feedback", crash: "A player reported a crash", other: "A player wrote to you" };
/** Past this a message reads better as text under a title than as the title. */
const SHORT = 120;

function TopBar({ report, canEdit }: { report: Report; canEdit: boolean }) {
  const setStatus = useSetReportStatus(report.id);
  const open = report.status === "open";
  const crumb = (
    <>
      <span aria-hidden className="text-faint">
        /
      </span>
      <span className="font-medium">{formatAgo(report.receivedAt)}</span>
    </>
  );
  const actions = (
    <>
      <CopyButton text={window.location.href} label="Copy link" size="bar" className="max-sm:hidden" />
      {canEdit && (
        <Button variant={open ? "primary" : "ghost"} size="bar" disabled={setStatus.isPending} onClick={() => setStatus.mutate(open ? "closed" : "open")}>
          {open ? "Close report" : "Reopen"}
        </Button>
      )}
    </>
  );
  return (
    <>
      <PageBar crumb={crumb} actions={actions} />
      {setStatus.error && <ErrorNote error={setStatus.error} className="px-5 pt-3 md:px-10" />}
    </>
  );
}

export function ReportPage({ reportId }: { reportId: string }) {
  const data = useReport(reportId);
  const canEdit = (useCurrentOrg()?.role ?? "viewer") !== "viewer";
  const environmentId = data.data?.report.environmentId;
  // A link can lead to another game's report: switch to that game so the sidebar and the page agree.
  useEffect(() => {
    if (environmentId) selectEnvironment(environmentId);
  }, [environmentId]);
  if (data.isPending) return <Loading />;
  if (!data.data) {
    return (
      <CantOpen
        title="This report can't be opened"
        why="The link may be wrong, or the report belongs to a studio you're not in."
        error={data.error}
        onRetry={() => void data.refetch()}
        back={{ to: "/reports", label: "All reports" }}
      />
    );
  }
  const { report, attachments } = data.data;
  const short = report.message.length <= SHORT && !report.message.includes("\n");
  return (
    <>
      <TopBar report={report} canEdit={canEdit} />
      <DetailPage key={report.id} asideLabel="Report details" aside={<ReportSidebar report={report} />}>
        <PageTitle title={short ? report.message : TITLE[report.category]}>{!short && <LongText text={report.message} />}</PageTitle>
        <ReportFiles files={attachments} />
        <ReportData report={report} />
      </DetailPage>
    </>
  );
}
