import { randomUUID } from "node:crypto";
import type { Clickhouse } from "@roost/clickhouse";
import { issues as issuesCore, playerData, storage as storageLib } from "@roost/core";
import { attachments, createDb, debugFiles, environments, games, gameSettings, issueActivity, issues, memberships, orgs, pendingCrashes, playerReports, signups, users } from "@roost/db";
import { eq, like } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { memoryMailer, signIn, testAuthDeps, testExtras } from "./helpers.ts";

// Everything here runs on Postgres alone; the ClickHouse half is in player-data-clickhouse.
try {
  process.loadEnvFile("../../.env");
} catch {
  // No .env: rely on the real environment.
}
const url = process.env.DATABASE_URL;
const DAY = 86_400_000;
const NOW = new Date();
/** With "90 days", data goes at 89: the day in hand is what keeps the promise. */
const CUTOFF = new Date(NOW.getTime() - 89 * DAY);
const OLD = new Date(CUTOFF.getTime() - 1);

type Crash = { issueId: string; type: string; message: string };

/** Answers the clean-up's ClickHouse queries from plain values, and notes the deletes it's sent. */
function fakeClickhouse() {
  const state = { old: 0, running: 0, stuck: 0, crashes: [] as Crash[], deletes: [] as string[], down: false };
  const ch = {
    async query({ query }: { query: string }) {
      if (state.down) throw new Error("connection refused");
      const json = async () => {
        if (query.includes("system.mutations")) return [{ n: String(state.running), stuck: String(state.stuck) }];
        if (query.includes("GROUP BY issue_id")) return state.crashes.map((c) => ({ issue_id: c.issueId, last_type: c.type, last_message: c.message }));
        return [{ n: String(state.old) }];
      };
      return { json };
    },
    async command({ query }: { query: string }) {
      state.deletes.push(query);
    },
    async insert() {},
  };
  // Only the methods these tests reach.
  return { state, ch: ch as unknown as Clickhouse };
}

describe.skipIf(!url)("old player data (integration)", () => {
  const { db, pool } = createDb(url ?? "postgres://unused");
  const run = randomUUID().slice(0, 8);
  let orgId = "";
  let gameId = "";
  let env = "";
  let otherGame = "";
  let otherEnv = "";
  let fileDate = OLD;
  let files = storageLib.memoryStorage(() => fileDate);
  let { state, ch } = fakeClickhouse();

  const addGame = async (name: string) => {
    const [game] = await db.insert(games).values({ orgId, name, slug: `${name}-${randomUUID()}` }).returning();
    const [e] = await db.insert(environments).values({ gameId: game?.id ?? "", name: "production" }).returning();
    return [game?.id ?? "", e?.id ?? ""] as const;
  };
  const userId = async () => (await db.insert(users).values({ email: `setter-${randomUUID()}-${run}@test.roost` }).returning())[0]?.id ?? "";
  const keep = async (days: number | null, game = gameId) => playerData.saveRetention(db, game, days, await userId());
  const clean = (game = gameId, storage: storageLib.Storage = files) => playerData.removeOldPlayerData({ db, ch, storage }, { now: NOW, onlyGameId: game });

  const addReport = async (receivedAt: Date, environmentId = env) => {
    const id = randomUUID();
    await db.insert(playerReports).values({ id, environmentId, playerId: "p1", category: "bug", message: "stuck", email: "p@players.test", build: "1", platform: "ios", tags: {}, contexts: {}, extra: {}, breadcrumbs: [], reportedAt: NOW, receivedAt });
    return id;
  };
  const addFile = async (ownerId: string, createdAt: Date, environmentId = env) => {
    const id = randomUUID();
    const storageKey = `env/${environmentId}/crash/${ownerId}/${id}`;
    fileDate = createdAt;
    await files.put(storageKey, new Uint8Array([1]), "image/png");
    await db.insert(attachments).values({ id, environmentId, crashId: ownerId, name: "save.json", contentType: "image/png", size: 1, storageKey, createdAt });
    return storageKey;
  };
  const addPending = async (createdAt: Date) => {
    const id = randomUUID();
    const dumpKey = `env/${env}/minidump/${id}.dmp`;
    fileDate = createdAt;
    await files.put(dumpKey, new Uint8Array([1]), "application/x-minidump");
    await db.insert(pendingCrashes).values({ id, environmentId: env, gameId, kind: "native", payload: {}, dumpKey, status: "failed", createdAt });
    return { id, dumpKey };
  };
  let number = 0;
  const addIssue = async (lastReceivedAt: Date | null, environmentId = env) => {
    const [row] = await db
      .insert(issues)
      .values({ environmentId, number: ++number, fingerprint: randomUUID(), kind: "error", type: "Error", message: "old words", firstSeenAt: NOW, lastSeenAt: NOW, lastReceivedAt, firstBuild: "1", lastBuild: "1" })
      .returning();
    return row?.id ?? "";
  };
  const reportIds = async (environmentId = env) => (await db.select({ id: playerReports.id }).from(playerReports).where(eq(playerReports.environmentId, environmentId))).map((r) => r.id);
  const fileRows = async (environmentId = env) => (await db.select({ key: attachments.storageKey }).from(attachments).where(eq(attachments.environmentId, environmentId))).map((r) => r.key);
  const issueRow = async (id: string) => (await db.select().from(issues).where(eq(issues.id, id)))[0];

  beforeEach(async () => {
    files = storageLib.memoryStorage(() => fileDate);
    ({ state, ch } = fakeClickhouse());
    orgId = (await db.insert(orgs).values({ name: `Keep ${run}` }).returning())[0]?.id ?? "";
    [gameId, env] = await addGame("mine");
    [otherGame, otherEnv] = await addGame("other");
  });
  afterEach(async () => {
    await db.delete(orgs).where(eq(orgs.id, orgId));
  });
  afterAll(async () => {
    await db.delete(users).where(like(users.email, `%-${run}@test.roost`));
    await pool.end();
  });

  it("does nothing while the setting is off, or off again", async () => {
    state.old = 5;
    const id = await addReport(new Date(0));
    const key = await addFile(id, new Date(0));
    expect(await clean()).toEqual([]);
    await keep(90);
    await keep(null);
    expect(await clean()).toEqual([]);
    expect(await reportIds()).toEqual([id]);
    expect(await files.get(key)).not.toBeNull();
    expect(state.deletes).toEqual([]);
  });

  it("deletes reports, files and queued crashes received before the cutoff, and keeps the rest", async () => {
    await keep(90);
    const old = await addReport(OLD);
    const edge = await addReport(CUTOFF);
    const oldFile = await addFile(old, OLD);
    const edgeFile = await addFile(edge, CUTOFF);
    const crashFile = await addFile(randomUUID(), OLD);
    const oldPending = await addPending(OLD);
    const newPending = await addPending(CUTOFF);
    const [result] = await clean();
    expect(result).toEqual({ gameId, removed: { pendingCrashes: 1, reports: 1, attachments: 1 }, failed: [] });
    expect(await reportIds()).toEqual([edge]);
    expect(await fileRows()).toEqual([edgeFile]);
    for (const key of [oldFile, crashFile, oldPending.dumpKey]) expect(await files.get(key)).toBeNull();
    for (const key of [edgeFile, newPending.dumpKey]) expect(await files.get(key)).not.toBeNull();
    expect((await db.select().from(pendingCrashes).where(eq(pendingCrashes.environmentId, env))).map((p) => p.id)).toEqual([newPending.id]);
  });

  it("takes a report's late files with it", async () => {
    await keep(90);
    const key = await addFile(await addReport(OLD), NOW);
    await clean();
    expect(await fileRows()).toEqual([]);
    expect(await files.get(key)).toBeNull();
  });

  it("never touches another game, symbols, backups, settings or sign-ups", async () => {
    await keep(90);
    const theirs = await addReport(new Date(0), otherEnv);
    const theirFile = await addFile(theirs, new Date(0), otherEnv);
    const theirIssue = await addIssue(new Date(0), otherEnv);
    fileDate = new Date(0);
    const elsewhere = [`debug/${gameId}/breakpad/x`, "backups/postgres/roost-20200101T000000Z.sql.gz", `env/${env}-2/crash/x`];
    for (const key of elsewhere) await files.put(key, new Uint8Array([1]), "x");
    await db.insert(debugFiles).values({ gameId, kind: "breakpad", name: "x", storageKey: `debug/${gameId}/breakpad/x`, size: 1, uploadedAt: new Date(0) });
    await db.insert(signups).values({ environmentId: env, email: `s-${run}@players.test`, createdAt: new Date(0), confirmedAt: new Date(0) });
    await db.insert(gameSettings).values({ gameId, settings: {} });
    state.old = 3;
    await clean();
    expect(await reportIds(otherEnv)).toEqual([theirs]);
    expect(await fileRows(otherEnv)).toEqual([theirFile]);
    expect(await issueRow(theirIssue)).toBeDefined();
    for (const key of [theirFile, ...elsewhere]) expect(await files.get(key)).not.toBeNull();
    expect(await db.select().from(debugFiles).where(eq(debugFiles.gameId, gameId))).toHaveLength(1);
    expect(await db.select().from(signups).where(eq(signups.environmentId, env))).toHaveLength(1);
    expect(state.deletes).toHaveLength(3);
    for (const sql of state.deletes) {
      expect(sql).toMatch(new RegExp(`${env}|${gameId}`));
      expect(sql).not.toMatch(new RegExp(`${otherEnv}|${otherGame}`));
    }
  });

  it("keeps a row whose file won't go, carries on, and finishes next time", async () => {
    await keep(90);
    const stuckReport = await addReport(OLD);
    const stuckFile = await addFile(stuckReport, OLD);
    const stuckDump = await addPending(OLD);
    const fine = await addReport(OLD);
    const fineFile = await addFile(fine, OLD);
    const refuse = new Set([stuckFile, stuckDump.dumpKey]);
    const flaky: storageLib.Storage = { ...files, delete: async (key) => (refuse.has(key) ? Promise.reject(new Error("no")) : files.delete(key)) };
    const [first] = await clean(gameId, flaky);
    expect(first?.removed.reports).toBe(1);
    expect(first?.failed.length).toBeGreaterThan(0);
    expect(JSON.stringify(first)).not.toContain(stuckReport);
    expect(await reportIds()).toEqual([stuckReport]);
    expect(await fileRows()).toEqual([stuckFile]);
    expect(await files.get(fineFile)).toBeNull();
    const [second] = await clean();
    expect(second).toEqual({ gameId, removed: { pendingCrashes: 1, reports: 1 }, failed: [] });
    expect(await files.get(stuckFile)).toBeNull();
    expect(await clean()).toEqual([{ gameId, removed: {}, failed: [] }]);
  });

  it("carries on with the other steps when storage or ClickHouse is down", async () => {
    await keep(90);
    await addReport(OLD);
    const issue = await addIssue(OLD);
    state.down = true;
    const [noClickhouse] = await clean();
    expect(noClickhouse?.removed).toEqual({ reports: 1 });
    expect(noClickhouse?.failed).toEqual(["events: Error", "crashes: Error", "aiCalls: Error", "issues: Error"]);
    // Without ClickHouse's word that no crash is left, an issue stays.
    expect(await issueRow(issue)).toBeDefined();
    state.down = false;
    state.old = 4;
    // eslint-disable-next-line require-yield
    const noList: storageLib.Storage = { ...files, list: async function* () { throw new Error("no"); } };
    const [noStorage] = await clean(gameId, noList);
    expect(noStorage?.removed).toEqual({ events: 4, crashes: 4, aiCalls: 4, issues: 1 });
    expect(noStorage?.failed).toEqual(["strayFiles: Error"]);
  });

  it("removes old files no row points at", async () => {
    await keep(90);
    fileDate = OLD;
    await files.put(`env/${env}/minidump/left-behind.dmp`, new Uint8Array([1]), "x");
    fileDate = CUTOFF;
    await files.put(`env/${env}/minidump/new.dmp`, new Uint8Array([1]), "x");
    expect((await clean())[0]?.removed).toEqual({ strayFiles: 1 });
    expect(await files.get(`env/${env}/minidump/left-behind.dmp`)).toBeNull();
    expect(await files.get(`env/${env}/minidump/new.dmp`)).not.toBeNull();
  });

  it("works through more than one batch, and two workers at once do no harm", async () => {
    await keep(90);
    for (let i = 0; i < 230; i++) await addFile(await addReport(OLD), OLD);
    const kept = await addReport(NOW);
    const results = await Promise.all([clean(), clean()]);
    expect(results.flat().flatMap((r) => r.failed)).toEqual([]);
    expect(await reportIds()).toEqual([kept]);
    expect(await fileRows()).toEqual([]);
  });

  it("doesn't start a second ClickHouse delete while one runs, and reports a stuck one", async () => {
    await keep(90);
    state.old = 7;
    state.running = 1;
    expect(await clean()).toEqual([{ gameId, removed: {}, failed: [] }]);
    expect(state.deletes).toEqual([]);
    state.stuck = 1;
    expect((await clean())[0]?.failed[0]).toContain("ClickHouse hasn't finished an earlier delete from events");
  });

  describe("issues", () => {
    it("deletes ones with no crash left, comments included, but not one a crash just joined", async () => {
      await keep(90);
      const [dead, beforeThisRelease, joining] = [await addIssue(OLD), await addIssue(null), await addIssue(NOW)];
      await db.insert(issueActivity).values({ issueId: dead, kind: "comment", body: "player p1 hit this" });
      expect((await clean())[0]?.removed).toEqual({ issues: 2 });
      expect(await issueRow(dead)).toBeUndefined();
      expect(await issueRow(beforeThisRelease)).toBeUndefined();
      expect(await issueRow(joining)).toBeDefined();
      expect(await db.select().from(issueActivity).where(eq(issueActivity.issueId, dead))).toEqual([]);
    });

    it("dates issues by when the server got the crash, not the player's clock", async () => {
      const crash = { id: randomUUID(), kind: "error" as const, type: "E", message: "m", stack: "", ts: new Date(0).toISOString(), sessionId: "s", playerId: "p", breadcrumbs: [], tags: {}, contexts: {}, extra: {}, attachments: [] };
      for (const at of ["created", "seen again"]) {
        const before = new Date();
        await issuesCore.recordCrashes(db, ch, env, { context: { build: "1", platform: "ios", sdk: "test" }, crashes: [crash] });
        const [row] = await db.select().from(issues).where(eq(issues.environmentId, env));
        expect(row?.lastReceivedAt?.getTime(), at).toBeGreaterThanOrEqual(before.getTime());
      }
    });

    it("swaps an old message for the newest crash's", async () => {
      await keep(90);
      const live = await addIssue(OLD);
      state.crashes = [{ issueId: live, type: "TypeError", message: `new\0 ${"x".repeat(600)}` }];
      expect((await clean())[0]?.removed).toEqual({});
      const row = await issueRow(live);
      expect(row?.type).toBe("TypeError");
      expect(row?.message).toBe(`new ${"x".repeat(496)}`);
    });
  });

  it("previews the same things without deleting them", async () => {
    await addFile(await addReport(OLD), OLD);
    await addReport(CUTOFF);
    await addPending(OLD);
    await addIssue(OLD);
    state.old = 2;
    expect(await playerData.previewRemoval({ db, ch }, gameId, 90, NOW)).toEqual({ events: 2, crashes: 3, issues: 1, reports: 1, files: 1, aiCalls: 2 });
    expect(await reportIds()).toHaveLength(2);
    expect(state.deletes).toEqual([]);
  });

  describe("the setting", () => {
    const mailer = memoryMailer();
    const app = createApp({ db, ch: fakeClickhouse().ch, auth: testAuthDeps(mailer), ai: { apiKey: undefined }, ...testExtras() });
    const as = async (role: "owner" | "dev" | "viewer" | null) => {
      const email = `${role ?? "stranger"}-${randomUUID().slice(0, 8)}-${run}@test.roost`;
      const cookie = await signIn(app, mailer, email);
      const [user] = await db.select().from(users).where(eq(users.email, email));
      if (role && user) await db.insert(memberships).values({ orgId, userId: user.id, role });
      return (method: string, path = "", body?: unknown) =>
        app.request(`/admin/games/${gameId}/player-data${path}`, { method, headers: { cookie, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    };

    it("is off for a new game, and only owners change or preview it", async () => {
      const [owner, dev, viewer, stranger] = [await as("owner"), await as("dev"), await as("viewer"), await as(null)];
      expect(await (await viewer("GET")).json()).toEqual({ days: null, minDays: 32, canEdit: false });
      for (const call of [dev, viewer]) {
        expect((await call("PUT", "", { days: 90 })).status).toBe(403);
        expect((await call("GET", "/preview?days=90")).status).toBe(403);
      }
      expect((await stranger("GET")).status).toBe(404);
      expect((await stranger("PUT", "", { days: 90 })).status).toBe(404);
      expect(await (await owner("PUT", "", { days: 90 })).json()).toEqual({ days: 90 });
      expect(await (await owner("GET")).json()).toEqual({ days: 90, minDays: 32, canEdit: true });
      expect((await owner("GET", "/preview?days=90")).status).toBe(200);
      await owner("PUT", "", { days: null });
      expect(await playerData.getRetention(db, gameId)).toBeNull();
    });

    it("refuses lengths that are too short, too long or not whole", async () => {
      const owner = await as("owner");
      for (const days of [0, -1, 31, 32.5, 3651, "90"]) expect((await owner("PUT", "", { days })).status).toBe(400);
      expect((await owner("PUT", "", {})).status).toBe(400);
      expect((await owner("GET", "/preview?days=5")).status).toBe(400);
      expect(await playerData.getRetention(db, gameId)).toBeNull();
    });
  });
});
