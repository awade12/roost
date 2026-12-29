import { attachments, environments, games, type Db } from "@roost/db";
import { and, asc, eq, inArray } from "drizzle-orm";
import type { Storage } from "../../storage/index.ts";

type NewAttachment = { id: string; environmentId: string; crashId: string; name: string; contentType: string; bytes: Uint8Array };

/** Stores the bytes and the metadata. Uploading the same id twice keeps the first (retries are safe). */
export async function saveAttachment(db: Db, storage: Storage, a: NewAttachment) {
  const storageKey = `env/${a.environmentId}/crash/${a.crashId}/${a.id}`;
  await storage.put(storageKey, a.bytes, a.contentType);
  await db
    .insert(attachments)
    .values({ id: a.id, environmentId: a.environmentId, crashId: a.crashId, name: a.name, contentType: a.contentType, size: a.bytes.byteLength, storageKey })
    .onConflictDoNothing();
}

export function listAttachments(db: Db, crashId: string) {
  return db
    .select({ id: attachments.id, name: attachments.name, contentType: attachments.contentType, size: attachments.size })
    .from(attachments)
    .where(eq(attachments.crashId, crashId))
    .orderBy(asc(attachments.name));
}

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

/** The first image attached to each crash or report, for thumbnails in lists. */
export async function firstImages(db: Db, environmentId: string, ownerIds: string[]): Promise<Map<string, { id: string; contentType: string }>> {
  if (ownerIds.length === 0) return new Map();
  const rows = await db
    .selectDistinctOn([attachments.crashId], { ownerId: attachments.crashId, id: attachments.id, contentType: attachments.contentType })
    .from(attachments)
    .where(and(eq(attachments.environmentId, environmentId), inArray(attachments.crashId, ownerIds), inArray(attachments.contentType, IMAGE_TYPES)))
    .orderBy(attachments.crashId, asc(attachments.name));
  return new Map(rows.map(({ ownerId, ...image }) => [ownerId, image]));
}

/** Metadata + bytes for a download, plus the owning org for authorization. */
export async function getAttachment(db: Db, storage: Storage, id: string) {
  const [row] = await db
    .select({ attachment: attachments, orgId: games.orgId })
    .from(attachments)
    .innerJoin(environments, eq(environments.id, attachments.environmentId))
    .innerJoin(games, eq(games.id, environments.gameId))
    .where(eq(attachments.id, id))
    .limit(1);
  if (!row) return null;
  const file = await storage.get(row.attachment.storageKey);
  return file ? { ...row.attachment, orgId: row.orgId, body: file.body } : null;
}
