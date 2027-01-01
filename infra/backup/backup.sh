#!/bin/sh
# Daily backups of Postgres and ClickHouse into the S3 bucket Roost already uses.
#
#   s3://$S3_BUCKET/$BACKUP_PREFIX/postgres/roost-<UTC stamp>.sql.gz   (pg_dump, gzip)
#   s3://$S3_BUCKET/$BACKUP_PREFIX/clickhouse/<UTC stamp>/             (BACKUP DATABASE ... TO S3)
#
# Usage (the image's entrypoint):
#   roost-backup                           once a day at BACKUP_HOUR (UTC), forever
#   BACKUP_ONCE=1 roost-backup             one backup now, then exit
#   roost-backup list                      backups in the bucket
#   roost-backup preview-prune <days>      what BACKUP_KEEP_DAYS=<days> would delete; deletes nothing
#   roost-backup restore postgres <stamp>  DROPS the database, then loads that dump
#   roost-backup restore clickhouse <stamp>
# Restores expect the api and worker to be stopped.
#
# BACKUP_KEEP_DAYS deletes backups older than that, but only right after a new one that was checked,
# and never the newest 3 complete ones. Unset or 0 keeps everything. See DEPLOY.md, "Retention".
# Never echo the variables below; they hold passwords and S3 keys.
set -eu
set -o pipefail

: "${PGHOST:?}" "${PGUSER:?}" "${PGPASSWORD:?}" "${PGDATABASE:?}"
: "${CLICKHOUSE_URL:?}" "${CLICKHOUSE_USER:?}" "${CLICKHOUSE_PASSWORD:?}" "${CLICKHOUSE_DB:?}"
: "${S3_ENDPOINT:?}" "${S3_BUCKET:?}" "${S3_ACCESS_KEY:?}" "${S3_SECRET_KEY:?}"
BACKUP_PREFIX="${BACKUP_PREFIX:-backups}"
BACKUP_HOUR="${BACKUP_HOUR:-3}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-0}"
# Complete backups that stay however old they are.
KEEP_NEWEST=3
S3_ENDPOINT="${S3_ENDPOINT%/}"

export AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY" AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY"
export AWS_DEFAULT_REGION="${S3_REGION:-us-east-1}"

log() { echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) backup: $*"; }
s3() { aws --endpoint-url "$S3_ENDPOINT" "$@"; }

backup_postgres() {
  key="$BACKUP_PREFIX/postgres/roost-$1.sql.gz"
  # Dump to a local file first, so a failed pg_dump never leaves a truncated object behind.
  file="${TMPDIR:-/tmp}/roost-$1.sql.gz"
  pg_dump --no-owner --no-privileges | gzip -6 >"$file" || { rm -f "$file"; return 1; }
  s3 s3 cp --only-show-errors "$file" "s3://$S3_BUCKET/$key" || { rm -f "$file"; return 1; }
  dump_size=$(wc -c <"$file" | tr -d ' ')
  if dump_has_data "$file"; then dump_ok=1; else dump_ok=0; fi
  rm -f "$file"
  log "postgres -> $key"
}

# Is this a finished dump of a server someone uses? One that lost its database makes perfectly valid
# dumps of nothing, and those must not push out the real ones.
dump_has_data() {
  gunzip -c "$1" | awk '
    in_users { if ($0 != "\\.") users = 1; in_users = 0 }
    /^COPY public\.users / { in_users = 1 }
    /^-- PostgreSQL database dump complete/ { complete = 1 }
    END { exit !(users && complete) }'
}

backup_clickhouse() {
  dest="$S3_ENDPOINT/$S3_BUCKET/$BACKUP_PREFIX/clickhouse/$1"
  # ClickHouse writes straight to S3 itself, so it must reach S3_ENDPOINT from its own container.
  # The query goes in the body, not the URL, so the keys stay out of access logs.
  printf "BACKUP DATABASE %s TO S3('%s', '%s', '%s')" "$CLICKHOUSE_DB" "$dest" "$S3_ACCESS_KEY" "$S3_SECRET_KEY" | ch_query
  log "clickhouse -> $BACKUP_PREFIX/clickhouse/$1/"
}

run_backup() {
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  s3 s3api head-bucket --bucket "$S3_BUCKET" >/dev/null 2>&1 || s3 s3api create-bucket --bucket "$S3_BUCKET" >/dev/null
  backup_postgres "$stamp"
  backup_clickhouse "$stamp"
  log "done ($stamp)"
  # The new backup is safe by now, so trouble here is logged, not a failed backup.
  prune_after "$stamp" || log "PRUNE FAILED, old backups kept; trying again after the next backup"
}

# --- Pruning. Called from `||`, where `set -e` is off: every step that matters returns by itself.

# YYYYMMDDTHHMMSSZ, the only names ever deleted.
only_stamps() { grep -E '^[0-9]{8}T[0-9]{6}Z$' || true; }
as_number() { echo "$1" | tr -d 'TZ'; }

# The stamp of a moment (epoch seconds). The second form is for BSD date, used when testing on a Mac.
stamp_at() { date -u -d "@$1" +%Y%m%dT%H%M%SZ 2>/dev/null || date -u -r "$1" +%Y%m%dT%H%M%SZ; }

postgres_stamps() {
  keys=$(s3 s3api list-objects-v2 --bucket "$S3_BUCKET" --prefix "$BACKUP_PREFIX/postgres/" --query 'Contents[].Key' --output text) || return 1
  echo "$keys" | tr '\t' '\n' | sed -n "s|^$BACKUP_PREFIX/postgres/roost-\(.*\)\.sql\.gz\$|\1|p" | only_stamps
}

clickhouse_stamps() {
  dirs=$(s3 s3api list-objects-v2 --bucket "$S3_BUCKET" --prefix "$BACKUP_PREFIX/clickhouse/" --delimiter / --query 'CommonPrefixes[].Prefix' --output text) || return 1
  echo "$dirs" | tr '\t' '\n' | sed -n "s|^$BACKUP_PREFIX/clickhouse/\(.*\)/\$|\1|p" | only_stamps
}

# Bytes of one object; fails if it isn't there.
size_of() { s3 s3api head-object --bucket "$S3_BUCKET" --key "$1" --query ContentLength --output text 2>/dev/null; }

# Both halves are there and not empty. ClickHouse writes `.backup`, its table of contents, last.
is_complete() {
  pg_size=$(size_of "$BACKUP_PREFIX/postgres/roost-$1.sql.gz") || return 1
  ch_size=$(size_of "$BACKUP_PREFIX/clickhouse/$1/.backup") || return 1
  [ "${pg_size:-0}" -gt 0 ] && [ "${ch_size:-0}" -gt 0 ]
}

valid_days() { echo "$1" | grep -Eq '^[1-9][0-9]{0,3}$'; }

# Prints the stamps older than $1 days, oldest first, leaving out the newest KEEP_NEWEST complete ones.
prunable() {
  cutoff=$(as_number "$(stamp_at $(($(date -u +%s) - $1 * 86400)))")
  [ -n "$cutoff" ] || return 1
  in_postgres=$(postgres_stamps) || return 1
  in_clickhouse=$(clickhouse_stamps) || return 1
  kept=0
  old=""
  for s in $(printf '%s\n%s\n' "$in_postgres" "$in_clickhouse" | sort -ru); do
    if [ "$kept" -lt "$KEEP_NEWEST" ] && is_complete "$s"; then
      kept=$((kept + 1))
    elif [ "$(as_number "$s")" -lt "$cutoff" ]; then
      old="$s $old"
    fi
  done
  # Without a single complete backup, everything there is might be needed.
  [ "$kept" -gt 0 ] || { log "no complete backup found, so nothing may be deleted" >&2; return 1; }
  for s in $old; do echo "$s"; done
}

prune_after() {
  [ "$BACKUP_KEEP_DAYS" = 0 ] && return 0
  valid_days "$BACKUP_KEEP_DAYS" || { log "BACKUP_KEEP_DAYS must be a whole number of days from 1 to 9999"; return 1; }
  [ "$dump_ok" = 1 ] || { log "the new postgres dump is incomplete or has no users in it"; return 1; }
  stored=$(size_of "$BACKUP_PREFIX/postgres/roost-$1.sql.gz") || { log "the new postgres dump isn't in storage"; return 1; }
  [ "$stored" = "$dump_size" ] || { log "the new postgres dump didn't arrive whole"; return 1; }
  is_complete "$1" || { log "the new clickhouse backup isn't complete"; return 1; }
  old=$(prunable "$BACKUP_KEEP_DAYS") || return 1
  for s in $old; do
    s3 s3 rm --only-show-errors "s3://$S3_BUCKET/$BACKUP_PREFIX/postgres/roost-$s.sql.gz" || return 1
    # The trailing slash matters: only what's inside this backup's own folder.
    s3 s3 rm --recursive --only-show-errors "s3://$S3_BUCKET/$BACKUP_PREFIX/clickhouse/$s/" || return 1
    log "deleted backup $s (older than $BACKUP_KEEP_DAYS days)"
  done
}

preview_prune() {
  valid_days "$1" || { echo "usage: roost-backup preview-prune <days>" >&2; return 2; }
  old=$(prunable "$1") || return 1
  if [ -z "$old" ]; then echo "Nothing is older than $1 days (the newest $KEEP_NEWEST complete backups always stay)."; return 0; fi
  echo "Would be deleted for good after the next good backup:"
  for s in $old; do echo "  $s"; done
}

list_backups() {
  echo "postgres:"
  s3 s3 ls "s3://$S3_BUCKET/$BACKUP_PREFIX/postgres/" || true
  echo "clickhouse:"
  s3 s3 ls "s3://$S3_BUCKET/$BACKUP_PREFIX/clickhouse/" || true
}

restore_postgres() {
  key="$BACKUP_PREFIX/postgres/roost-$1.sql.gz"
  s3 s3api head-object --bucket "$S3_BUCKET" --key "$key" >/dev/null
  # DROP DATABASE can't run inside a transaction, so each statement is its own -c.
  psql -v ON_ERROR_STOP=1 -q -d postgres \
    -c "DROP DATABASE IF EXISTS \"$PGDATABASE\" WITH (FORCE)" -c "CREATE DATABASE \"$PGDATABASE\""
  s3 s3 cp --only-show-errors "s3://$S3_BUCKET/$key" - | gunzip | psql -v ON_ERROR_STOP=1 -q >/dev/null
  log "postgres restored from $key"
}

ch_query() {
  curl -sS --fail-with-body -u "$CLICKHOUSE_USER:$CLICKHOUSE_PASSWORD" --data-binary @- "$CLICKHOUSE_URL/" >/dev/null
}

restore_clickhouse() {
  src="$S3_ENDPOINT/$S3_BUCKET/$BACKUP_PREFIX/clickhouse/$1"
  echo "DROP DATABASE IF EXISTS $CLICKHOUSE_DB SYNC" | ch_query
  printf "RESTORE DATABASE %s FROM S3('%s', '%s', '%s')" "$CLICKHOUSE_DB" "$src" "$S3_ACCESS_KEY" "$S3_SECRET_KEY" | ch_query
  log "clickhouse restored from $BACKUP_PREFIX/clickhouse/$1/"
}

# Seconds from now until the next BACKUP_HOUR:00 UTC.
seconds_until_next_run() {
  now=$(date -u +%s)
  today=$(date -u +%Y-%m-%d)
  next=$(date -u -d "$today $(printf %02d "$BACKUP_HOUR"):00:00" +%s)
  [ "$next" -le "$now" ] && next=$((next + 86400))
  echo $((next - now))
}

case "${1:-}" in
  list) list_backups; exit 0 ;;
  preview-prune) preview_prune "${2:-}"; exit $? ;;
  restore)
    [ $# -eq 3 ] || { echo "usage: roost-backup restore postgres|clickhouse <stamp>" >&2; exit 2; }
    case "$2" in
      postgres) restore_postgres "$3" ;;
      clickhouse) restore_clickhouse "$3" ;;
      *) echo "unknown store: $2" >&2; exit 2 ;;
    esac
    exit 0 ;;
  "") ;;
  *) echo "unknown command: $1" >&2; exit 2 ;;
esac

if [ "${BACKUP_ONCE:-0}" = "1" ]; then
  run_backup
  exit 0
fi

log "scheduled daily at $(printf %02d "$BACKUP_HOUR"):00 UTC"
while true; do
  sleep "$(seconds_until_next_run)"
  # A child process, because `set -e` is ignored inside a function called from `||`.
  # One failed night must not stop the loop; the error is in `docker compose logs backup`.
  BACKUP_ONCE=1 "$0" || log "FAILED, will retry tomorrow"
done
