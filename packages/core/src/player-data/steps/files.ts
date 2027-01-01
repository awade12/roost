import { attachments, pendingCrashes, playerReports, type Db } from "@roost/db";
import { and, asc, count, gt, inArray, lt } from "drizzle-orm";
import type { Storage } from "../../storage/index.ts";
import type { Scope } from "../policy.ts";

const BATCH = 100;
const PARALLEL = 10;

/** `failed` = files storage wouldn't delete. Their rows stay, so the next run finds and retries them. */
export type FileResult = { removed: number; failed: number };

/** Deletes files and returns the keys that are still there. Deleting one that's already gone is fine. */
async function removeFiles(storage: Storage, keys: string[]): Promise<Set<string>> {
  const failed = new Set<string>();
  for (let i = 0; i < keys.length; i += PARALLEL) {
    await Promise.all(keys.slice(i, i + PARALLEL).map((key) => storage.delete(key).catch(() => failed.add(key))));
  }
  return failed;
}

type Row = { id: string };

/**
 * Walks old rows by id, a batch at a time. Moving past each batch even when some of it failed means
 * one bad file can't hold up the rest.
 */
async function inBatches<T extends Row>(next: (after: string | undefined) => Promise<T[]>, handle: (rows: T[]) => Promise<FileResult>): Promise<FileResult> {
  const total = { removed: 0, failed: 0 };
  let after: string | undefined;
  for (;;) {
    const rows = await next(after);
    if (rows.length > 0) {
      const { removed, failed } = await handle(rows);
      total.removed += removed;
      total.failed += failed;
    }
    if (rows.length < BATCH) return total;
    after = rows.at(-1)?.id;
  }
}

/** Files first, then their rows: a row without a file is retried, a file without a row is lost track of. */
async function removeAttachmentRows(db: Db, storage: Storage, scope: Scope, rows: { id: string; storageKey: string }[]): Promise<Set<string>> {
  const failed = await removeFiles(storage, rows.map((r) => r.storageKey));
  const gone = rows.filter((r) => !failed.has(r.storageKey)).map((r) => r.id);
  if (gone.length) await db.delete(attachments).where(and(inArray(attachments.environmentId, scope.environmentIds), inArray(attachments.id, gone)));
  return failed;
}

const oldReports = (s: Scope) => and(inArray(playerReports.environmentId, s.environmentIds), lt(playerReports.receivedAt, s.cutoff));
const oldAttachments = (s: Scope) => and(inArray(attachments.environmentId, s.environmentIds), lt(attachments.createdAt, s.cutoff));
const oldPending = (s: Scope) => and(inArray(pendingCrashes.environmentId, s.environmentIds), lt(pendingCrashes.createdAt, s.cutoff));

/** Problem reports, each with the save, screenshot and logs sent along. */
export function removeReports(db: Db, storage: Storage, scope: Scope): Promise<FileResult> {
  return inBatches(
    (after) => db.select({ id: playerReports.id }).from(playerReports).where(and(oldReports(scope), after ? gt(playerReports.id, after) : undefined)).orderBy(asc(playerReports.id)).limit(BATCH),
    async (rows) => {
      const ids = rows.map((r) => r.id);
      const files = await db
        .select({ id: attachments.id, owner: attachments.crashId, storageKey: attachments.storageKey })
        .from(attachments)
        .where(and(inArray(attachments.environmentId, scope.environmentIds), inArray(attachments.crashId, ids)));
      const stuck = await removeAttachmentRows(db, storage, scope, files);
      const waiting = new Set(files.filter((f) => stuck.has(f.storageKey)).map((f) => f.owner));
      const done = ids.filter((id) => !waiting.has(id));
      if (done.length) await db.delete(playerReports).where(and(oldReports(scope), inArray(playerReports.id, done)));
      return { removed: done.length, failed: stuck.size };
    },
  );
}

/** Files sent with crashes (saves, logs, memory dumps), and any left from reports. */
export function removeAttachments(db: Db, storage: Storage, scope: Scope): Promise<FileResult> {
  return inBatches(
    (after) =>
      db.select({ id: attachments.id, storageKey: attachments.storageKey }).from(attachments).where(and(oldAttachments(scope), after ? gt(attachments.id, after) : undefined)).orderBy(asc(attachments.id)).limit(BATCH),
    async (rows) => {
      const failed = await removeAttachmentRows(db, storage, scope, rows);
      return { removed: rows.length - failed.size, failed: failed.size };
    },
  );
}

/** Crashes still queued for symbolication, mostly ones that failed for good, with their memory dumps. */
export function removePendingCrashes(db: Db, storage: Storage, scope: Scope): Promise<FileResult> {
  return inBatches(
    (after) =>
      db.select({ id: pendingCrashes.id, dumpKey: pendingCrashes.dumpKey }).from(pendingCrashes).where(and(oldPending(scope), after ? gt(pendingCrashes.id, after) : undefined)).orderBy(asc(pendingCrashes.id)).limit(BATCH),
    async (rows) => {
      const failed = await removeFiles(storage, rows.flatMap((r) => (r.dumpKey ? [r.dumpKey] : [])));
      const gone = rows.filter((r) => !r.dumpKey || !failed.has(r.dumpKey)).map((r) => r.id);
      if (gone.length) await db.delete(pendingCrashes).where(and(oldPending(scope), inArray(pendingCrashes.id, gone)));
      return { removed: gone.length, failed: failed.size };
    },
  );
}

/**
 * Old files no row points at: the raw dump of every processed native crash, and uploads that failed
 * half way. Looks only inside this game's own folders; symbols and backups live elsewhere.
 */
export async function removeStrayFiles(storage: Storage, scope: Scope): Promise<FileResult> {
  const total = { removed: 0, failed: 0 };
  for (const environmentId of scope.environmentIds) {
    for await (const page of storage.list(`env/${environmentId}/`)) {
      const old = page.filter((f) => f.modifiedAt < scope.cutoff).map((f) => f.key);
      const failed = await removeFiles(storage, old);
      total.removed += old.length - failed.size;
      total.failed += failed.size;
    }
  }
  return total;
}

/** What the steps above would take, without the stray files (finding those means listing all of storage). */
export async function countOldFiles(db: Db, scope: Scope) {
  const [[reports], [files], [pending]] = await Promise.all([
    db.select({ n: count() }).from(playerReports).where(oldReports(scope)),
    db.select({ n: count() }).from(attachments).where(oldAttachments(scope)),
    db.select({ n: count() }).from(pendingCrashes).where(oldPending(scope)),
  ]);
  return { reports: reports?.n ?? 0, files: files?.n ?? 0, pending: pending?.n ?? 0 };
}
