import type { Clickhouse } from "@roost/clickhouse";
import type { Db } from "@roost/db";
import type { Storage } from "../storage/index.ts";
import { gamesToClean, getRetention, scopeFor, type Scope } from "./policy.ts";
import { deleteOldRows, StuckDeleteError } from "./steps/clickhouse.ts";
import { removeAttachments, removePendingCrashes, removeReports, removeStrayFiles, type FileResult } from "./steps/files.ts";
import { cleanIssues } from "./steps/issues.ts";

type Deps = { db: Db; ch: Clickhouse; storage: Storage };
type Step = "pendingCrashes" | "reports" | "attachments" | "strayFiles" | "events" | "crashes" | "aiCalls" | "issues";

export type RemovedCounts = Partial<Record<Step, number>>;
/** Counts and step names only: safe to log. `failed` steps are tried again by the next run. */
export type GameResult = { gameId: string; removed: RemovedCounts; failed: string[] };

const steps = ({ db, ch, storage }: Deps, scope: Scope): [Step, () => Promise<number | FileResult>][] => [
  ["pendingCrashes", () => removePendingCrashes(db, storage, scope)],
  ["reports", () => removeReports(db, storage, scope)],
  ["attachments", () => removeAttachments(db, storage, scope)],
  ["strayFiles", () => removeStrayFiles(storage, scope)],
  ["events", () => deleteOldRows(ch, "events", scope)],
  ["crashes", () => deleteOldRows(ch, "crash_events", scope)],
  ["aiCalls", () => deleteOldRows(ch, "ai_calls", scope)],
  ["issues", () => cleanIssues(db, ch, scope)],
];

/** Each step stands alone, so storage being down doesn't keep old events around. */
async function cleanGame(deps: Deps, scope: Scope): Promise<GameResult> {
  const result: GameResult = { gameId: scope.gameId, removed: {}, failed: [] };
  for (const [name, run] of steps(deps, scope)) {
    try {
      const done = await run();
      const { removed, failed } = typeof done === "number" ? { removed: done, failed: 0 } : done;
      if (removed) result.removed[name] = removed;
      if (failed) result.failed.push(`${name}: ${failed} files couldn't be deleted`);
    } catch (err) {
      // Only the kind of error: a database error's message quotes the query's values.
      result.failed.push(`${name}: ${err instanceof StuckDeleteError ? err.message : err instanceof Error ? err.name : "unknown error"}`);
    }
  }
  return result;
}

/**
 * Deletes what each game's players sent longer ago than the game keeps it. Games without the setting
 * aren't touched. Everything is a repeatable delete, so running it again, or in two workers at once, is safe.
 */
export async function removeOldPlayerData(deps: Deps, { now, onlyGameId }: { now?: Date; onlyGameId?: string } = {}): Promise<GameResult[]> {
  const results: GameResult[] = [];
  for (const gameId of await gamesToClean(deps.db, onlyGameId)) {
    // Read again per game: an earlier game can take a while, and someone may have switched this one off.
    const days = await getRetention(deps.db, gameId);
    if (days === null) continue;
    const scope = await scopeFor(deps.db, gameId, days, now);
    if (scope.environmentIds.length > 0) results.push(await cleanGame(deps, scope));
  }
  return results;
}
