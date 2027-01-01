import type { Clickhouse } from "@roost/clickhouse";
import type { email, storage } from "@roost/core";
import type { Db } from "@roost/db";
import type { PgBoss } from "pg-boss";
import { registerAlerts } from "./alerts.ts";
import { registerHeartbeat } from "./heartbeat.ts";
import { registerPlayerDataCleanup, registerRateLimitPrune, registerSignupPrune } from "./cleanup.ts";

export type JobDeps = { db: Db; ch: Clickhouse; storage: storage.Storage; secret: string; mailer: email.Mailer | null; dashboardUrl: string | null };

export async function registerJobs(boss: PgBoss, deps: JobDeps): Promise<void> {
  await registerHeartbeat(boss);
  await registerAlerts(boss, deps);
  await registerRateLimitPrune(boss, deps.db);
  await registerSignupPrune(boss, deps.db);
  await registerPlayerDataCleanup(boss, deps);
}
