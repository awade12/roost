import { zValidator } from "@hono/zod-validator";
import { SignupBodySchema, type SignupAnswer } from "@roost/contracts";
import { auth, signups, studio } from "@roost/core";
import { Hono } from "hono";
import type { AppDeps } from "../../../app.ts";
import { limitBody } from "../../../http/body-limit.ts";
import { requireKey, type KeyVars } from "../../../http/client-key.ts";
import { AppError, onPrivateError } from "../../../http/errors.ts";
import { logger } from "../../../http/logger.ts";
import { clientNetwork, createLimiter } from "../../../http/rate-limit/index.ts";

const HOUR = 60 * 60_000;
const ANSWER: SignupAnswer = { received: 1 };

/** False instead of throwing: saying "too many" for one email would tell a stranger it was used. */
const within = (hit: Promise<void>) =>
  hit.then(
    () => true,
    (err: unknown) => {
      if (err instanceof AppError) return false;
      throw err;
    },
  );

/** Emails the confirm link, or "you're already on the list" to someone who is. */
function createSender({ db, auth: authDeps, rateLimits }: AppDeps, publicUrl: string) {
  const emailsPerAddress = createLimiter(rateLimits, { name: "signup-send", limit: 3, windowMs: 24 * HOUR });
  const link = (kind: "confirm" | "leave", token: string) => `${publicUrl.replace(/\/$/, "")}/v1/signups/${kind}/${token}`;
  return async (environmentId: string, person: Awaited<ReturnType<typeof signups.saveSignup>>): Promise<void> => {
    if (signups.emailedJustNow(person) || !(await within(emailsPerAddress.hit(`${environmentId}:${person.email}`)))) return;
    const claimed = await signups.claimEmail(db, environmentId, person.id);
    if (!claimed) return;
    try {
      const game = (await studio.environmentInfo(db, environmentId))?.game ?? "game";
      const leave = link("leave", signups.leaveToken(authDeps.secret, person.id));
      // Sent from here, like sign-in codes: the raw token must never sit in the job table.
      await authDeps.mailer.send(
        claimed.token ? signups.confirmEmail(person.email, game, { confirm: link("confirm", claimed.token), leave }) : signups.alreadyInEmail(person.email, game, { leave }),
      );
    } catch (err) {
      await signups.releaseEmail(db, environmentId, person.id);
      throw err;
    }
  };
}

/**
 * Joining a game's test from its website. Client keys are public, so this is an open endpoint:
 * every accepted request gets the same answer, at the same speed, whoever is on the list.
 */
export function signupRoutes(deps: AppDeps) {
  const { db, rateLimits, signups: config } = deps;
  const asksPerIp = createLimiter(rateLimits, { name: "signup-ip", limit: 10, windowMs: HOUR / 4 });
  const asksPerEmail = createLimiter(rateLimits, { name: "signup-email", limit: 5, windowMs: HOUR });
  const send = config?.publicUrl ? createSender(deps, config.publicUrl) : null;
  const later = config?.later ?? ((work) => void work);

  return new Hono<{ Variables: KeyVars }>().onError(onPrivateError).post(
    "/signups",
    limitBody(8 * 1024),
    requireKey({ db, rateLimits }),
    zValidator("json", SignupBodySchema, (result) => {
      if (!result.success) throw new AppError("bad_request", `Invalid sign-up: check ${result.error.issues[0]?.path.join(".") || "the body"}`);
    }),
    async (c) => {
      await asksPerIp.hit(clientNetwork(c));
      if (!send) {
        logger.error("sign-ups need DASHBOARD_URL, which the emailed links point at");
        throw new AppError("unavailable", "Sign-ups aren't set up on this server yet");
      }
      const body = c.req.valid("json");
      const environmentId = c.get("environmentId");
      // A bot filled in the hidden field. It gets the usual answer so it doesn't learn to skip it.
      if (body.website) return c.json(ANSWER, 202);
      if (!(await within(asksPerEmail.hit(`${environmentId}:${auth.normalizeEmail(body.email)}`)))) return c.json(ANSWER, 202);
      const person = await signups.saveSignup(db, environmentId, body);
      // Not awaited: how long an email takes would give away who is already on the list.
      later(
        send(environmentId, person).catch((err: unknown) => {
          // Mail and database errors can contain the address; log only the kind of error.
          logger.error({ err: err instanceof Error ? err.name : "unknown", requestId: c.get("requestId") }, "sign-up email failed");
        }),
      );
      return c.json(ANSWER, 202);
    },
  );
}
