import { rateLimits, signups } from "@roost/core";
import type { Db } from "@roost/db";
import type { PgBoss } from "pg-boss";

export const RATE_LIMIT_PRUNE_QUEUE = "rate-limit-prune";
export const SIGNUP_PRUNE_QUEUE = "signup-prune";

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
