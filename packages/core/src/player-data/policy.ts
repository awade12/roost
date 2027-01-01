import { environments, playerDataRetention, type Db } from "@roost/db";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

const DAY_MS = 86_400_000;

/**
 * AI calls back the monthly spending cap, so a whole 31-day month must still be there on its last
 * day: anything shorter would quietly raise the cap. 32 because data goes a day early (see LEAD_MS).
 */
export const MIN_DAYS = 32;
export const MAX_DAYS = 3650;
export const RetentionDaysSchema = z.number().int().min(MIN_DAYS).max(MAX_DAYS).nullable();

/**
 * Data goes up to this long before its last day. "90 days" is a promise that it's gone by then, and
 * the clean-up runs every 6 hours, ClickHouse rewrites its files afterwards, and a run can fail.
 */
const LEAD_MS = DAY_MS;

/** Everything the server received before this must go. */
export const cutoffFor = (days: number, now = new Date()) => new Date(now.getTime() - days * DAY_MS + LEAD_MS);

/** One game's old data: every query of the clean-up is built from this, so none can reach another game. */
export type Scope = { gameId: string; environmentIds: string[]; cutoff: Date };

/** Days a game keeps player data, or null for forever. */
export async function getRetention(db: Db, gameId: string): Promise<number | null> {
  const [row] = await db.select({ days: playerDataRetention.days }).from(playerDataRetention).where(eq(playerDataRetention.gameId, gameId)).limit(1);
  return row?.days ?? null;
}

export async function saveRetention(db: Db, gameId: string, days: number | null, userId: string): Promise<void> {
  if (days === null) {
    await db.delete(playerDataRetention).where(eq(playerDataRetention.gameId, gameId));
    return;
  }
  const values = { days, updatedBy: userId, updatedAt: new Date() };
  await db.insert(playerDataRetention).values({ gameId, ...values }).onConflictDoUpdate({ target: playerDataRetention.gameId, set: values });
}

export async function scopeFor(db: Db, gameId: string, days: number, now?: Date): Promise<Scope> {
  const envs = await db.select({ id: environments.id }).from(environments).where(eq(environments.gameId, gameId));
  return { gameId, environmentIds: envs.map((e) => e.id), cutoff: cutoffFor(days, now) };
}

/** Games with the setting on. `onlyGameId` keeps tests off other data in a shared database. */
export async function gamesToClean(db: Db, onlyGameId?: string): Promise<string[]> {
  const rows = await db
    .select({ gameId: playerDataRetention.gameId })
    .from(playerDataRetention)
    .where(and(onlyGameId ? eq(playerDataRetention.gameId, onlyGameId) : undefined));
  return rows.map((r) => r.gameId);
}
