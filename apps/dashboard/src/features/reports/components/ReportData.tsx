import { Block } from "../../../components/page/Block.tsx";
import { Facts, factsOf } from "../../../components/page/Facts.tsx";
import { StepsBefore, type Crumb } from "../../issues/index.ts";
import type { ReportDetail } from "../api/use-reports.ts";

/** What the player did before writing, then everything else the game sent along. */
export function ReportData({ report }: { report: ReportDetail["report"] }) {
  // Stored as JSON; the API checked every breadcrumb against its contract when the report came in.
  const crumbs = report.breadcrumbs as Crumb[];
  const groups = [["Tags", report.tags] as const, ...Object.entries(report.contexts), ["Extra data", report.extra] as const];
  return (
    <>
      <StepsBefore title="Just before they wrote" crumbs={crumbs} at={new Date(report.reportedAt)} end={{ when: "Report", name: "Wrote to you" }} />
      {groups.map(
        ([name, values], i) =>
          Object.keys(values).length > 0 && (
            <Block key={i} title={name}>
              <Facts entries={factsOf(values)} />
            </Block>
          ),
      )}
    </>
  );
}
