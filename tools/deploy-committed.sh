#!/usr/bin/env bash
# deploy-committed.sh — put what is COMMITTED on main live, and prove it arrived.
#
# jamesdare.com moved to a Cloudflare Worker on 2026-11-19. A push to main stopped
# deploying that day, but three jobs (live figures, booking availability,
# fandom-flow) went on pushing and logging "published". The homepage numbers sat
# at 11-17 until 12-04. Every publishing job now calls this after its push.
#
# Deploys from a clean temporary worktree of HEAD, never the shared working tree
# (it routinely holds other sessions' unfinished edits). Refuses off main.
# DRY_RUN=1 builds and stops before the deploy. SITE_URL overrides the probe host.
# The proof compares the live files with the ones this build made. Most of those are the committed bytes; the wiki's counts
# go into data/figures.json while the site is built (tools/wiki-count.mjs), so that one is not.
# Exit: 0 live matches HEAD · 1 refused or build/deploy failed · 3 deployed but the live site still differs.
set -uo pipefail
export PATH="$HOME/.local/bin:/opt/homebrew/bin:$PATH"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
SITE="${SITE_URL:-https://www.jamesdare.com}"
# generated files that are served byte for byte (dist/<path> -> /<path>)
PROBES=(data/figures.json data/activity.json data/availability.json data/client-sites.json fandom-flow/app.js)
say() { echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] deploy-committed: $*"; }

branch=$(git -C "$REPO" rev-parse --abbrev-ref HEAD 2>/dev/null)
[ "$branch" = "main" ] || [ -n "${ALLOW_BRANCH:-}" ] || { say "REFUSED: checkout is on '$branch', not main"; exit 1; }
[ -d "$REPO/node_modules" ] || { say "REFUSED: no node_modules in $REPO"; exit 1; }

LOCK="${TMPDIR:-/tmp}/jamesdare-deploy.lock"
# a lock older than 20 minutes belongs to a run that died
[ -d "$LOCK" ] && [ -n "$(find "$LOCK" -maxdepth 0 -mmin +20)" ] && rmdir "$LOCK" 2>/dev/null
for _ in $(seq 1 60); do mkdir "$LOCK" 2>/dev/null && break; sleep 5; done
[ -d "$LOCK" ] || { say "REFUSED: another deploy holds the lock"; exit 1; }
TMP=$(mktemp -d "${TMPDIR:-/tmp}/jd-deploy.XXXXXX")
cleanup() { git -C "$REPO" worktree remove --force "$TMP/wt" >/dev/null 2>&1; rm -rf "$TMP"; rmdir "$LOCK" 2>/dev/null; }
trap cleanup EXIT

SHA=$(git -C "$REPO" rev-parse --short HEAD)
git -C "$REPO" worktree add -q --detach "$TMP/wt" HEAD || { say "FAIL: could not create a worktree"; exit 1; }
ln -s "$REPO/node_modules" "$TMP/wt/node_modules"
# private studio models are not in git (see scripts/cf-deploy.sh)
[ -d "$REPO/public/james-mock" ] && cp -R "$REPO/public/james-mock" "$TMP/wt/public/james-mock"
if [ -n "${DRY_RUN:-}" ]; then
    (cd "$TMP/wt" && npm run -s build) >"$TMP/build.log" 2>&1 || { tail -15 "$TMP/build.log"; say "FAIL: build of $SHA"; exit 1; }
    say "DRY RUN: $SHA builds; nothing deployed"; exit 0
fi
mkdir -p "$TMP/step"
(cd "$TMP/wt" && JD_STEP="$TMP/step" bash scripts/cf-deploy.sh) >"$TMP/deploy.log" 2>&1 || { tail -20 "$TMP/deploy.log"; say "FAIL: deploy of $SHA"; exit 1; }
grep -E 'Current Version ID' "$TMP/deploy.log" | head -1

# Proof: the live bytes equal the bytes built from HEAD.
for p in "${PROBES[@]}"; do [ -s "$TMP/wt/dist/$p" ] || { say "FAIL: the build of $SHA has no $p"; exit 1; }; done
for attempt in $(seq 1 12); do
    stale=()
    for p in "${PROBES[@]}"; do
        want=$(shasum <"$TMP/wt/dist/$p" | cut -d' ' -f1)
        got=$(curl -fsS -m 20 -H 'Cache-Control: no-cache' "$SITE/$p?v=$SHA$attempt" 2>/dev/null | shasum | cut -d' ' -f1)
        [ "$want" = "$got" ] || stale+=("$p")
    done
    [ ${#stale[@]} -eq 0 ] && { say "OK $SHA is live (${#PROBES[@]} files match)"; exit 0; }
    sleep 8
done
say "FAIL: deployed $SHA but the live site still differs: ${stale[*]}"
exit 3
