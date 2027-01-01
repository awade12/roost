import type { Clickhouse } from "@roost/clickhouse";
import type { Db } from "@roost/db";
import { scopeFor } from "./policy.ts";
import { countOldRows } from "./steps/clickhouse.ts";
import { countOldFiles } from "./steps/files.ts";
import { countEmptyIssues } from "./steps/issues.ts";

export type RemovalPreview = { events: number; crashes: number; issues: number; reports: number; files: number; aiCalls: number };

/** What the next clean-up would delete if the game kept data for `days`. Changes nothing. */
export async function previewRemoval({ db, ch }: { db: Db; ch: Clickhouse }, gameId: string, days: number, now?: Date): Promise<RemovalPreview> {
  const scope = await scopeFor(db, gameId, days, now);
  if (scope.environmentIds.length === 0) return { events: 0, crashes: 0, issues: 0, reports: 0, files: 0, aiCalls: 0 };
  const [events, crashes, aiCalls, rows, issues] = await Promise.all([
    countOldRows(ch, "events", scope),
    countOldRows(ch, "crash_events", scope),
    countOldRows(ch, "ai_calls", scope),
    countOldFiles(db, scope),
    countEmptyIssues(db, ch, scope),
  ]);
  return { events, crashes: crashes + rows.pending, issues, reports: rows.reports, files: rows.files, aiCalls };
}
