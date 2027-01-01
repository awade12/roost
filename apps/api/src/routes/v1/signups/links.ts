import { zValidator } from "@hono/zod-validator";
import { signups } from "@roost/core";
import { Hono, type MiddlewareHandler } from "hono";
import { z } from "zod";
import type { AppDeps } from "../../../app.ts";
import { limitBody } from "../../../http/body-limit.ts";
import { AppError, onPrivateError } from "../../../http/errors.ts";
import { clientNetwork, createLimiter } from "../../../http/rate-limit/index.ts";
import { linkPage, type LinkPage } from "./page.ts";

const ConfirmParam = z.object({ token: z.string().regex(/^[\w-]{43}$/) });
const LeaveParam = z.object({ token: z.string().regex(/^[0-9a-f-]{36}\.[0-9a-f]{64}$/) });

const GONE: LinkPage = { title: "This link doesn't work any more", text: ["It may have expired, or there is a newer one in your inbox.", "To join the test, sign up again on the game's website."] };
const LEFT: LinkPage = { title: "You're not on the list", text: ["Your email has been deleted from it."] };
const onList = (game: string): LinkPage => ({ title: "You're on the list", text: [`We'll email you when it's your turn to play ${game}.`] });

const PHONE = { iphone: "iPhone", android: "Android" } as const;

type Person = NonNullable<Awaited<ReturnType<typeof signups.findByConfirmToken>>>;

/** Shows what was asked for: someone else may have filled in the form with this address. */
function askToConfirm({ game, phone, otherGames }: Person): LinkPage {
  return {
    title: `Join the ${game} test?`,
    text: [
      otherGames ? `We'll email you about the ${game} test and our other games.` : `We'll only email you about the ${game} test.`,
      ...(phone ? [`Your phone: ${PHONE[phone]}.`] : []),
    ],
    button: "Confirm my email",
  };
}

const invalidLink = (result: { success: boolean }) => {
  if (!result.success) throw new AppError("not_found", GONE.title);
};

/**
 * The pages behind the links in sign-up emails. Opening one changes nothing, because mail scanners
 * open every link; only the button on it (a POST) does.
 */
export function signupLinkRoutes({ db, auth, rateLimits }: AppDeps) {
  const opensPerIp = createLimiter(rateLimits, { name: "signup-link", limit: 60, windowMs: 15 * 60_000 });
  const limited: MiddlewareHandler = async (c, next) => {
    await opensPerIp.hit(clientNetwork(c));
    await next();
  };

  return new Hono()
    .onError((err, c) => {
      // People see these in a browser, so errors are pages too, with the usual status.
      const { status } = onPrivateError(err, c);
      if (status === 404) return linkPage(c, GONE, 404);
      if (status === 429) return linkPage(c, { title: "Too many tries", text: ["Wait a few minutes, then open the link again."] }, 429);
      return linkPage(c, { title: "Something went wrong", text: ["Try the link again in a minute."] }, 500);
    })
    .get("/signups/confirm/:token", limited, zValidator("param", ConfirmParam, invalidLink), async (c) => {
      const person = await signups.findByConfirmToken(db, c.req.valid("param").token);
      if (!person) return linkPage(c, GONE, 404);
      return linkPage(c, person.confirmed ? onList(person.game) : askToConfirm(person));
    })
    .post("/signups/confirm/:token", limited, limitBody(1024), zValidator("param", ConfirmParam, invalidLink), async (c) => {
      const { token } = c.req.valid("param");
      if (!(await signups.confirmSignup(db, token))) return linkPage(c, GONE, 404);
      return linkPage(c, onList((await signups.findByConfirmToken(db, token))?.game ?? "the game"));
    })
    .get("/signups/leave/:token", limited, zValidator("param", LeaveParam, invalidLink), async (c) => {
      const person = await signups.findByLeaveToken(db, auth.secret, c.req.valid("param").token);
      if (!person) return linkPage(c, LEFT);
      return linkPage(c, { title: `Leave the ${person.game} test list?`, text: ["We'll delete your email and stop writing to you."], button: "Leave the list" });
    })
    .post("/signups/leave/:token", limited, limitBody(1024), zValidator("param", LeaveParam, invalidLink), async (c) => {
      // Already gone is what they wanted too, so a second press gets the same page.
      await signups.leaveSignup(db, auth.secret, c.req.valid("param").token);
      return linkPage(c, LEFT);
    });
}
