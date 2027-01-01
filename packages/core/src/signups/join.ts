import type { SignupBody } from "@roost/contracts";
import { environments, games, signups, type Db } from "@roost/db";
import { and, eq, gt, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { hmac, normalizeEmail, randomToken, safeEqual, sha256 } from "../auth/index.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
/** How long an emailed confirm link works. */
export const CONFIRM_TTL_MS = 3 * DAY_MS;
/** Sign-ups nobody confirmed are deleted this long after their last link. */
export const UNCONFIRMED_KEEP_MS = 7 * DAY_MS;
/** A second click on "Join" shouldn't send a second email. */
export const EMAIL_GAP_MS = 60_000;

/**
 * Puts an email on an environment's list, or finds it there. Until it's confirmed, the newest
 * answers win; after that only its owner (through the emailed links) or the studio changes it,
 * because anyone can send a sign-up for someone else's address.
 */
export async function saveSignup(db: Db, environmentId: string, body: Pick<SignupBody, "email" | "phone" | "otherGames">) {
  const answers = { phone: body.phone ?? null, otherGames: body.otherGames };
  const open = isNull(signups.confirmedAt);
  const [row] = await db
    .insert(signups)
    .values({ environmentId, email: normalizeEmail(body.email), ...answers })
    .onConflictDoUpdate({
      target: [signups.environmentId, signups.email],
      // CASE rather than a WHERE, so a confirmed row still comes back from this one statement.
      set: {
        phone: sql`CASE WHEN ${open} THEN excluded.phone ELSE ${signups.phone} END`,
        otherGames: sql`CASE WHEN ${open} THEN excluded.other_games ELSE ${signups.otherGames} END`,
      },
    })
    .returning({ id: signups.id, email: signups.email, emailedAt: signups.emailedAt });
  if (!row) throw new Error("signup upsert returned no row");
  return row;
}

/** Was this person emailed moments ago? */
export const emailedJustNow = (row: { emailedAt: Date | null }) => row.emailedAt !== null && Date.now() - row.emailedAt.getTime() < EMAIL_GAP_MS;

/**
 * Claims the right to email this person now and makes a fresh confirm token, which replaces the
 * old one. Returns null if another request just emailed them. The raw token exists only in the
 * returned value and the email. Confirmed people get no token.
 */
export async function claimEmail(db: Db, environmentId: string, id: string) {
  const token = randomToken();
  const now = new Date();
  const open = isNull(signups.confirmedAt);
  const expires = new Date(now.getTime() + CONFIRM_TTL_MS).toISOString();
  const [row] = await db
    .update(signups)
    .set({
      emailedAt: now,
      confirmTokenHash: sql`CASE WHEN ${open} THEN ${sha256(token)} ELSE ${signups.confirmTokenHash} END`,
      confirmExpiresAt: sql`CASE WHEN ${open} THEN ${expires}::timestamptz ELSE ${signups.confirmExpiresAt} END`,
    })
    .where(and(eq(signups.id, id), eq(signups.environmentId, environmentId), or(isNull(signups.emailedAt), lt(signups.emailedAt, new Date(now.getTime() - EMAIL_GAP_MS)))))
    .returning({ confirmedAt: signups.confirmedAt });
  if (!row) return null;
  return { token: row.confirmedAt ? null : token };
}

/** The email didn't go out, so trying again straight away is fine. */
export async function releaseEmail(db: Db, environmentId: string, id: string): Promise<void> {
  await db.update(signups).set({ emailedAt: null }).where(and(eq(signups.id, id), eq(signups.environmentId, environmentId)));
}

const byToken = (token: string) => and(eq(signups.confirmTokenHash, sha256(token)), or(isNotNull(signups.confirmedAt), gt(signups.confirmExpiresAt, new Date())));

const gameOf = (db: Db) =>
  db
    .select({ id: signups.id, game: games.name, phone: signups.phone, otherGames: signups.otherGames, confirmed: isNotNull(signups.confirmedAt) })
    .from(signups)
    .innerJoin(environments, eq(environments.id, signups.environmentId))
    .innerJoin(games, eq(games.id, environments.gameId));

/** What a confirm link is for. Null once it has expired, been replaced, or the person has left. */
export async function findByConfirmToken(db: Db, token: string) {
  const [row] = await gameOf(db).where(byToken(token)).limit(1);
  return row ?? null;
}

/** Confirms the sign-up. Using the link again changes nothing and still says yes. */
export async function confirmSignup(db: Db, token: string): Promise<boolean> {
  const done = await db
    .update(signups)
    .set({ confirmedAt: sql`coalesce(${signups.confirmedAt}, now())` })
    .where(byToken(token))
    .returning({ id: signups.id });
  return done.length > 0;
}

/**
 * The leave link must keep working in every email we ever sent, so its token is the row's id signed
 * with the server's secret: nothing to store, nothing that expires.
 */
const leaveSignature = (secret: string, id: string) => hmac(secret, `signup-leave:${id}`);
export const leaveToken = (secret: string, id: string) => `${id}.${leaveSignature(secret, id)}`;

/** The sign-up id a leave token is for, or null if we didn't sign it. */
function readLeaveToken(secret: string, token: string): string | null {
  const [id = "", signature = ""] = token.split(".");
  return safeEqual(signature, leaveSignature(secret, id)) ? id : null;
}

/** What a leave link is for. Null if it's not ours or the person is no longer on the list. */
export async function findByLeaveToken(db: Db, secret: string, token: string) {
  const id = readLeaveToken(secret, token);
  if (!id) return null;
  const [row] = await gameOf(db).where(eq(signups.id, id)).limit(1);
  return row ?? null;
}

/** Deletes the person. False if the link isn't ours or they had already left. */
export async function leaveSignup(db: Db, secret: string, token: string): Promise<boolean> {
  const id = readLeaveToken(secret, token);
  if (!id) return false;
  return (await db.delete(signups).where(eq(signups.id, id)).returning({ id: signups.id })).length > 0;
}

/** Deletes sign-ups nobody confirmed in time. Returns how many went. */
export async function pruneUnconfirmed(db: Db): Promise<number> {
  const before = new Date(Date.now() - UNCONFIRMED_KEEP_MS).toISOString();
  const gone = await db
    .delete(signups)
    .where(and(isNull(signups.confirmedAt), sql`greatest(${signups.createdAt}, ${signups.emailedAt}) < ${before}::timestamptz`))
    .returning({ id: signups.id });
  return gone.length;
}
