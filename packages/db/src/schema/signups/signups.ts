import { boolean, index, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { environments } from "../studio/games.ts";

export const signupPhone = pgEnum("signup_phone", ["iphone", "android"]);

/**
 * People who asked on a game's website to join its test. Each environment has its own list, so one
 * game's list is never mixed with another's. Emails and tokens are never logged; IPs aren't stored.
 */
export const signups = pgTable(
  "signups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    environmentId: uuid("environment_id")
      .notNull()
      .references(() => environments.id, { onDelete: "cascade" }),
    /** Trimmed and lower-cased. */
    email: text("email").notNull(),
    /** Empty for games that aren't on phones. */
    phone: signupPhone("phone"),
    /** They also agreed to hear about the studio's other games. */
    otherGames: boolean("other_games").notNull().default(false),
    /** SHA-256 of the newest confirm link's token. */
    confirmTokenHash: text("confirm_token_hash").unique(),
    confirmExpiresAt: timestamp("confirm_expires_at", { withTimezone: true }),
    /** When we last emailed them, so repeated sign-ups don't send an email each. */
    emailedAt: timestamp("emailed_at", { withTimezone: true }),
    /** Milliseconds, like a JS Date: the list pages by this value. */
    createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    /** Empty until they press the button behind the emailed link. */
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    invitedAt: timestamp("invited_at", { withTimezone: true }),
  },
  (t) => [unique().on(t.environmentId, t.email), index("signups_env_created_idx").on(t.environmentId, t.createdAt, t.id)],
);
