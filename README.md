# Roost

Self-hosted backend for our games (Expo mobile, custom Rust engine on Steam, web):
analytics, an AI proxy in front of OpenRouter, bug and crash reports, live-ops.

- Design: [SPEC.md](SPEC.md)
- Rules: [CLAUDE.md](CLAUDE.md)
- Changes: [CHANGELOG.md](CHANGELOG.md)

## Local dev

```bash
cp .env.example .env
pnpm install
pnpm db:up        # Postgres, ClickHouse, RustFS (S3) in Docker
pnpm db:migrate   # both databases
pnpm dev          # api :8787, dashboard :5173, worker
```

Sign in at http://localhost:5173 with any email. The code arrives in Mailpit:
http://localhost:8025. Who may create accounts is set by `SIGNUP_ALLOWLIST` in `.env`.

## Checks

```bash
pnpm check        # structure, lint, typecheck, tests
```

## SDKs, served by Roost

Games install the SDKs from your Roost server, so there's no npm or crates.io account to set up,
and nothing is public.
`pnpm build:sdks` packages them into `dist/sdk` (the API image does this at build time), and
`GET /sdk` shows the install lines:

Downloads need a Roost key; use a client key (it ships in games anyway), never a server key.

```bash
npm install "https://roost.example.com/sdk/js/latest.tgz?key=rk_client_…"   # Expo, web (also pnpm / yarn)
```

```toml
# .cargo/config.toml in the game repo
[registries.roost]
index = "sparse+https://roost.example.com/sdk/cargo/"
credential-provider = ["cargo:token"]

# Cargo.toml
roost-sdk = { version = "0.2", registry = "roost" }
```

```bash
cargo login --registry roost rk_client_…      # once per machine; CI sets CARGO_REGISTRIES_ROOST_TOKEN
```

Each game's **Set up in your game** dialog (or `pnpm roost init`) writes a `ROOST.md` with these
lines filled in, for a coding agent to follow.

## Manage a game from code

Everything you can set up in the dashboard for a game you can also keep in its repo. Use a
**server key** (`rk_server_…`, made under Settings → Games and keys); it never ships in a build.

```jsonc
// roost.config.json (or roost.config.ts exporting `config`)
{
  "templates": {
    "npc_greeting": { "model": "anthropic/claude-haiku-4.5", "userTemplate": "Greet {{name}} in one line." }
  },
  "flags": {
    "new_shop": { "type": "boolean", "value": false, "rollout": { "percent": 10, "value": true } }
  },
  "aiLimits": { "monthlyCapCents": 5000, "playerDailyTokens": 20000, "playerPerMinute": 10 }
}
```

```bash
export ROOST_ENDPOINT=https://roost.example.com ROOST_KEY=rk_server_…
pnpm roost pull                       # current config → roost.config.json
pnpm roost push --dry-run             # what would change
pnpm roost push --prune               # apply, and remove what's no longer in the file
```

Templates belong to the game; flags to the environment of the key you use (run `push` once
per environment). The same server key works with the HTTP API directly:

- `PUT /v1/manage/config`, `GET /v1/manage/config`, and per item: `PUT|DELETE /v1/manage/templates/:name`,
  `PUT|DELETE /v1/manage/flags/:key`, `PUT /v1/manage/ai-limits`, `GET|PUT /v1/manage/settings`
- `GET /v1/query/events`, `/v1/query/events/series`, `/v1/query/overview`, `/v1/query/retention`,
  `/v1/query/players/:playerId`, `/v1/query/issues`
- `POST /v1/ai/complete`: any prompt and model for your own servers and tools (counted against
  the game's AI limits). Games use templates through `/v1/ai/run`, which can take conversation
  history, per-call options within the template's bounds, and `stream: true`.
- `PUT /v1/debug-files/breakpad` and `/v1/debug-files/sourcemaps` (`pnpm upload:debug-files`)

## Test sign-ups from a website

Any game's website can collect people who want to test the game. Each game environment has its own
list, under **Sign-ups** in the dashboard. Use that environment's **client key** (it's fine in a public page):

```js
const res = await fetch("https://roost.example.com/v1/signups", {
  method: "POST",
  headers: { "content-type": "application/json", "x-roost-key": "rk_client_…" },
  body: JSON.stringify({
    email: "you@example.com",
    phone: "iphone", // or "android"; leave it out if the game isn't on phones
    otherGames: false, // true only if they ticked a separate box to hear about your other games
    website: "", // the value of a hidden field, see below
  }),
});
```

| Answer | Means | Tell the person |
| --- | --- | --- |
| `202` `{"received":1}` | Accepted. The same whether or not they were already on the list | Check your inbox to confirm |
| `400` | The email or another field isn't valid | Check your email address |
| `429` | Too many tries from this connection | Try again in a few minutes |
| `401`, `403`, `413`, `500`, `503` | Wrong key, game paused, too large, or a server problem | Try again later |

Errors look like `{"error":{"code","message"}}`. People are only on the list once they open the emailed
link and press the button, so say "check your inbox", not "you're on the list".

Add a text field named `website` that people can't see (off screen, `tabindex="-1"`, `autocomplete="off"`,
`aria-hidden="true"` on its wrapper) and send its value. Bots fill it in, and those sign-ups are dropped.

Sign-ups nobody confirms are deleted after 7 days. Every email has a link to leave the list, which
deletes the person. Emails come from `EMAIL_FROM`, and their links use `DASHBOARD_URL`.

## Agents (MCP)

Roost is an [MCP](https://modelcontextprotocol.io) server at `/mcp`, so Claude Code, Claude Desktop or any
MCP client can read your game's issues, reports and analytics and make small changes. It uses a
**server key**, and everything is scoped to that key's environment.

```bash
claude mcp add --transport http roost https://roost.example.com/mcp \
  --header "Authorization: Bearer rk_server_…"
```

Other clients: Streamable HTTP at `https://roost.example.com/mcp`, header `Authorization: Bearer <server key>`
(`X-Roost-Key` works too). Add one entry per environment you want an agent to see.

| Tool | Does |
| --- | --- |
| `get_overview` | Daily players, new players, events, D1 retention, top events |
| `list_issues`, `get_issue` | Crash/error groups; one issue's stack trace, breadcrumbs, platforms, builds |
| `list_reports`, `get_report` | Player bug reports (the player's email is never returned) |
| `query_events`, `get_retention`, `get_player` | Raw events with filters, retention cohorts, one player's history |
| `list_flags`, `get_ai_usage` | Flags and config values; AI spend, cap and per-template cost |
| `set_issue_status`, `set_report_status`, `set_flag_value` | Resolve/ignore/reopen, close/reopen, change a flag's default |

Writes show up in the dashboard; issue changes are labelled "An agent (MCP)". The key's
per-minute limit applies, and revoking the key cuts the agent off within 30 seconds.

## Contributing and security

- How to set up, the repo rules and how to send a change: [CONTRIBUTING.md](CONTRIBUTING.md)
- Found a vulnerability? Report it privately: [SECURITY.md](SECURITY.md)

## License

- **Server, dashboard, worker and everything else** in this repo:
  [FSL-1.1-ALv2](LICENSE) (Functional Source License). Use it, change it and self-host it for
  your own games; just don't offer it as a competing commercial product. Each version becomes
  [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) two years after its release.
- **SDKs** (`packages/sdk-js`, `sdks/rust`): [MIT](packages/sdk-js/LICENSE), so you can ship
  them in closed-source games.
