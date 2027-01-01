import { z } from "zod";

/** Add to this list, never remove from it: websites already send these. */
export const SIGNUP_PHONES = ["iphone", "android"] as const;

/** POST /v1/signups: someone asking on a game's website to join its test. */
export const SignupBodySchema = z.object({
  email: z.string().trim().max(254).pipe(z.email()),
  /** Left out by games that aren't on phones. */
  phone: z.enum(SIGNUP_PHONES).optional(),
  /** They also agreed to hear about the studio's other games. Its own opt-in, so never assumed. */
  otherGames: z.boolean().default(false),
  /** A trap for bots: a field people can't see. Anything in it and the sign-up is dropped. */
  website: z.string().max(500).optional(),
});

/** The answer never says whether the email was already on the list. */
export const SignupAnswerSchema = z.object({ received: z.literal(1) });

export type SignupBody = z.infer<typeof SignupBodySchema>;
export type SignupAnswer = z.infer<typeof SignupAnswerSchema>;
