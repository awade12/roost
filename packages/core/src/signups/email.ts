import type { EmailMessage } from "../email/index.ts";
import { CONFIRM_TTL_MS, UNCONFIRMED_KEEP_MS } from "./join.ts";

const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const days = (ms: number) => Math.round(ms / (24 * 60 * 60 * 1000));

type Body = { intro: string; button?: { label: string; link: string }; note: string; leave: string };

function render({ intro, button, note, leave }: Body): Pick<EmailMessage, "text" | "html"> {
  const action = button && `<p style="margin:20px 0"><a href="${escape(button.link)}" style="background:#111;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">${escape(button.label)}</a></p>\n`;
  return {
    text: [intro, button && `${button.label}: ${button.link}`, note, `Leave the list: ${leave}`].filter(Boolean).join("\n\n"),
    html: `<div style="font-family:system-ui,sans-serif;max-width:420px">
<p>${escape(intro)}</p>
${action ?? ""}<p style="color:#666">${escape(note)}</p>
<p style="color:#666"><a href="${escape(leave)}" style="color:#666">Leave the list</a></p>
</div>`,
  };
}

export function confirmEmail(to: string, game: string, links: { confirm: string; leave: string }): EmailMessage {
  return {
    to,
    subject: `Confirm your place on the ${game} test list`,
    ...render({
      intro: `You asked to join the ${game} test. Confirm your email and you're on the list.`,
      button: { label: "Confirm my email", link: links.confirm },
      note: `The link works for ${days(CONFIRM_TTL_MS)} days. If you didn't ask for this, ignore this email and we'll delete your address after ${days(UNCONFIRMED_KEEP_MS)} days.`,
      leave: links.leave,
    }),
  };
}

/** Someone already on the list signed up again. Only their inbox learns that they were on it. */
export function alreadyInEmail(to: string, game: string, links: { leave: string }): EmailMessage {
  return {
    to,
    subject: `You're already on the ${game} test list`,
    ...render({
      intro: `You're already on the ${game} test list, so there's nothing else to do. We'll email you when it's your turn.`,
      note: "If you didn't just sign up again, you can ignore this email.",
      leave: links.leave,
    }),
  };
}
