#!/usr/bin/env bash
# FunCampings updater. Installed by deploy/install.sh as /usr/local/sbin/funcampings-update
# and run as root, either by hand or by systemd when the admin requests an update.
#
#   funcampings-update                 update if the branch has new commits
#   funcampings-update --force         rebuild and redeploy even if nothing changed
#   funcampings-update --from-request  (systemd) handle a request from the admin
#
# Each version is built in its own folder under releases/ while the site keeps running.
# Only after a successful build and database migration does `current` switch over and
# the service restart. If the new version does not answer, it switches back.

set -Eeuo pipefail

# shellcheck source=/dev/null
. /etc/funcampings/update.conf
KEEP_RELEASES=3
STATUS_FILE=$UPDATE_DIR/status.json
LOG_FILE=$UPDATE_DIR/update.log
RELEASES=$BASE_DIR/releases
CURRENT=$BASE_DIR/current

FORCE=0
for arg in "$@"; do
  case $arg in
    --force) FORCE=1 ;;
    --from-request) rm -f "$REQUEST_FILE" ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done

[[ $EUID -eq 0 ]] || { echo "Run as root." >&2; exit 1; }

exec 9>/run/funcampings-update.lock
flock -n 9 || { echo "An update is already running." >&2; exit 0; }

install -d -o root -g "$APP_USER" -m 0750 "$UPDATE_DIR"
: > "$LOG_FILE"
chown root:"$APP_USER" "$LOG_FILE"
chmod 0640 "$LOG_FILE"
exec > >(tee -a "$LOG_FILE") 2>&1

STARTED=$(date -Is)
FROM=$(cat "$CURRENT/REVISION" 2>/dev/null || echo none)
TO=""

STEP="Starting"
status() { # state message
  local tmp
  tmp=$(mktemp "$UPDATE_DIR/.status.XXXXXX")
  printf '{"state":"%s","message":"%s","from":"%s","to":"%s","startedAt":"%s","updatedAt":"%s"}\n' \
    "$1" "${2//\"/\'}" "$FROM" "$TO" "$STARTED" "$(date -Is)" > "$tmp"
  chown root:"$APP_USER" "$tmp"
  chmod 0640 "$tmp"
  mv -f "$tmp" "$STATUS_FILE"
}
as_app() { runuser -u "$APP_USER" -- bash -c "set -a; . '$ENV_FILE'; set +a; $1"; }
fail() { echo "!! $1"; status failed "$1"; exit 1; }
trap 'fail "Failed while: $STEP. The site keeps running the installed version. See the update log."' ERR
step() { STEP=$1; echo "-- $1"; status running "$1"; }

echo "== FunCampings update started $STARTED"
step "Checking for updates"

as_app "git -C '$REPO_DIR' fetch --quiet origin '$BRANCH'"
TO=$(as_app "git -C '$REPO_DIR' rev-parse 'origin/$BRANCH'")
echo "Installed: $FROM"
echo "Available: $TO ($BRANCH)"

if [[ $FROM == "$TO" && $FORCE == 0 ]]; then
  echo "Already up to date."
  status up_to_date "Already up to date"
  exit 0
fi

NEW=$RELEASES/$TO
BUILD=$RELEASES/.build-$TO
step "Preparing version ${TO:0:7}"
rm -rf "$RELEASES"/.build-*
as_app "mkdir -p '$BUILD' && git -C '$REPO_DIR' archive '$TO' | tar -x -C '$BUILD' && echo '$TO' > '$BUILD/REVISION'"

step "Installing dependencies"
as_app "cd '$BUILD' && npm ci --include=dev --no-audit --no-fund"

# Migrate before building: pages are pre-rendered from the database during the build.
# Migrations must stay backwards compatible, because the running version keeps
# serving until the switch (and after a rollback).
if [[ -d $BUILD/drizzle ]]; then
  step "Updating the database"
  as_app "cd '$BUILD' && npm run db:migrate"
fi

step "Building the site"
as_app "cd '$BUILD' && npm run build"

step "Switching to the new version"
PREVIOUS=$(readlink -f "$CURRENT" 2>/dev/null || true)
rm -rf "$NEW"
as_app "mv '$BUILD' '$NEW' && ln -sfn '$NEW' '$CURRENT.tmp' && mv -T '$CURRENT.tmp' '$CURRENT'"
systemctl restart funcampings 9>&-

healthy=0
for _ in $(seq 1 30); do
  if curl -fs -o /dev/null "http://127.0.0.1:$APP_PORT/"; then healthy=1; break; fi
  sleep 2
done

if [[ $healthy == 0 ]]; then
  echo "!! New version did not respond."
  if [[ -n $PREVIOUS && -d $PREVIOUS && $PREVIOUS != "$NEW" ]]; then
    echo "Rolling back to $PREVIOUS"
    as_app "ln -sfn '$PREVIOUS' '$CURRENT.tmp' && mv -T '$CURRENT.tmp' '$CURRENT'"
    systemctl restart funcampings 9>&-
    trap - ERR
    status failed "New version did not start; rolled back to ${FROM:0:7}. Database changes from the new version stay in place."
    exit 1
  fi
  fail "New version did not start and there is no earlier version to roll back to."
fi

# Keep the newest few releases for rollback.
mapfile -t old < <(find "$RELEASES" -mindepth 1 -maxdepth 1 -type d ! -name '.build-*' -printf '%T@ %p\n' | sort -rn | tail -n +$((KEEP_RELEASES + 1)) | cut -d' ' -f2-)
for dir in "${old[@]}"; do
  [[ $dir == "$NEW" || $dir == "$PREVIOUS" ]] || rm -rf "$dir"
done

trap - ERR
echo "== Updated to $TO"
status updated "Updated to ${TO:0:7}"
