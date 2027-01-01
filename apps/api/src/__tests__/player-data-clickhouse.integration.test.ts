import { randomUUID } from "node:crypto";
import { createClickhouse, type Clickhouse } from "@roost/clickhouse";
import { playerData, storage } from "@roost/core";
import { createDb, environments, games, issues, orgs, users } from "@roost/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadEnv } from "../env.ts";

try {
  process.loadEnvFile("../../.env");
} catch {
  // No .env: rely on the real environment.
}
const ready = Boolean(process.env.DATABASE_URL && process.env.CLICKHOUSE_URL);
const DAY = 86_400_000;
const NOW = new Date();
const CUTOFF = new Date(NOW.getTime() - 89 * DAY);
const OLD = new Date(CUTOFF.getTime() - 1);
const chTime = (d: Date) => d.toISOString().replace("T", " ").replace("Z", "");

describe.skipIf(!ready)("old player data in ClickHouse (integration)", () => {
  const env = ready ? loadEnv() : undefined;
  const { db, pool } = createDb(env?.DATABASE_URL ?? "postgres://unused");
  let ch: Clickhouse;
  let orgId = "";
  let userId = "";
  const mine = { gameId: "", envs: [] as string[] };
  const other = { gameId: "", envs: [] as string[] };

  const insert = (table: string, values: Record<string, unknown>[]) => ch.insert({ table, values, format: "JSONEachRow" });
  const event = (environment_id: string, received: Date, occurred = received) => ({ id: randomUUID(), environment_id, name: "open", player_id: "p", session_id: "s", build: "1", platform: "ios", props: {}, occurred_at: chTime(occurred), received_at: chTime(received) });
  const crash = (environment_id: string, issue_id: string, received: Date, message: string) => ({ ...event(environment_id, received), name: undefined, props: undefined, issue_id, os_version: "", device_model: "", kind: "error", type: "Error", message, stack: "", breadcrumbs: "[]" });
  const call = (game: typeof mine, created: Date) => ({ id: randomUUID(), game_id: game.gameId, environment_id: game.envs[0], template: "t", template_version: 1, model: "m", player_id: "p", status: "ok", tokens_in: 1, tokens_out: 1, cost_usd: 0, latency_ms: 1, created_at: chTime(created) });
  const ids = async (table: string, environmentIds: string[]) => {
    const r = await ch.query({ query: `SELECT toString(id) AS id FROM ${table} WHERE environment_id IN {envs:Array(UUID)} ORDER BY id`, query_params: { envs: environmentIds }, format: "JSONEachRow" });
    return (await r.json<{ id: string }>()).map((x) => x.id);
  };
  const clean = () => playerData.removeOldPlayerData({ db, ch, storage: storage.memoryStorage() }, { now: NOW, onlyGameId: mine.gameId });
  /** Deletes run in the background: waits until ClickHouse has rewritten its files. */
  const settled = async () => {
    for (let i = 0; i < 100; i++) {
      const r = await ch.query({ query: "SELECT count() AS n FROM system.mutations WHERE database = currentDatabase() AND NOT is_done AND (position(command, {env:String}) > 0 OR position(command, {game:String}) > 0)", query_params: { env: mine.envs[0] ?? "", game: mine.gameId }, format: "JSONEachRow" });
      if (Number((await r.json<{ n: string }>())[0]?.n) === 0) return;
      await new Promise((done) => setTimeout(done, 100));
    }
    throw new Error("ClickHouse didn't finish");
  };

  beforeAll(async () => {
    if (!env) return;
    ch = createClickhouse(env);
    orgId = (await db.insert(orgs).values({ name: "Keep" }).returning())[0]?.id ?? "";
    userId = (await db.insert(users).values({ email: `keep-${randomUUID()}@test.roost` }).returning())[0]?.id ?? "";
    for (const game of [mine, other]) {
      game.gameId = (await db.insert(games).values({ orgId, name: "g", slug: randomUUID() }).returning())[0]?.id ?? "";
      const made = await db.insert(environments).values([{ gameId: game.gameId, name: "production" }, { gameId: game.gameId, name: "development" }]).returning();
      game.envs = made.map((e) => e.id);
    }
  });
  afterAll(async () => {
    if (orgId) await db.delete(orgs).where(eq(orgs.id, orgId));
    if (userId) await db.delete(users).where(eq(users.id, userId));
    await pool.end();
    await ch?.close();
  });

  it("deletes by the server's time, in every environment of this game only, and is safe to rerun", async () => {
    const [prod = "", dev = ""] = mine.envs;
    const [theirs = ""] = other.envs;
    const dead = { id: randomUUID(), number: 1 };
    const live = { id: randomUUID(), number: 2 };
    const base = { environmentId: prod, kind: "error" as const, type: "Error", message: "old words", firstSeenAt: OLD, lastSeenAt: OLD, lastReceivedAt: OLD, firstBuild: "1", lastBuild: "1" };
    await db.insert(issues).values([dead, live].map((i) => ({ ...base, ...i, fingerprint: i.id })));

    // The player's clock is far off in both directions; only the server's counts.
    const keepEvents = [event(prod, CUTOFF, new Date(0)), event(dev, NOW)];
    const keepCrash = crash(prod, live.id, CUTOFF, "new words");
    const keepCall = call(mine, CUTOFF);
    const theirEvent = event(theirs, OLD);
    const theirCrash = crash(theirs, randomUUID(), OLD, "x");
    const theirCall = call(other, OLD);
    await insert("events", [...keepEvents, event(prod, OLD, NOW), event(dev, OLD), theirEvent]);
    await insert("crash_events", [keepCrash, crash(prod, live.id, OLD, "old words"), crash(prod, dead.id, OLD, "old words"), theirCrash]);
    await insert("ai_calls", [keepCall, call(mine, OLD), theirCall]);

    expect(await clean()).toEqual([]);
    expect(await ids("events", mine.envs)).toHaveLength(4);

    await playerData.saveRetention(db, mine.gameId, 90, userId);
    const expected = { events: 2, crashes: 2, aiCalls: 1, issues: 1 };
    expect(await playerData.previewRemoval({ db, ch }, mine.gameId, 90, NOW)).toEqual({ ...expected, reports: 0, files: 0 });
    expect(await clean()).toEqual([{ gameId: mine.gameId, removed: expected, failed: [] }]);
    await settled();

    expect(await ids("events", mine.envs)).toEqual(keepEvents.map((e) => e.id).sort());
    expect(await ids("crash_events", mine.envs)).toEqual([keepCrash.id]);
    expect(await ids("ai_calls", mine.envs)).toEqual([keepCall.id]);
    expect(await ids("events", other.envs)).toEqual([theirEvent.id]);
    expect(await ids("crash_events", other.envs)).toEqual([theirCrash.id]);
    expect(await ids("ai_calls", other.envs)).toEqual([theirCall.id]);
    const left = await db.select({ id: issues.id, message: issues.message }).from(issues).where(eq(issues.environmentId, prod));
    expect(left).toEqual([{ id: live.id, message: "new words" }]);

    expect(await clean()).toEqual([{ gameId: mine.gameId, removed: {}, failed: [] }]);
  });

  it("leaves no player id in ClickHouse's own query log", async () => {
    const playerId = `player-${randomUUID()}`;
    await ch.query({ query: "SELECT count() FROM events WHERE player_id = {player:String}", query_params: { player: playerId }, format: "JSONEachRow" }).then((r) => r.json());
    await ch.command({ query: "SYSTEM FLUSH LOGS" });
    const r = await ch.query({ query: "SELECT count() AS n FROM system.tables WHERE database = 'system' AND name = 'query_log'", format: "JSONEachRow" });
    // The table only exists once something was logged.
    if (Number((await r.json<{ n: string }>())[0]?.n) === 0) return;
    const found = await ch.query({ query: "SELECT count() AS n FROM system.query_log WHERE position(query, {player:String}) > 0", query_params: { player: playerId }, format: "JSONEachRow" });
    expect(Number((await found.json<{ n: string }>())[0]?.n)).toBe(0);
  });
});
