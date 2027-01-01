import { zValidator } from "@hono/zod-validator";
import { playerData, studio } from "@roost/core";
import { Hono } from "hono";
import { z } from "zod";
import type { AppDeps } from "../../../app.ts";
import { invalid, requireOrgRole } from "../access.ts";
import { requireSession, type SessionVars } from "../auth/index.ts";

const GameParam = z.object({ gameId: z.uuid() });
const Body = z.object({ days: playerData.RetentionDaysSchema });
const PreviewQuery = z.object({ days: z.coerce.number().int().min(playerData.MIN_DAYS).max(playerData.MAX_DAYS) });

/**
 * How long a game keeps what its players send. Deleting can't be undone, so only owners change it,
 * signed in: there is deliberately no /v1 or MCP way to.
 */
export function playerDataRoutes({ db, ch }: AppDeps) {
  const forGame = async (userId: string, gameId: string, need: studio.Role) => requireOrgRole(db, userId, await studio.orgOfGame(db, gameId), need);

  return new Hono<{ Variables: SessionVars }>()
    .use(requireSession(db))
    .get("/games/:gameId/player-data", zValidator("param", GameParam, invalid), async (c) => {
      const { gameId } = c.req.valid("param");
      const role = await forGame(c.get("userId"), gameId, "viewer");
      return c.json({ days: await playerData.getRetention(db, gameId), minDays: playerData.MIN_DAYS, canEdit: studio.hasRole(role, "owner") });
    })
    .get("/games/:gameId/player-data/preview", zValidator("param", GameParam, invalid), zValidator("query", PreviewQuery, invalid), async (c) => {
      const { gameId } = c.req.valid("param");
      await forGame(c.get("userId"), gameId, "owner");
      return c.json(await playerData.previewRemoval({ db, ch }, gameId, c.req.valid("query").days));
    })
    .put("/games/:gameId/player-data", zValidator("param", GameParam, invalid), zValidator("json", Body, invalid), async (c) => {
      const { gameId } = c.req.valid("param");
      await forGame(c.get("userId"), gameId, "owner");
      const { days } = c.req.valid("json");
      await playerData.saveRetention(db, gameId, days, c.get("userId"));
      return c.json({ days });
    });
}
