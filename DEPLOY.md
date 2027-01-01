# Deploy Roost on one server

This runs the whole stack on one VPS with Docker Compose: Postgres, ClickHouse, RustFS
(S3-compatible storage), the API, the worker, a daily backup job, and Caddy serving the
dashboard and API on one HTTPS domain. Everything is in `infra/docker-compose.yml`.

## Requirements

- A Linux VPS with Docker Engine and the Compose plugin (`docker compose version`).
  4 GB RAM is a comfortable minimum (ClickHouse wants about 2 GB); 2 vCPU; disk for your
  events plus a few GB. Building the images needs about 6 GB free and takes a while the first
  time (two Rust builds: the SDKs and `minidump-stackwalk`).
- A domain or subdomain, say `roost.example.com`, with an `A` (and `AAAA` if you have IPv6)
  record pointing at the server.
- Ports 80 and 443 open to the internet. Caddy needs both to get and renew the certificate.
  Nothing else should be exposed: Postgres, ClickHouse, RustFS and the API have no published ports.
- An email sender for sign-in codes: a [Resend](https://resend.com) API key with a verified
  domain, or any SMTP server.
- Optional: an [OpenRouter](https://openrouter.ai) key for the AI proxy.

## 1. Get the code and configure it

```bash
git clone <your Roost repo> roost && cd roost
cp .env.example .env
```

Edit `.env`. Lines marked `[deploy]` in the file need real values:

| Variable | What to put |
| --- | --- |
| `ROOST_DOMAIN` | `roost.example.com` (no scheme). Caddy gets the certificate for it. |
| `DASHBOARD_URL` | `https://roost.example.com`. Used in emails, alerts and Linear links. Test sign-ups need it. |
| `AUTH_SECRET` | `openssl rand -hex 32`. Shared by API and worker. Keep it: saved alert webhook URLs and Linear keys are encrypted with it. |
| `POSTGRES_PASSWORD` | `openssl rand -hex 24` (hex, because it goes into a connection URL). |
| `CLICKHOUSE_PASSWORD` | `openssl rand -hex 24`. |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | Bundled RustFS: `S3_ENDPOINT=http://s3:9000`, `S3_BUCKET=roost`, and long random keys (`openssl rand -hex 16` / `openssl rand -hex 32`); they create the RustFS account. External S3 (AWS, R2, B2…): its endpoint, bucket and keys, plus `S3_REGION` if it cares. |
| `EMAIL_PROVIDER` | `resend` (set `RESEND_API_KEY`) or `smtp` (set `SMTP_URL=smtp://user:pass@host:587`). |
| `EMAIL_FROM` | `"Roost <roost@example.com>"`, an address your provider lets you send from. |
| `SIGNUP_ALLOWLIST` | Who may create an account: `you@example.com`, `@yourstudio.com`, or a comma list. **Don't leave `*`** on a public server: anyone could sign up. |
| `OPENROUTER_API_KEY` | Optional. Without it the AI endpoints answer 503. |

You don't need to touch `DATABASE_URL`, `CLICKHOUSE_URL`, `CLICKHOUSE_DB`, `NODE_ENV` or
`PORT`: compose points the containers at the bundled services and sets production mode.
`.env` holds secrets: `chmod 600 .env`, and never commit it.

## 2. Start it

Every compose command below runs from the repo root and passes `.env` twice over: as
`--env-file` (for the `${…}` values in the compose file) and through `env_file` (for the apps).
An alias saves typing:

```bash
alias roost='docker compose --env-file .env -f infra/docker-compose.yml'
roost up -d --build
roost ps
roost logs -f api
```

On start the API applies any pending Postgres and ClickHouse migrations, logs
`migrations applied`, then `roost api listening`. Its health check passes after that, and only
then does the worker start. Caddy fetches the certificate on the first request; give it a
minute. `https://roost.example.com/health` should answer `{"ok":true}`.

## 3. First sign-in

1. Open `https://roost.example.com` and enter an email that `SIGNUP_ALLOWLIST` allows.
2. Enter the 6-digit code from the email. No email? See Troubleshooting.
3. Name your studio. You're its owner.
4. Settings → **Games and keys**: create a game. Each game gets environments and keys:
   **client keys** (`rk_client_…`) go in game builds; **server keys** (`rk_server_…`) are
   for CI and tools only and never ship.
5. Invite teammates from the Members page; an invite works even if the allowlist wouldn't let
   them sign up. Once you're set up you can tighten `SIGNUP_ALLOWLIST` (or empty it) and run
   `roost up -d` again.

## 4. Point the SDKs at it

The endpoint is your domain, `https://roost.example.com`. The server hosts the SDKs itself;
`https://roost.example.com/sdk` lists versions and install lines. In short:

```bash
# Expo / web
npm install "https://roost.example.com/sdk/js/latest.tgz?key=rk_client_…"
```

```toml
# Rust: .cargo/config.toml in the game repo
[registries.roost]
index = "sparse+https://roost.example.com/sdk/cargo/"
credential-provider = ["cargo:token"]
```

Then `cargo login --registry roost rk_client_…` and `roost-sdk = { version = "…", registry = "roost" }`.
In the dashboard, a game's **Set up in your game** dialog writes a `ROOST.md` with the endpoint,
key and start-up code filled in. Tools that use a server key read `ROOST_ENDPOINT` and `ROOST_KEY`.

## 5. Upgrading

```bash
infra/deploy.sh            # latest main
infra/deploy.sh 1a2b3c4    # or a specific commit
```

The script fetches the commit, builds the new images while the old containers keep serving,
takes a backup (migrations can't be undone), swaps the containers and waits until they're
healthy. If the build or the health check fails, it goes back to the previous commit. Each run is
logged to `roost-deploys.log` next to the checkout. If you use extra compose files (for example
behind a proxy), list them in `.env` so the script uses them too:
`COMPOSE_FILE=infra/docker-compose.yml:infra/docker-compose.behind-proxy.yml`.

By hand it is `git pull` and `roost up -d --build`, without the backup and the rollback.

Migrations run by themselves when the new API starts. They're append-only, and a Postgres
advisory lock makes sure only one process applies them at a time. Read `CHANGELOG.md` first for
anything marked **BREAKING**. To apply migrations yourself instead, set `MIGRATE_ON_START=false`
and run `pnpm db:migrate` from a checkout that can reach the databases.

`infra/deploy.sh` removes old images; by hand, `docker image prune` now and then.

## 6. Backups

The `backup` service runs once a day at `BACKUP_HOUR` (UTC, default 3) and writes to the
same bucket as everything else:

- `s3://$S3_BUCKET/$BACKUP_PREFIX/postgres/roost-<stamp>.sql.gz`: a `pg_dump` (gzip).
- `s3://$S3_BUCKET/$BACKUP_PREFIX/clickhouse/<stamp>/`: ClickHouse's native
  `BACKUP DATABASE roost TO S3(…)`. ClickHouse uploads it itself, so `S3_ENDPOINT` must be
  reachable from the ClickHouse container (`http://s3:9000` is).

`<stamp>` looks like `20261117T030000Z`. `BACKUP_PREFIX` defaults to `backups`.

**The bundled RustFS lives on the same disk as the databases.** That protects against mistakes,
not against losing the server. For real backups use an external bucket (set the `S3_*`
variables to it, so attachments go there too), or copy the prefix off the box regularly, for
example with `rclone sync`.

Run one now and check it:

```bash
roost run --rm -e BACKUP_ONCE=1 backup
roost run --rm backup list
roost logs backup            # the nightly runs; a failed night logs FAILED and retries tomorrow
```

### Retention

By default every backup is kept. To delete old ones, first see what would go (this deletes nothing):

```bash
roost run --rm backup preview-prune 30
```

Then set `BACKUP_KEEP_DAYS=30` and run `roost up -d`. On Coolify, run `roost-backup preview-prune 30`
in the `backup` container's terminal, then add the variable and redeploy. Old backups go after the
next nightly backup, and only if that one is complete and its Postgres dump has data in it. The
newest 3 complete backups always stay, and nothing outside Roost's own backup names under
`BACKUP_PREFIX` is touched. If deleting fails, the log says `PRUNE FAILED` and the next night tries
again. Don't also set an S3 lifecycle rule on the prefix: it doesn't check that newer backups work.

**How long player data really lasts.** With a game set to 90 days (dashboard, Settings → Games and keys) and
`BACKUP_KEEP_DAYS=30`:

| Where | Longest |
|---|---|
| Live databases and files | 90 days. The clean-up starts a day early and runs every 6 hours |
| Backups | 31 more days: 30, plus up to a day until the next nightly backup |
| **In total** | **about 121 days** |

That holds while the worker and the nightly backup run. If either keeps failing, data stays longer,
so look into `some old player data could not be removed` (worker) and `FAILED` (backup) in the logs. Someone who leaves
a sign-up list is gone from the live database at once, and from backups within 31 days.

Roost can't delete copies it doesn't make: server snapshots, `rclone` copies, older versions in a
bucket with versioning on, and alerts already sent to Discord, Slack, Linear or email. Keep those
no longer than your privacy page promises.

**ClickHouse's own logs.** Before this version ClickHouse also logged the text of every query, player
ids included, with no expiry. New ones aren't logged. Clear the old ones once after upgrading; this
can't be undone, and removes only ClickHouse's diagnostics, not Roost's data. See which tables exist:

```bash
roost exec clickhouse sh -c 'clickhouse-client -u "$CLICKHOUSE_USER" --password "$CLICKHOUSE_PASSWORD" -q "SHOW TABLES FROM system"' | grep -E '^(query|text)_log'
```

Then, for `query_log`, `text_log` and any numbered copy such as `query_log_0`:

```bash
roost exec clickhouse sh -c 'clickhouse-client -u "$CLICKHOUSE_USER" --password "$CLICKHOUSE_PASSWORD" -q "TRUNCATE TABLE IF EXISTS system.query_log"'
```

A query that fails is still written to the server's log file, which is emptied when the container is
recreated.

### Restore

Restoring replaces the current data. Stop the apps first so nothing writes meanwhile:

```bash
roost stop api worker
roost run --rm backup list                                  # pick a <stamp>
roost run --rm backup restore postgres 20261117T030000Z     # drops and recreates the roost database
roost run --rm backup restore clickhouse 20261117T030000Z   # drops roost, then RESTORE DATABASE … FROM S3
roost up -d
```

The Postgres and ClickHouse stamps of one run match; restore both from the same night so issues
and their events line up. The restore checks that the dump exists before dropping anything.
On a new server: set up `.env` with the **same** `AUTH_SECRET` and `S3_*` values,
`roost up -d postgres clickhouse s3`, then the restore commands above, then `roost up -d`.

**A restore brings back what was deleted since that backup**, people included. Afterwards:

1. Check each game's player data setting. It goes back to what it was that night, which may be
   "Forever". Set it again if so.
2. The next clean-up (within 6 hours) removes old player data again. Nothing to do.
3. People who left a sign-up list after that backup are on it again. Delete them before emailing
   anyone. If the old database still works, download the list as CSV before restoring, so you can
   compare.
4. Anyone you deleted by hand on request has to be deleted again.

## Automatic deploys

`.github/workflows/deploy.yml` runs `infra/deploy.sh` on the server whenever CI passes on `main`,
and from the Actions tab (Deploy → Run workflow) for any commit on `main`. It skips itself until
it is set up, so forks never deploy anywhere.

1. On your computer, make a key only for CI: `ssh-keygen -t ed25519 -N "" -C roost-ci -f roost-ci`.
2. On the server, let that key run the deploy script and nothing else. Add one line to the deploy
   user's `~/.ssh/authorized_keys`:

   ```
   command="/home/roost/roost/infra/deploy.sh",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 AAAA… roost-ci
   ```

3. In the GitHub repository, add the private key as a secret and the server as variables:

   ```bash
   gh secret set DEPLOY_SSH_KEY < roost-ci
   gh variable set DEPLOY_HOST --body "203.0.113.10"
   gh variable set DEPLOY_USER --body "roost"
   gh variable set DEPLOY_KNOWN_HOSTS --body "$(ssh-keyscan -t ed25519 203.0.113.10 2>/dev/null)"
   ```

   Then delete the local `roost-ci` files.
4. Optional: require an approval for each deploy in Settings → Environments → `production` →
   Required reviewers.

A new API takes a few seconds to start; meanwhile Caddy holds requests for up to 5 seconds
instead of failing them. Run two API replicas if even that matters.

## Behind an existing reverse proxy

If the server already runs Caddy, nginx or Traefik on ports 80 and 443 for other sites, keep it
and add `infra/docker-compose.behind-proxy.yml` to every compose command (or to the `roost` alias):

```bash
docker compose --env-file .env -f infra/docker-compose.yml -f infra/docker-compose.behind-proxy.yml up -d --build
```

Roost's own Caddy then serves plain HTTP on `127.0.0.1:8790` only (`ROOST_HTTP_PORT` changes it),
and trusts `X-Forwarded-For` from private addresses, so rate limits still see each player's IP.
Point your proxy's site at it, for example in a host Caddyfile:

```
roost.example.com {
	reverse_proxy 127.0.0.1:8790
}
```

Your proxy must set `X-Forwarded-For` to the client address (Caddy and Traefik do by default; for
nginx add `proxy_set_header X-Forwarded-For $remote_addr;`) and allow large bodies (crash dumps and
debug files: `client_max_body_size 200m;` in nginx). Behind Cloudflare, use **DNS only** for this
record, or the IP every request carries is Cloudflare's.

## On Coolify

`infra/docker-compose.coolify.yml` runs the same stack as one Coolify application. Coolify's proxy
handles ports 80 and 443 and the certificate.

1. Create an application from this repository with the **Docker Compose** build pack, base directory
   `/` and compose location `/infra/docker-compose.coolify.yml`.
2. Add the environment variables from the table in step 1 above. `ROOST_DOMAIN` isn't used, and
   `S3_ENDPOINT` defaults to the bundled RustFS. Compose refuses to start if a required one is missing.
3. Give the `caddy` service your domain, `https://roost.example.com`. No other service needs one.
4. Deploy. `https://roost.example.com/health` should answer `{"ok":true}`.

`infra/deploy.sh`, with its pre-deploy backup and rollback, isn't used here: Coolify deploys. Take a
backup yourself before an upgrade that adds migrations.

**Automatic deploys.** Choose your GitHub App as the application's Git source and leave auto-deploy on:
Coolify then deploys every push to `main`. If you switched an existing application to the GitHub App,
deploy it once by hand so Coolify links it to the repository.

- Coolify doesn't wait for CI, so merge only when the pull request's checks pass.
- Each deploy recreates the containers, databases included, so Roost is briefly away.
- Keep preview deployments off on a public repository: they run a pull request's code with your secrets.
- Leave `deploy.yml` off (no `DEPLOY_HOST` variable), or it deploys to your old server too.

**Moving a live server to Coolify.** Use the same `AUTH_SECRET`, and set `WORKER_REPLICAS=0` and
`BACKUP_REPLICAS=0` while both copies run, so alerts aren't sent twice. Once the old server is
stopped and the final data is restored, remove those two variables and redeploy.

## Scaling notes

- **API replicas** can scale: `roost up -d --scale api=2`. Caddy finds every `api` container and
  spreads requests across them. Rate limits (sign-in codes, invites, per-key requests) are counted
  in Postgres, so all replicas share them, and startup migrations take a lock. Each replica caches
  key lookups for 30 seconds, so a revoked key can keep working that long.
- **Workers** can scale: `roost up -d --scale worker=2`. Jobs and the symbolication queue are
  shared through Postgres.
- **ClickHouse** holds the high-volume data (events, AI calls, crashes). It compresses events
  well (often 10x or more), so disk grows slowly, but memory matters: give it 2 GB or more, and
  more for big explorer queries over months of data. Watch disk with
  `roost exec clickhouse sh -c 'clickhouse-client -u "$CLICKHOUSE_USER" --password "$CLICKHOUSE_PASSWORD" -d roost -q "SELECT table, formatReadableSize(sum(bytes_on_disk)) FROM system.parts WHERE active AND database = currentDatabase() GROUP BY table"'`.
- **Postgres** stays small: accounts, games, keys, issues, reports, config.
- When one box isn't enough, the next step is managed Postgres, ClickHouse and S3: point
  `S3_*` at the new bucket and change the URLs in the `x-app-env` block of
  `infra/docker-compose.yml`.

## Troubleshooting

- **`required variable … is missing a value`**: compose didn't get `.env`. Run from the repo
  root with `--env-file .env` (the alias above does).
- **The API restarts in a loop**: `roost logs api`. `Invalid environment: X, Y` names the
  missing or malformed variables. A migration error stops startup on purpose; fix the cause
  and restart, or restore a backup.
- **No certificate / browser warning**: DNS must point at this server and ports 80 and 443 must
  be open. `roost logs caddy` shows the ACME errors. Let's Encrypt rate-limits repeated failures,
  so fix DNS before retrying many times.
- **No sign-in email**: `roost logs api` for mailer errors. Check `EMAIL_FROM` is allowed by your
  provider (a verified domain on Resend) and that the VPS host doesn't block outbound SMTP (many
  block port 25; use 587 or Resend). Sign-in codes are never logged.
- **A new person never gets a code**: Roost silently sends nothing to addresses that have no
  account, no invite and aren't in `SIGNUP_ALLOWLIST` (so it can't be used to probe who has an
  account). Invite them from the Members page, or add them to the allowlist and `roost up -d`.
- **Attachments or crash dumps fail**: `roost logs api` shows `attachment bucket not ready`
  when S3 is unreachable. With the bundled RustFS, `S3_ENDPOINT` must be `http://s3:9000`, not
  `localhost`.
- **Native crashes stay unsymbolicated**: upload symbols (`pnpm upload:debug-files`); the worker
  logs symbolication errors.
- **Backup fails**: `roost logs backup`. Run `roost run --rm -e BACKUP_ONCE=1 backup` to see the
  error right away. Most often the S3 keys or endpoint are wrong, or ClickHouse can't reach
  `S3_ENDPOINT`.
- **Alert webhooks or Linear stop working after a redeploy**: `AUTH_SECRET` changed. Keep it the same
  across deploys and restores.
- **Port 80/443 already in use**: another web server is running; stop it or put Roost behind it
  and drop the `caddy` service.
