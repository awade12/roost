import { zValidator } from "@hono/zod-validator";
import { signups, studio } from "@roost/core";
import { Hono } from "hono";
import { z } from "zod";
import type { AppDeps } from "../../../app.ts";
import { onPrivateError } from "../../../http/errors.ts";
import { invalid, requireOrgRole } from "../access.ts";
import { requireSession, type SessionVars } from "../auth/index.ts";

const EnvParam = z.object({ environmentId: z.uuid() });
const Filters = z.object({
  q: z.string().trim().max(254).optional(),
  state: z.enum(signups.SIGNUP_STATES).default("all"),
  phone: z.enum(signups.PHONE_FILTERS).default("all"),
});
const ListQuery = Filters.extend({ afterAt: z.iso.datetime().optional(), afterId: z.uuid().optional() });
const Ids = z.object({ ids: z.array(z.uuid()).min(1).max(1000) });

/**
 * A game's sign-up list. Like player reports, anyone in the studio can read it; changing it or
 * taking a copy of every email needs dev. There is deliberately no /v1 or MCP way to read it.
 */
export function signupAdminRoutes({ db }: AppDeps) {
  const allow = async (userId: string, environmentId: string, need: studio.Role) =>
    requireOrgRole(db, userId, await studio.orgOfEnvironment(db, environmentId), need);

  return new Hono<{ Variables: SessionVars }>()
    .onError(onPrivateError)
    .use(requireSession(db))
    .get("/environments/:environmentId/signups", zValidator("param", EnvParam, invalid), zValidator("query", ListQuery, invalid), async (c) => {
      const { environmentId } = c.req.valid("param");
      await allow(c.get("userId"), environmentId, "viewer");
      const { afterAt, afterId, ...filters } = c.req.valid("query");
      return c.json(await signups.listSignups(db, environmentId, filters, afterAt && afterId ? { at: afterAt, id: afterId } : undefined));
    })
    .get("/environments/:environmentId/signups/export", zValidator("param", EnvParam, invalid), zValidator("query", Filters, invalid), async (c) => {
      const { environmentId } = c.req.valid("param");
      await allow(c.get("userId"), environmentId, "dev");
      const csv = signups.signupsCsv(await signups.allSignups(db, environmentId, c.req.valid("query")));
      c.header("Content-Disposition", 'attachment; filename="sign-ups.csv"');
      c.header("Cache-Control", "no-store");
      c.header("X-Content-Type-Options", "nosniff");
      return c.body(csv, 200, { "Content-Type": "text/csv; charset=utf-8" });
    })
    .post("/environments/:environmentId/signups/invited", zValidator("param", EnvParam, invalid), zValidator("json", Ids.extend({ invited: z.boolean() }), invalid), async (c) => {
      const { environmentId } = c.req.valid("param");
      await allow(c.get("userId"), environmentId, "dev");
      const { ids, invited } = c.req.valid("json");
      return c.json({ changed: await signups.setInvited(db, environmentId, ids, invited) });
    })
    .post("/environments/:environmentId/signups/remove", zValidator("param", EnvParam, invalid), zValidator("json", Ids, invalid), async (c) => {
      const { environmentId } = c.req.valid("param");
      await allow(c.get("userId"), environmentId, "dev");
      return c.json({ removed: await signups.removeSignups(db, environmentId, c.req.valid("json").ids) });
    });
}
