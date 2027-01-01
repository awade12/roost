import type { SIGNUP_PHONES } from "@roost/contracts";
import { signups, type Db } from "@roost/db";
import { and, count, desc, eq, ilike, inArray, isNotNull, isNull, sql, type SQL } from "drizzle-orm";

/** `ready` is confirmed but not invited yet. */
export const SIGNUP_STATES = ["all", "confirmed", "unconfirmed", "ready", "invited"] as const;
export const PHONE_FILTERS = ["all", "iphone", "android", "none"] as const satisfies readonly ("all" | "none" | (typeof SIGNUP_PHONES)[number])[];

export type SignupFilters = { q?: string | undefined; state: (typeof SIGNUP_STATES)[number]; phone: (typeof PHONE_FILTERS)[number] };
/** Where the next page starts: the last row of this one. */
export type SignupCursor = { at: string; id: string };

const PAGE = 100;

/** Everything but the token: that never leaves the server. */
const columns = {
  id: signups.id,
  email: signups.email,
  phone: signups.phone,
  otherGames: signups.otherGames,
  createdAt: signups.createdAt,
  confirmedAt: signups.confirmedAt,
  invitedAt: signups.invitedAt,
};

function matching(environmentId: string, { q, state, phone }: SignupFilters): SQL | undefined {
  const states: Record<SignupFilters["state"], SQL | undefined> = {
    all: undefined,
    confirmed: isNotNull(signups.confirmedAt),
    unconfirmed: isNull(signups.confirmedAt),
    ready: and(isNotNull(signups.confirmedAt), isNull(signups.invitedAt)),
    invited: isNotNull(signups.invitedAt),
  };
  return and(
    eq(signups.environmentId, environmentId),
    states[state],
    phone === "all" ? undefined : phone === "none" ? isNull(signups.phone) : eq(signups.phone, phone),
    // % and _ are wildcards in LIKE, and _ is common in emails.
    q ? ilike(signups.email, `%${q.replace(/[\\%_]/g, "\\$&")}%`) : undefined,
  );
}

const newestFirst = [desc(signups.createdAt), desc(signups.id)];

/** One page, newest first, and how many people match in all. */
export async function listSignups(db: Db, environmentId: string, filters: SignupFilters, after?: SignupCursor) {
  const where = matching(environmentId, filters);
  const rest = after && sql`(${signups.createdAt}, ${signups.id}) < (${after.at}::timestamptz, ${after.id}::uuid)`;
  const [rows, [total]] = await Promise.all([
    db.select(columns).from(signups).where(and(where, rest)).orderBy(...newestFirst).limit(PAGE + 1),
    db.select({ n: count() }).from(signups).where(where),
  ]);
  const page = rows.slice(0, PAGE);
  const last = page.at(-1);
  return { signups: page, total: total?.n ?? 0, next: rows.length > PAGE && last ? { at: last.createdAt.toISOString(), id: last.id } : null };
}

/** Everyone who matches, for the download. */
export function allSignups(db: Db, environmentId: string, filters: SignupFilters) {
  return db.select(columns).from(signups).where(matching(environmentId, filters)).orderBy(...newestFirst);
}

export type SignupRow = Awaited<ReturnType<typeof allSignups>>[number];

/** Notes who has been invited, or takes the note back. Only people who confirmed can be; returns how many changed. */
export async function setInvited(db: Db, environmentId: string, ids: string[], invited: boolean): Promise<number> {
  const rows = await db
    .update(signups)
    .set({ invitedAt: invited ? new Date() : null })
    .where(and(eq(signups.environmentId, environmentId), inArray(signups.id, ids), isNotNull(signups.confirmedAt), invited ? isNull(signups.invitedAt) : isNotNull(signups.invitedAt)))
    .returning({ id: signups.id });
  return rows.length;
}

export async function removeSignups(db: Db, environmentId: string, ids: string[]): Promise<number> {
  const rows = await db.delete(signups).where(and(eq(signups.environmentId, environmentId), inArray(signups.id, ids))).returning({ id: signups.id });
  return rows.length;
}
