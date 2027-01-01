import { integer, jsonb, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "../auth.ts";
import { games } from "./games.ts";

/**
 * Per-game settings the dashboard can change (ingest limits, issue grouping…).
 * Stored as JSON so a new setting needs no migration; `@roost/core` parses it with
 * defaults, so a missing row or field means "use the default".
 */
export const gameSettings = pgTable("game_settings", {
  gameId: uuid("game_id")
    .primaryKey()
    .references(() => games.id, { onDelete: "cascade" }),
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
});

/**
 * How long a game keeps what its players send. No row = keep forever. Not part of `game_settings`:
 * server keys replace that JSON whole (`roost push`), and a CI key must never be able to start, stop
 * or change deleting. `updated_by` says who switched it on.
 */
export const playerDataRetention = pgTable("player_data_retention", {
  gameId: uuid("game_id")
    .primaryKey()
    .references(() => games.id, { onDelete: "cascade" }),
  days: integer("days").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
});
