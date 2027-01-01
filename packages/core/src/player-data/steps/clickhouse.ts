import type { Clickhouse } from "@roost/clickhouse";
import { z } from "zod";
import type { Scope } from "../policy.ts";

/** ClickHouse tables with a player in every row, and the column the server dated them with. */
const RECEIVED_AT = { events: "received_at", crash_events: "received_at", ai_calls: "created_at" } as const;
export type PlayerTable = keyof typeof RECEIVED_AT;

/** The clean-up runs every 6 hours; a rewrite that outlives a whole round is stuck. */
const STUCK_AFTER_HOURS = 6;

/** Its message holds no data, so unlike a database error it can be logged. */
export class StuckDeleteError extends Error {}

const literal = (id: string) => `'${z.uuid().parse(id)}'`;

/**
 * Written out instead of using query parameters because ClickHouse stores an ALTER's text and runs it
 * later. Only checked UUIDs and a number go in.
 */
function oldRows(table: PlayerTable, { gameId, environmentIds, cutoff }: Scope): string {
  const owner = table === "ai_calls" ? `game_id = ${literal(gameId)}` : `environment_id IN (${environmentIds.map(literal).join(", ")})`;
  return `${owner} AND ${RECEIVED_AT[table]} < fromUnixTimestamp64Milli(toInt64(${cutoff.getTime()}))`;
}

async function one<T>(ch: Clickhouse, query: string, params: Record<string, string> = {}): Promise<T | undefined> {
  const result = await ch.query({ query, query_params: params, format: "JSONEachRow" });
  return (await result.json<T>())[0];
}

export async function countOldRows(ch: Clickhouse, table: PlayerTable, scope: Scope): Promise<number> {
  if (scope.environmentIds.length === 0) return 0;
  return Number((await one<{ n: string }>(ch, `SELECT count() AS n FROM ${table} WHERE ${oldRows(table, scope)}`))?.n ?? 0);
}

/** This game's rewrites of the table that haven't finished. */
function unfinished(ch: Clickhouse, table: PlayerTable, scope: Scope) {
  return one<{ n: string; stuck: string }>(
    ch,
    `SELECT count() AS n, countIf(create_time < now() - INTERVAL ${STUCK_AFTER_HOURS} HOUR) AS stuck FROM system.mutations
     WHERE database = currentDatabase() AND table = {table:String} AND NOT is_done AND position(command, {owner:String}) > 0`,
    { table, owner: table === "ai_calls" ? scope.gameId : (scope.environmentIds[0] ?? "") },
  );
}

/**
 * Deletes with ALTER … DELETE, which rewrites the files without the old rows; the previous files leave
 * the disk about 8 minutes later. (ClickHouse's DELETE FROM only hides rows until some later merge,
 * which may never come.) The rewrite runs in the background, so this returns how many rows are on
 * their way out; the next run sees whether they went. Nothing old means no rewrite.
 */
export async function deleteOldRows(ch: Clickhouse, table: PlayerTable, scope: Scope): Promise<number> {
  const rows = await countOldRows(ch, table, scope);
  if (rows === 0) return 0;
  const running = await unfinished(ch, table, scope);
  if (Number(running?.stuck ?? 0) > 0) throw new StuckDeleteError(`ClickHouse hasn't finished an earlier delete from ${table}: see system.mutations`);
  // Another worker, or a slow rewrite: a second one would only redo the work.
  if (Number(running?.n ?? 0) > 0) return 0;
  await ch.command({ query: `ALTER TABLE ${table} DELETE WHERE ${oldRows(table, scope)}` });
  return rows;
}
