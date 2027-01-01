import { randomUUID } from "node:crypto";
import { createClickhouse, type Clickhouse } from "@roost/clickhouse";
import { signups as core } from "@roost/core";
import { createDb, orgs, signups, users } from "@roost/db";
import { and, eq, like } from "drizzle-orm";
import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.ts";
import { loadEnv } from "../env.ts";
import { onPrivateError } from "../http/errors.ts";
import { logger } from "../http/logger.ts";
import { memoryMailer, setupStudio, signIn, testAuthDeps, testExtras } from "./helpers.ts";

try {
  process.loadEnvFile("../../.env");
} catch {
  // No .env: rely on the real environment.
}
const ready = Boolean(process.env.DATABASE_URL && process.env.CLICKHOUSE_URL);

describe.skipIf(!ready)("test sign-ups (integration)", () => {
  const env = ready ? loadEnv() : undefined;
  const { db, pool } = createDb(env?.DATABASE_URL ?? "postgres://unused");
  const run = randomUUID().slice(0, 8);
  const mailer = memoryMailer();
  const pending: Promise<void>[] = [];
  let ch: Clickhouse;
  let app: ReturnType<typeof createApp>;
  let cookie = "";
  let studio = { orgId: "", gameId: "", envId: "", key: "" };
  let other = { orgId: "", gameId: "", envId: "", key: "" };
  let ip = 0;

  const address = (name: string) => `${name}-${run}@players.test`;
  /** Each call comes from its own IP unless it names one, so only the limit under test applies. */
  const join = async (body: unknown, { key = studio.key, from = `10.0.${Math.floor(ip / 250)}.${ip++ % 250}` }: { key?: string; from?: string } = {}) => {
    const res = await app.request("/v1/signups", { method: "POST", headers: { "x-roost-key": key, "content-type": "application/json", "x-forwarded-for": from }, body: JSON.stringify(body) });
    await Promise.all(pending.splice(0));
    return res;
  };
  const row = async (email: string, envId = studio.envId) => (await db.select().from(signups).where(and(eq(signups.environmentId, envId), eq(signups.email, email))))[0];
  const mailTo = (email: string) => mailer.sent.filter((m) => m.to === email);
  /** The path of a link in the newest email to this address. */
  const link = (email: string, kind: "confirm" | "leave") => new RegExp(`https://roost\\.test(/v1/signups/${kind}/\\S+)`).exec(mailTo(email).at(-1)?.text ?? "")?.[1] ?? `/no-${kind}-link`;
  const press = (path: string) => app.request(path, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" } });
  /** As if the last email went out long enough ago to send another. */
  const waitAMinute = (email: string) => db.update(signups).set({ emailedAt: new Date(Date.now() - 2 * 60_000) }).where(eq(signups.email, email));
  const admin = (method: string, path: string, body?: unknown, who = cookie) =>
    app.request(`/admin/environments/${path}`, { method, headers: { cookie: who, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  type List = { signups: { id: string; email: string; phone: string | null; confirmedAt: string | null; invitedAt: string | null }[]; total: number; next: { at: string; id: string } | null };
  const list = async (query = "", envId = studio.envId) => (await (await admin("GET", `${envId}/signups${query}`)).json()) as List;

  beforeAll(async () => {
    if (!env) return;
    ch = createClickhouse(env);
    app = createApp({
      db,
      ch,
      auth: testAuthDeps(mailer),
      ai: { apiKey: undefined },
      ...testExtras(),
      signups: { publicUrl: "https://roost.test/", later: (work) => void pending.push(work) },
    });
    cookie = await signIn(app, mailer, `signups-${run}@test.roost`);
    studio = await setupStudio(app, cookie, `Life <b>& Co</b> ${run}`);
    other = await setupStudio(app, cookie, `Other ${run}`);
  });

  afterAll(async () => {
    for (const id of [studio.orgId, other.orgId]) if (id) await db.delete(orgs).where(eq(orgs.id, id));
    await db.delete(users).where(like(users.email, `%-${run}@test.roost`));
    await pool.end();
    await ch?.close();
  });

  describe("signing up", () => {
    it("stores a tidy email and the answers, and emails a confirm link", async () => {
      const email = address("ann");
      const res = await join({ email: `  ${email.toUpperCase()} `, phone: "iphone" });
      expect(res.status).toBe(202);
      expect(await res.json()).toEqual({ received: 1 });
      expect(await row(email)).toMatchObject({ phone: "iphone", otherGames: false, confirmedAt: null, invitedAt: null });
      expect(mailTo(email)).toHaveLength(1);
      expect(mailTo(email)[0]?.html).toContain("Life &lt;b&gt;&amp; Co&lt;/b&gt;");
    });

    it("needs no phone, and keeps the other-games choice", async () => {
      await join({ email: address("pc"), otherGames: true });
      expect(await row(address("pc"))).toMatchObject({ phone: null, otherGames: true });
    });

    it("stores only a hash of the token", async () => {
      const token = link(address("ann"), "confirm").split("/").at(-1) ?? "";
      expect(token).toHaveLength(43);
      const stored = JSON.stringify(await row(address("ann")));
      expect(stored).not.toContain(token);
    });

    it("refuses bad input and bad keys", async () => {
      expect((await join({ email: "nope" })).status).toBe(400);
      expect((await join({ phone: "iphone" })).status).toBe(400);
      expect((await join({ email: address("bad"), phone: "nokia" })).status).toBe(400);
      expect((await join({ email: address("bad"), otherGames: "yes" })).status).toBe(400);
      expect((await join({ email: address("bad"), padding: "x".repeat(9000) })).status).toBe(413);
      expect((await join({ email: address("bad") }, { key: "rk_client_wrong" })).status).toBe(401);
      expect((await app.request("/v1/signups", { method: "POST", body: "{}" })).status).toBe(401);
      expect(await row(address("bad"))).toBeUndefined();
    });

    it("lets any website call it", async () => {
      const res = await app.request("/v1/signups", { method: "OPTIONS", headers: { origin: "https://game.example", "access-control-request-method": "POST", "access-control-request-headers": "content-type,x-roost-key" } });
      expect(res.headers.get("access-control-allow-origin")).toBe("*");
      expect(res.headers.get("access-control-allow-headers")).toContain("x-roost-key");
    });

    it("drops bots that fill in the hidden field, with the usual answer", async () => {
      const res = await join({ email: address("bot"), website: "https://spam.example" });
      expect([res.status, await res.json()]).toEqual([202, { received: 1 }]);
      expect(await row(address("bot"))).toBeUndefined();
      expect(mailTo(address("bot"))).toHaveLength(0);
    });

    it("ignores a game or environment in the body: the key decides", async () => {
      await join({ email: address("sneaky"), gameId: other.gameId, environmentId: other.envId });
      expect(await row(address("sneaky"))).toBeDefined();
      expect(await row(address("sneaky"), other.envId)).toBeUndefined();
    });

    it("keeps one row per email, and one email per minute", async () => {
      const email = address("twice");
      await Promise.all([join({ email, phone: "iphone" }), join({ email, phone: "iphone" })]);
      await join({ email, phone: "android" });
      expect(await db.select().from(signups).where(eq(signups.email, email))).toHaveLength(1);
      expect((await row(email))?.phone).toBe("android");
      expect(mailTo(email)).toHaveLength(1);
    });
  });

  describe("limits", () => {
    it("stops one IP after 10 tries, and one IPv6 network however many addresses it uses", async () => {
      for (const from of [() => "203.0.113.9", (i: number) => `2001:db8:1:2::${i + 1}`]) {
        const codes: number[] = [];
        for (let i = 0; i < 11; i++) codes.push((await join({ email: address(`ip${i}`), website: "x" }, { from: from(i) })).status);
        expect(codes).toEqual([...Array<number>(10).fill(202), 429]);
      }
      expect((await join({ email: address("neighbour"), website: "x" }, { from: "2001:db8:1:3::1" })).status).toBe(202);
    });

    it("sends at most 3 emails a day to one address, without saying so", async () => {
      const email = address("resend");
      for (let i = 0; i < 4; i++) {
        const res = await join({ email });
        expect([res.status, await res.json()]).toEqual([202, { received: 1 }]);
        await waitAMinute(email);
      }
      expect(mailTo(email)).toHaveLength(3);
      // The refused resend left the last link that was sent working.
      expect((await press(link(email, "confirm"))).status).toBe(200);
    });

    it("quietly ignores an email after 5 tries in an hour", async () => {
      const email = address("hammer");
      for (let i = 0; i < 5; i++) await join({ email, phone: "iphone" });
      const res = await join({ email, phone: "android" });
      expect([res.status, await res.json()]).toEqual([202, { received: 1 }]);
      expect((await row(email))?.phone).toBe("iphone");
    });

    it("limits opening links too", async () => {
      const open = () => app.request(`/v1/signups/confirm/${"a".repeat(43)}`, { headers: { "x-forwarded-for": "198.51.100.7" } });
      for (let i = 0; i < 60; i++) expect((await open()).status).toBe(404);
      const res = await open();
      expect(res.status).toBe(429);
      expect(res.headers.get("content-type")).toContain("text/html");
    });
  });

  describe("confirming", () => {
    it("only confirms when the button is pressed", async () => {
      const email = address("ann");
      const page = await app.request(link(email, "confirm"));
      const text = await page.text();
      expect(page.status).toBe(200);
      expect(text).toContain('<form method="post">');
      expect(text).toContain("Life &lt;b&gt;&amp; Co&lt;/b&gt;");
      expect(text).not.toContain("<b>");
      expect(text).toContain("Your phone: iPhone.");
      expect(page.headers.get("content-security-policy")).toContain("default-src 'none'");
      expect(page.headers.get("referrer-policy")).toBe("no-referrer");
      expect(page.headers.get("cache-control")).toBe("no-store");
      expect((await row(email))?.confirmedAt).toBeNull();
      expect((await press(link(email, "confirm"))).status).toBe(200);
      expect((await row(email))?.confirmedAt).toBeInstanceOf(Date);
    });

    it("says so when they also agreed to other games", async () => {
      expect(await (await app.request(link(address("pc"), "confirm"))).text()).toContain("and our other games");
      expect(await (await app.request(link(address("twice"), "confirm"))).text()).not.toContain("other games");
    });

    it("changes nothing when the link is used again", async () => {
      const email = address("ann");
      const before = (await row(email))?.confirmedAt;
      const again = await press(link(email, "confirm"));
      expect(again.status).toBe(200);
      expect(await again.text()).toContain("You&#39;re on the list");
      expect(await (await app.request(link(email, "confirm"))).text()).not.toContain("<form");
      expect((await row(email))?.confirmedAt).toEqual(before);
    });

    it("refuses expired, replaced and made-up links", async () => {
      const email = address("late");
      await join({ email });
      const first = link(email, "confirm");
      await waitAMinute(email);
      await join({ email });
      const second = link(email, "confirm");
      expect(second).not.toBe(first);
      expect((await press(first)).status).toBe(404);
      await db.update(signups).set({ confirmExpiresAt: new Date(Date.now() - 1000) }).where(eq(signups.email, email));
      expect((await app.request(second)).status).toBe(404);
      expect((await press(second)).status).toBe(404);
      expect((await press(`/v1/signups/confirm/${"x".repeat(43)}`)).status).toBe(404);
      expect((await press("/v1/signups/confirm/short")).status).toBe(404);
      expect((await row(email))?.confirmedAt).toBeNull();
    });

    it("doesn't let a stranger change a confirmed person's answers, or learn they're on the list", async () => {
      const email = address("ann");
      await waitAMinute(email);
      const res = await join({ email, phone: "android", otherGames: true });
      expect([res.status, await res.json()]).toEqual([202, { received: 1 }]);
      expect(await row(email)).toMatchObject({ phone: "iphone", otherGames: false });
      expect(mailTo(email).at(-1)?.subject).toContain("already on");
      expect(mailTo(email).at(-1)?.text).not.toContain("/confirm/");
    });
  });

  describe("leaving", () => {
    it("deletes the person when they press the button, not when the link is opened", async () => {
      const email = address("leaver");
      await join({ email });
      const [confirm, leave] = [link(email, "confirm"), link(email, "leave")];
      await press(confirm);
      const page = await app.request(leave);
      expect(await page.text()).toContain("Leave the list");
      expect(await row(email)).toBeDefined();
      expect((await press(leave)).status).toBe(200);
      expect(await row(email)).toBeUndefined();
      expect((await press(leave)).status).toBe(200);
      expect((await press(confirm)).status).toBe(404);
    });

    it("refuses a leave link for someone else", async () => {
      const victim = (await row(address("ann")))?.id ?? "";
      const signature = link(address("pc"), "leave").split(".").at(-1);
      await press(`/v1/signups/leave/${victim}.${signature}`);
      expect(await row(address("ann"))).toBeDefined();
    });
  });

  describe("keeping games apart", () => {
    it("lets one person join two games, each with its own list and links", async () => {
      const email = address("fan");
      await join({ email, phone: "iphone" });
      await join({ email, otherGames: true }, { key: other.key });
      await press(link(email, "confirm"));
      expect((await row(email))?.confirmedAt).toBeNull();
      expect((await row(email, other.envId))?.confirmedAt).not.toBeNull();
      await press(link(email, "leave"));
      expect(await row(email)).toBeDefined();
      expect(await row(email, other.envId)).toBeUndefined();
    });

    it("never lists, changes or deletes another game's people", async () => {
      await join({ email: address("theirs") }, { key: other.key });
      await press(link(address("theirs"), "confirm"));
      const theirs = (await row(address("theirs"), other.envId))?.id ?? "";
      expect((await list(`?q=${address("theirs")}`)).total).toBe(0);
      expect(await (await admin("POST", `${studio.envId}/signups/invited`, { ids: [theirs], invited: true })).json()).toEqual({ changed: 0 });
      expect(await (await admin("POST", `${studio.envId}/signups/remove`, { ids: [theirs] })).json()).toEqual({ removed: 0 });
      expect(await row(address("theirs"), other.envId)).toMatchObject({ invitedAt: null });
    });
  });

  describe("the studio's side", () => {
    it("filters by search, status and phone", async () => {
      const emails = async (query: string) => (await list(query)).signups.map((s) => s.email);
      expect(await emails(`?q=ANN-${run}`)).toEqual([address("ann")]);
      // _ is a letter here, not LIKE's wildcard.
      expect(await emails("?q=a_n-")).toEqual([]);
      expect(await emails("?state=confirmed&phone=iphone")).toEqual([address("ann")]);
      expect(await emails("?state=unconfirmed&phone=none")).toContain(address("pc"));
      expect((await admin("GET", `${studio.envId}/signups?state=nope`)).status).toBe(400);
      expect(JSON.stringify(await list())).not.toMatch(/token/i);
    });

    it("marks only confirmed people as invited, and can take it back", async () => {
      const [ann, pc] = [(await row(address("ann")))?.id, (await row(address("pc")))?.id];
      expect(await (await admin("POST", `${studio.envId}/signups/invited`, { ids: [ann, pc], invited: true })).json()).toEqual({ changed: 1 });
      expect((await list("?state=invited")).signups.map((s) => s.email)).toEqual([address("ann")]);
      expect((await list("?state=ready")).signups.map((s) => s.email)).not.toContain(address("ann"));
      await admin("POST", `${studio.envId}/signups/invited`, { ids: [ann], invited: false });
      expect((await row(address("ann")))?.invitedAt).toBeNull();
    });

    it("pages through a long list without gaps or repeats", async () => {
      const at = new Date();
      await db.insert(signups).values(Array.from({ length: 230 }, (_, i) => ({ environmentId: other.envId, email: `page${i}-${run}@players.test`, createdAt: at })));
      const seen: string[] = [];
      let query = "?q=page";
      for (let page = 0; page < 3; page++) {
        const { signups: rows, next, total } = await list(query, other.envId);
        expect(total).toBe(230);
        seen.push(...rows.map((r) => r.id));
        if (next) query = `?q=page&afterAt=${next.at}&afterId=${next.id}`;
        else expect(page).toBe(2);
      }
      expect(new Set(seen).size).toBe(230);
    });

    it("downloads the filtered list as CSV that can't run formulas", async () => {
      await db.insert(signups).values({ environmentId: studio.envId, email: `=cmd|calc-${run}@players.test`, phone: "android" });
      const res = await admin("GET", `${studio.envId}/signups/export?phone=android&q=calc`);
      expect(res.headers.get("content-type")).toContain("text/csv");
      expect(res.headers.get("content-disposition")).toContain("attachment");
      const lines = (await res.text()).trimEnd().split("\r\n");
      expect(lines).toHaveLength(2);
      expect(lines[0]).toBe('"email","phone","other_games","signed_up_at","confirmed_at","invited_at"');
      expect(lines[1]).toMatch(new RegExp(`^"'=cmd\\|calc-${run}@players\\.test","android","no","2`));
    });

    it("deletes people", async () => {
      const id = (await row(address("sneaky")))?.id;
      expect(await (await admin("POST", `${studio.envId}/signups/remove`, { ids: [id] })).json()).toEqual({ removed: 1 });
      expect(await row(address("sneaky"))).toBeUndefined();
    });

    it("is closed to other studios, signed-out people and client keys", async () => {
      const stranger = await signIn(app, mailer, `stranger-${run}@test.roost`);
      const routes: [string, string, unknown?][] = [["GET", "signups"], ["GET", "signups/export"], ["POST", "signups/invited", { ids: [randomUUID()], invited: true }], ["POST", "signups/remove", { ids: [randomUUID()] }]];
      for (const [method, path, body] of routes) {
        expect((await admin(method, `${studio.envId}/${path}`, body, stranger)).status).toBe(404);
        expect((await admin(method, `${studio.envId}/${path}`, body, "")).status).toBe(401);
      }
      expect((await app.request("/v1/signups", { headers: { "x-roost-key": studio.key } })).status).toBe(404);
    });
  });

  it("the worker removes old sign-ups nobody confirmed, and only those", async () => {
    const old = new Date(Date.now() - 8 * 24 * 60 * 60_000);
    await db.insert(signups).values([
      { environmentId: studio.envId, email: address("stale"), createdAt: old, emailedAt: old },
      { environmentId: studio.envId, email: address("old-confirmed"), createdAt: old, emailedAt: old, confirmedAt: old },
      { environmentId: studio.envId, email: address("asked-again"), createdAt: old, emailedAt: new Date() },
    ]);
    await core.pruneUnconfirmed(db);
    expect(await row(address("stale"))).toBeUndefined();
    expect(await row(address("old-confirmed"))).toBeDefined();
    expect(await row(address("asked-again"))).toBeDefined();
    expect(await row(address("pc"))).toBeDefined();
  });

  it("lets someone try again straight away when the email couldn't be sent", async () => {
    const email = address("unlucky");
    const send = mailer.send;
    const logged = vi.spyOn(logger, "error");
    mailer.send = () => Promise.reject(new Error(`no such mailbox: ${email}`));
    expect((await join({ email })).status).toBe(202);
    expect(logged).toHaveBeenCalled();
    expect(JSON.stringify(logged.mock.calls)).not.toContain(email);
    logged.mockRestore();
    mailer.send = send;
    await join({ email });
    expect(mailTo(email)).toHaveLength(1);
  });

  it("keeps the values in a database error out of the log", async () => {
    const logged = vi.spyOn(logger, "error");
    const failing = new Hono().onError(onPrivateError).get("/", () => {
      throw new Error("Failed query: insert … params: secret@players.test");
    });
    expect((await failing.request("/")).status).toBe(500);
    expect(JSON.stringify(logged.mock.calls)).not.toContain("secret@players.test");
    logged.mockRestore();
  });

  it("answers 503 until the server knows its public address", async () => {
    const bare = createApp({ db, ch, auth: testAuthDeps(mailer), ai: { apiKey: undefined }, ...testExtras() });
    const res = await bare.request("/v1/signups", { method: "POST", headers: { "x-roost-key": studio.key, "content-type": "application/json" }, body: JSON.stringify({ email: address("early") }) });
    expect(res.status).toBe(503);
    expect(await row(address("early"))).toBeUndefined();
  });
});
