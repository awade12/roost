import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Runs the real backup.sh with stand-ins for pg_dump, ClickHouse and S3 (fake-bin).
const HERE = import.meta.dirname;
const MINUTE = 60_000;
const DAY = 86_400_000;

let root = "";
const bucket = () => join(root, "bucket");
const put = (key: string, body = "x") => {
  mkdirSync(dirname(join(bucket(), key)), { recursive: true });
  writeFileSync(join(bucket(), key), body);
};
const has = (key: string) => existsSync(join(bucket(), key));
const stampAgo = (ms: number) => new Date(Date.now() - ms).toISOString().replace(/\.\d+Z$/, "Z").replace(/[-:]/g, "");

/** A backup pair from `ms` ago; returns its stamp. */
function backup(ms: number, { pg = "dump", ch = "<config/>" }: { pg?: string | null; ch?: string | null } = {}, prefix = "backups") {
  const stamp = stampAgo(ms);
  if (pg !== null) put(`${prefix}/postgres/roost-${stamp}.sql.gz`, pg);
  put(`${prefix}/clickhouse/${stamp}/data/events.bin`);
  if (ch !== null) put(`${prefix}/clickhouse/${stamp}/.backup`, ch);
  return stamp;
}
const hasPostgres = (s: string) => has(`backups/postgres/roost-${s}.sql.gz`);
const hasClickhouse = (s: string) => has(`backups/clickhouse/${s}/data/events.bin`);
const stays = (s: string) => hasPostgres(s) && hasClickhouse(s);
const gone = (s: string) => !hasPostgres(s) && !hasClickhouse(s);

function run(env: Record<string, string> = {}, args: string[] = []) {
  // bash, because older Linux `sh` (dash) has no pipefail; the image's busybox sh does.
  const r = spawnSync("bash", ["--posix", join(HERE, "../backup.sh"), ...args], {
    encoding: "utf8",
    env: {
      PATH: `${join(HERE, "fake-bin")}:${process.env.PATH ?? ""}`,
      TMPDIR: root,
      FAKE_S3: root,
      BACKUP_ONCE: "1",
      PGHOST: "x", PGUSER: "x", PGPASSWORD: "x", PGDATABASE: "roost",
      CLICKHOUSE_URL: "http://clickhouse.test", CLICKHOUSE_USER: "x", CLICKHOUSE_PASSWORD: "x", CLICKHOUSE_DB: "roost",
      S3_ENDPOINT: "http://s3.test", S3_BUCKET: "bucket", S3_ACCESS_KEY: "key", S3_SECRET_KEY: "hush",
      ...env,
    },
  });
  return { status: r.status, out: r.stdout + r.stderr };
}
const keep = (days: string, env: Record<string, string> = {}) => run({ BACKUP_KEEP_DAYS: days, ...env });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "roost-backup-"));
  mkdirSync(bucket());
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** Two recent backups, so with tonight's the newest three are spoken for. */
const recent = () => [backup(DAY), backup(2 * DAY)];

describe("backup pruning", () => {
  it("deletes nothing unless it's switched on", () => {
    const all = [...recent(), backup(400 * DAY)];
    for (const env of [{}, { BACKUP_KEEP_DAYS: "" }, { BACKUP_KEEP_DAYS: "0" }]) expect(run(env).status).toBe(0);
    expect(all.every(stays)).toBe(true);
    expect(readFileSync(join(root, "calls.log"), "utf8")).not.toContain("s3 rm");
  });

  it("deletes both halves past the age, and nothing before it", () => {
    const [a = "", b = ""] = recent();
    const justInside = backup(30 * DAY - 5 * MINUTE);
    const justOutside = backup(30 * DAY + 5 * MINUTE);
    const ancient = backup(200 * DAY);
    const { status, out } = keep("30");
    expect(status).toBe(0);
    expect([a, b, justInside].every(stays)).toBe(true);
    expect([justOutside, ancient].every(gone)).toBe(true);
    expect(out).toContain(`deleted backup ${ancient}`);
    expect(out).not.toContain("hush");
  });

  it("keeps the newest three complete backups however old, and doesn't count broken ones", () => {
    const broken = [backup(40 * DAY, { ch: null }), backup(41 * DAY, { pg: "" }), backup(42 * DAY, { pg: null })];
    const good = [backup(50 * DAY), backup(60 * DAY)];
    const older = backup(70 * DAY);
    expect(keep("30").status).toBe(0);
    expect(good.every(stays)).toBe(true);
    expect([...broken, older].every(gone)).toBe(true);
  });

  it.each([
    ["the postgres dump fails", { FAKE_PG: "fail" }, 1],
    ["the clickhouse backup fails", { FAKE_CH: "fail" }, 22],
    ["the postgres dump has no users (a wiped server)", { FAKE_PG: "empty" }, 0],
    ["the postgres dump stops early", { FAKE_PG: "cut" }, 0],
    ["the upload is cut short", { FAKE_TRUNCATE: "1" }, 0],
    ["the clickhouse backup has no table of contents", { FAKE_CH: "incomplete" }, 0],
    ["the clickhouse backup is empty", { FAKE_CH: "empty" }, 0],
    ["storage can't list backups", { FAKE_S3_FAIL: "list-objects-v2" }, 0],
  ])("deletes nothing when %s", (_what, env: Record<string, string>, status) => {
    const all = [...recent(), backup(40 * DAY), backup(90 * DAY)];
    const result = keep("30", env);
    expect(result.status).toBe(status);
    if (status === 0) expect(result.out).toContain("PRUNE FAILED, old backups kept");
    expect(all.every(stays)).toBe(true);
  });

  it.each(["thirty", "-1", "1.5", "030", "99999", "30 days"])("deletes nothing, but still backs up, with BACKUP_KEEP_DAYS=%s", (days) => {
    const old = [...recent(), backup(40 * DAY)];
    const { status, out } = keep(days);
    expect(status).toBe(0);
    expect(out).toContain("PRUNE FAILED");
    expect(old.every(stays)).toBe(true);
    expect(readdirSync(join(bucket(), "backups/postgres"))).toHaveLength(4);
  });

  it("touches only Roost's own names inside the backup prefix", () => {
    recent();
    const old = stampAgo(90 * DAY);
    const others = [
      `env/a/crash/${old}`,
      `debug/${old}.sym`,
      `backups-old/postgres/roost-${old}.sql.gz`,
      `other/backups/clickhouse/${old}/.backup`,
      `backups/roost-${old}.sql.gz`,
      `backups/postgres/mine-${old}.sql.gz`,
      `backups/postgres/roost-${old}.sql.gz.copy`,
      "backups/postgres/roost-before-launch.sql.gz",
      "backups/postgres/roost-20260101.sql.gz",
      "backups/clickhouse/notes.txt",
      "backups/clickhouse/manual/.backup",
      `backups/clickhouse/${old}-copy/.backup`,
    ];
    for (const key of others) put(key);
    const mine = backup(90 * DAY + MINUTE);
    expect(keep("30").status).toBe(0);
    expect(gone(mine)).toBe(true);
    expect(others.filter((key) => !has(key))).toEqual([]);
  });

  it("finishes a half-done delete the next time", () => {
    recent();
    const old = backup(40 * DAY);
    const failed = keep("30", { FAKE_S3_FAIL: "rm --recursive" });
    expect(failed.status).toBe(0);
    expect(failed.out).toContain("PRUNE FAILED");
    expect(hasClickhouse(old)).toBe(true);
    keep("30");
    expect(gone(old)).toBe(true);
  });

  it("previews without deleting or backing up", () => {
    const fresh = [backup(MINUTE), ...recent()];
    const old = backup(40 * DAY);
    const { status, out } = run({}, ["preview-prune", "30"]);
    expect(status).toBe(0);
    expect(out).toContain(old);
    for (const s of fresh) expect(out).not.toContain(s);
    expect([...fresh, old].every(stays)).toBe(true);
    expect(readdirSync(join(bucket(), "backups/postgres"))).toHaveLength(4);
    expect(run({}, ["preview-prune"]).status).toBe(2);
    expect(run({}, ["preview-prune", "3650"]).out).toContain("Nothing is older");
  });
});
