import type { Clickhouse } from "@roost/clickhouse";
import { issues, type Db } from "@roost/db";
import { and, asc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";
import { lockIssues } from "../../issues/index.ts";
import type { Scope } from "../policy.ts";

const BATCH = 500;
/** Same length as when an issue is created. */
const MESSAGE_LENGTH = 500;

type IssueRow = { id: string; environmentId: string; type: string; message: string; lastReceivedAt: Date | null };
type Latest = { type: string; message: string };

/** The newest crash still inside the keep window, per issue. */
async function latestCrashes(ch: Clickhouse, scope: Scope, ids: string[]): Promise<Map<string, Latest>> {
  const result = await ch.query({
    // The aliases differ from the columns on purpose: ClickHouse would read them inside argMax.
    query: `SELECT issue_id, argMax(type, received_at) AS last_type, argMax(message, received_at) AS last_message FROM crash_events
            WHERE environment_id IN {envs:Array(UUID)} AND issue_id IN {ids:Array(UUID)} AND received_at >= fromUnixTimestamp64Milli({cutoff:Int64})
            GROUP BY issue_id`,
    query_params: { envs: scope.environmentIds, ids, cutoff: scope.cutoff.getTime() },
    format: "JSONEachRow",
  });
  const rows = await result.json<{ issue_id: string; last_type: string; last_message: string }>();
  // Postgres text can't hold NUL characters; ClickHouse can.
  const clean = (text: string) => text.replaceAll("\0", "");
  return new Map(rows.map((r) => [r.issue_id, { type: clean(r.last_type), message: clean(r.last_message).slice(0, MESSAGE_LENGTH) }]));
}

/** Calls `handle` with a batch of the game's issues: the ones with no crash left, and the rest with their newest. */
async function eachBatch(db: Db, ch: Clickhouse, scope: Scope, handle: (empty: IssueRow[], live: { issue: IssueRow; latest: Latest }[]) => Promise<void>) {
  let after: string | undefined;
  for (;;) {
    const rows: IssueRow[] = await db
      .select({ id: issues.id, environmentId: issues.environmentId, type: issues.type, message: issues.message, lastReceivedAt: issues.lastReceivedAt })
      .from(issues)
      .where(and(inArray(issues.environmentId, scope.environmentIds), after ? gt(issues.id, after) : undefined))
      .orderBy(asc(issues.id))
      .limit(BATCH);
    if (rows.length === 0) return;
    const latest = await latestCrashes(ch, scope, rows.map((r) => r.id));
    const empty = rows.filter((r) => !latest.has(r.id) && (!r.lastReceivedAt || r.lastReceivedAt < scope.cutoff));
    const live = rows.flatMap((issue) => {
      const found = latest.get(issue.id);
      return found ? [{ issue, latest: found }] : [];
    });
    await handle(empty, live);
    after = rows.at(-1)?.id;
  }
}

/** Deletes issues unless a crash joined one since we looked: the check is repeated under ingest's own lock. */
async function deleteIssues(db: Db, scope: Scope, environmentId: string, ids: string[]): Promise<number> {
  return db.transaction(async (tx) => {
    await lockIssues(tx, environmentId);
    const gone = await tx
      .delete(issues)
      .where(and(eq(issues.environmentId, environmentId), inArray(issues.id, ids), or(isNull(issues.lastReceivedAt), lt(issues.lastReceivedAt, scope.cutoff))))
      .returning({ id: issues.id });
    return gone.length;
  });
}

/**
 * An issue carries the message of the first crash in it, which can quote a player. When its last crash
 * is too old the issue goes, with its comments. While it still happens, it takes its newest crash's
 * message, so no old one is kept.
 */
export async function cleanIssues(db: Db, ch: Clickhouse, scope: Scope): Promise<number> {
  let removed = 0;
  await eachBatch(db, ch, scope, async (empty, live) => {
    for (const environmentId of new Set(empty.map((i) => i.environmentId))) {
      removed += await deleteIssues(db, scope, environmentId, empty.filter((i) => i.environmentId === environmentId).map((i) => i.id));
    }
    for (const { issue, latest } of live) {
      if (issue.type === latest.type && issue.message === latest.message) continue;
      await db.update(issues).set(latest).where(and(eq(issues.environmentId, issue.environmentId), eq(issues.id, issue.id)));
    }
  });
  return removed;
}

export async function countEmptyIssues(db: Db, ch: Clickhouse, scope: Scope): Promise<number> {
  let n = 0;
  await eachBatch(db, ch, scope, async (empty) => void (n += empty.length));
  return n;
}
