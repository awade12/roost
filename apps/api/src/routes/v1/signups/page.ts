import type { Context } from "hono";
import { html } from "hono/html";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export type LinkPage = {
  title: string;
  text: string[];
  /** A button that POSTs to this same address. */
  button?: string;
};

const STYLE = `:root{color-scheme:light dark}
body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;background:light-dark(#fff,#0f1011);color:light-dark(#111,#f0f1f3)}
main{max-width:26rem;padding:2rem 1.5rem}
h1{margin:0 0 .75rem;font-size:1.5rem;line-height:1.25;overflow-wrap:anywhere}
p{margin:0 0 .75rem;color:light-dark(#555,#b4b7be)}
button{margin-top:.75rem;padding:.75rem 1.25rem;border:0;border-radius:8px;font:inherit;font-weight:600;cursor:pointer;background:light-dark(#111,#f0f1f3);color:light-dark(#fff,#111)}
button:focus-visible{outline:3px solid #6b8afd;outline-offset:2px}`;

/**
 * A small page with no scripts. It shares the dashboard's origin, so the policy allows nothing but
 * its own style and form; the token in its address must not reach caches, search or other sites.
 */
export function linkPage(c: Context, { title, text, button }: LinkPage, status: ContentfulStatusCode = 200) {
  c.header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  c.header("Cache-Control", "no-store");
  c.header("Referrer-Policy", "no-referrer");
  c.header("X-Robots-Tag", "noindex");
  c.header("X-Content-Type-Options", "nosniff");
  // `html` escapes every value, including game names.
  return c.html(
    html`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><style>${STYLE}</style></head>
<body><main>
<h1>${title}</h1>
${text.map((t) => html`<p>${t}</p>`)}
${button ? html`<form method="post"><button>${button}</button></form>` : ""}
</main></body>
</html>`,
    status,
  );
}
