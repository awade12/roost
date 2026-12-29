import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SideCard } from "../../../components/page/Block.tsx";
import { CopyButton } from "../../../components/ui/index.ts";
import { formatAgo, platformName } from "../../../lib/format.ts";
import { StatusIcon } from "../../issues/index.ts";
import type { ReportDetail } from "../api/use-reports.ts";
import { CATEGORY } from "./ReportList.tsx";

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-3">
      <dt className="w-16 shrink-0 text-dim">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-soft">{children}</dd>
    </div>
  );
}

const link = "text-fg underline-offset-2 hover:underline";

/** Where the report stands, who sent it and what they were playing on. */
export function ReportSidebar({ report }: { report: ReportDetail["report"] }) {
  const open = report.status === "open";
  return (
    <>
      <SideCard title="Details">
        <p className="flex h-7 items-center gap-2.5 font-medium">
          <StatusIcon mark={open ? "ongoing" : "resolved"} />
          {open ? "Open" : "Closed"}
        </p>
        <dl className="flex flex-col gap-2">
          <Line label="Kind">{CATEGORY[report.category]}</Line>
          <Line label="Sent">{formatAgo(report.receivedAt)}</Line>
          {report.issueId && report.issueNumber !== null && (
            <Line label="Issue">
              <Link to="/issues/$issueId" params={{ issueId: report.issueId }} className={link}>
                #{report.issueNumber}
              </Link>
            </Line>
          )}
        </dl>
      </SideCard>
      {report.email && (
        <SideCard title="Wants a reply">
          <p className="break-all text-soft">{report.email}</p>
          <CopyButton text={report.email} label="Copy address" className="-ml-2 self-start" />
        </SideCard>
      )}
      <SideCard title="Player">
        <dl className="flex flex-col gap-2">
          <Line label="ID">
            <Link to="/players/$playerId" params={{ playerId: report.playerId }} className={link}>
              {report.playerId}
            </Link>
          </Line>
          <Line label="Version">{report.build}</Line>
          <Line label="Device">{report.deviceModel || "Not sent"}</Line>
          <Line label="System">{[platformName(report.platform), report.osVersion].filter(Boolean).join(" ")}</Line>
          {report.sessionId && <Line label="Session">{report.sessionId}</Line>}
        </dl>
      </SideCard>
    </>
  );
}
