import { playerData, rateLimits, signups } from "@roost/core";
import type { Db } from "@roost/db";
import type { PgBoss } from "pg-boss";
import type { JobDeps } from "./index.ts";

export const RATE_LIMIT_PRUNE_QUEUE = "rate-limit-prune";
export const SIGNUP_PRUNE_QUEUE = "signup-prune";
export const PLAYER_DATA_QUEUE = "player-data-cleanup";

/** The API's shared rate-limit counters only matter for their window; drop finished ones hourly. */
export async function registerRateLimitPrune(boss: PgBoss, db: Db): Promise<void> {
  await boss.createQueue(RATE_LIMIT_PRUNE_QUEUE);
  await boss.schedule(RATE_LIMIT_PRUNE_QUEUE, "7 * * * *");
  await boss.work(RATE_LIMIT_PRUNE_QUEUE, async () => {
    await rateLimits.pruneExpired(db);
  });
}

/** Test sign-ups whose email was never confirmed go after a week: nobody agreed to us keeping them. */
export async function registerSignupPrune(boss: PgBoss, db: Db): Promise<void> {
  await boss.createQueue(SIGNUP_PRUNE_QUEUE);
  await boss.schedule(SIGNUP_PRUNE_QUEUE, "27 * * * *");
  await boss.work(SIGNUP_PRUNE_QUEUE, async () => {
    const removed = await signups.pruneUnconfirmed(db);
    if (removed) console.log(JSON.stringify({ msg: "unconfirmed sign-ups removed", removed }));
  });
}

/**
 * Old player data, for games that set how long they keep it. Every 6 hours, so several tries fit in the
 * day core leaves before a promise is broken; 01:41 is before the nightly backup, so it copies less.
 */
export async function registerPlayerDataCleanup(boss: PgBoss, deps: Pick<JobDeps, "db" | "ch" | "storage">): Promise<void> {
  // The first run on a big game can delete for hours: pg-boss's usual 15 minutes would start a second one.
  await boss.createQueue(PLAYER_DATA_QUEUE, { policy: "singleton", expireInSeconds: 4 * 3600, retryLimit: 2, retryDelay: 600 });
  await boss.schedule(PLAYER_DATA_QUEUE, "41 1,7,13,19 * * *");
  await boss.work(PLAYER_DATA_QUEUE, async () => {
    const results = await playerData.removeOldPlayerData(deps);
    for (const { gameId, removed, failed } of results) {
      if (Object.keys(removed).length) console.log(JSON.stringify({ msg: "old player data removed", gameId, removed }));
      if (failed.length) console.error(JSON.stringify({ msg: "old player data not all removed", gameId, failed }));
    }
    // Failing the job makes pg-boss try again in 10 minutes instead of 6 hours.
    if (results.some((r) => r.failed.length)) throw new Error("some old player data could not be removed");
  });
}
