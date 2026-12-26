#!/bin/bash
# publish-live-data.sh — regenerate the homepage's generated data and PUBLISH it.
#
# Run daily by com.daredev.jamesdare-data-publish (09:40 local).
#
# WHY: on 2026-10-31 the live site showed 127 stars, PyPI v0.26.0 and Bodies In
# Boxes counts "12 DAYS OLD". Two separate faults:
#   1. Nothing committed the generated files. tools/build-figures.mjs ran (from
#      system-snapshot.sh) and wrote public/data/figures.json into the working
#      tree, where it sat for a week while Vercel kept serving the committed copy.
#      A fresh file on disk is not a deploy.
#   2. The generator had refused every run since 2026-10-23, because the BIB
#      launch-week uptime probe kept logging "past" and bib-panel.py read that as
#      a fault. (Probe unloaded 2026-10-31; see the 4.62.1 changelog.)
# Fault 1 is this script's job. Fault 2 is why it fails LOUD: a refusing
# generator now pages #alerts the same day instead of freezing the page quietly.
#
# Gates:
#   - refuses off main (a commit on another branch deploys nothing);
#   - pushed is not live (since the 11-19 Cloudflare move a push deploys nothing):
#     tools/deploy-committed.sh deploys HEAD and fails unless the live bytes match;
#   - refuses when either generator refuses (they never write a partial file);
#   - refuses when the page reads a figure the new file does not carry
#     (tests/monitor.test.js + tests/bib-gate.test.js);
#   - publishes only when a VALUE changed, or the published activity feed is
#     older than 30h (the page labels it stale at 36h). generatedAt alone moves
#     on every run and must not cost a Vercel deploy (Hobby: 100/day, account-wide);
#   - commits ONLY the generated paths: this working tree routinely holds other
#     sessions' uncommitted work.
#   - the numbers go live FIRST and the agent run is filmed after (4.115.0). Filmed first, it checked
#     yesterday's page against this morning's GitHub, and the site showed a film that said its own star
#     count was wrong.
# DRY_RUN=1 does everything except commit, push and film. SKIP_FILM=1 refreshes the numbers without filming.
set -uo pipefail

REPO="/Users/t./Projects/products/jamesdare.com"
LOG="/Users/t./Library/Logs/passion-cron/jamesdare-data.log"
PATHS=(public/data/figures.json public/data/passion-state.json public/data/client-sites.json public/data/activity.json public/data/stations.json data/system-snapshot.json)
# The filmed agent run (tools/record-agent-feed.sh). Published alongside, never required.
FEED=(public/assets/system/monitor/feed-agent.mp4 public/assets/system/monitor/feed-agent.jpg public/data/agent-feed.json)
mkdir -p "$(dirname "$LOG")"
log() { echo "[$(date -u '+%Y-%m-%dT%H:%M:%SZ')] $*" | tee -a "$LOG"; }
. "$HOME/Projects/passion/utilities/passion-cron/lib/notify.sh" 2>/dev/null
fail() {
    log "FAIL: $*"
    command -v notify_discord >/dev/null && notify_discord "🔴" "jamesdare.com numbers did not publish" \
        "$*"$'\n\n'"The live page keeps its last published figures, each with its own age stamp. Log: $LOG" \
        15158332 "jamesdare-data-publish · daily 09:40" >/dev/null 2>&1
    exit 2
}

cd "$REPO" || fail "repo missing at $REPO"
BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null)
[ "$BRANCH" = "main" ] || fail "checkout is on '$BRANCH', not main: a push from here deploys nothing"

# 1. The numbers.
out=$(node tools/build-figures.mjs 2>&1) || fail "build-figures refused: $(tail -3 <<< "$out")"
out=$(node tools/build-activity.mjs 2>&1) || fail "build-activity refused: $(tail -3 <<< "$out")"
# The studio's per-station takes (4.68.0). A refusal keeps yesterday's file (the generator never
# writes a partial one) and must not hold back the homepage figures, so it warns instead of failing.
if out=$(node tools/build-stations.mjs 2>&1); then log "$out"; else
    log "WARN: build-stations refused: $(tail -2 <<< "$out")"
    command -v notify_discord >/dev/null && notify_discord "🟠" "jamesdare.com studio takes not refreshed" \
        "tools/build-stations.mjs refused: $(tail -2 <<< "$out"). The studio keeps the last published takes, each with its read age. Log: $LOG" \
        16763904 "jamesdare-data-publish · daily 09:40" >/dev/null 2>&1
fi
out=$(npx vitest run tests/monitor.test.js tests/bib-gate.test.js 2>&1) || {
    # 11-10 posted this alert with an EMPTY reason: the grep matched nothing (a crash or timeout prints no assertion line),
    # so nobody could tell which figure. Name the failing test(s), and fall back to the output tail, never to nothing.
    why=$(grep -E '✗|×|FAIL|AssertionError|Error:' <<< "$out" | head -6)
    [ -n "$why" ] || why="(no assertion line; vitest output tail) $(tail -6 <<< "$out")"
    echo "$out" > "$(dirname "$LOG")/jamesdare-vitest-last-failure.log"
    fail "the page reads a figure the new data does not carry: $why"
}

# What counts as a change, per file. Everything but the clock.
sig() {
    case "$1" in
        public/data/figures.json) jq -Sc '{figures, manual, services: (.services // {} | del(.checkedAt))}' ;;
        public/data/passion-state.json) jq -Sc 'del(.generatedAt)' ;;
        public/data/client-sites.json) jq -Sc '.sites' ;;
        public/data/activity.json) jq -Sc '{ranInWindow, jobsWatched, onTime, events: [.events[] | del(.ageMinutes)]}' ;;
        public/data/stations.json) jq -Sc '{stations, all}' ;;
        data/system-snapshot.json) jq -Sc 'del(.generatedAt)' ;;
    esac
}
CHANGED=()
for p in "${PATHS[@]}"; do
    now=$(sig "$p" < "$p" 2>/dev/null)
    was=$(git show "HEAD:$p" 2>/dev/null | sig "$p" 2>/dev/null)
    [ -n "$now" ] || fail "$p did not parse after regeneration"
    [ "$now" != "$was" ] && CHANGED+=("$p")
done

PUB_AT=$(git show HEAD:public/data/activity.json 2>/dev/null | jq -r '.generatedAt // empty')
PUB_EPOCH=$(date -j -u -f '%Y-%m-%dT%H:%M:%S' "${PUB_AT%.*}" '+%s' 2>/dev/null || echo 0)
AGE_H=$(( PUB_EPOCH > 0 ? ( $(date '+%s') - PUB_EPOCH ) / 3600 : 99 ))
[ "$AGE_H" -lt 0 ] && AGE_H=99

COMMIT_PATHS=("${PATHS[@]}")
# The weekly system-snapshot job also rewrites one counted sentence in index.html (the meta description).
# Publish it only when that sentence is the file's ENTIRE diff, so nobody's unfinished edit rides along.
if [ "$(git diff --numstat -- index.html | awk '{print $1" "$2}')" = "1 1" ] \
   && [ "$(git diff -U0 -- index.html | grep -E '^[+-][^+-]' | sed -E 's/[0-9]+-repository/N-repository/; s/[0-9]+ modules/N modules/; s/^[+-]//' | sort -u | grep -c 'N-repository')" = "1" ] \
   && [ "$(git diff -U0 -- index.html | grep -E '^[+-][^+-]' | sed -E 's/[0-9]+-repository/N-repository/; s/[0-9]+ modules/N modules/; s/^[+-]//' | sort -u | wc -l | tr -d ' ')" = "1" ]; then
    COMMIT_PATHS+=(index.html); CHANGED+=(repo-count)
fi

STARS=$(jq -r '.figures.stars' public/data/figures.json)
RAN=$(jq -r '"\(.onTime)/\(.jobsWatched)"' public/data/activity.json)
if [ "${DRY_RUN:-}" = "1" ]; then
    log "DRY RUN would publish: changed=[${CHANGED[*]:-none}] activityAge=${AGE_H}h stars=$STARS jobs=$RAN"
    exit 0
fi

# publish <subject> <body> <paths...>: commit those paths only, push, deploy, and fail unless the live bytes match.
publish() {
    local subject=$1 body=$2; shift 2
    git commit -q -m "$subject" -m "$body Written by tools/publish-live-data.sh." -- "$@" >>"$LOG" 2>&1 || fail "commit failed"
    git push -q origin main >>"$LOG" 2>&1 \
        || fail "PUSH REJECTED: the commit is local only and the live page stays stale. Never force it; pull and re-run."
    bash tools/deploy-committed.sh >>"$LOG" 2>&1 \
        || fail "pushed but NOT LIVE: tools/deploy-committed.sh failed. The page keeps what it showed before."
}

if [ ${#CHANGED[@]} -eq 0 ] && [ "$AGE_H" -lt 30 ]; then
    # Committed is not live: if an earlier deploy failed, the site is behind HEAD. Check, and repair.
    LIVE_AT=$(curl -fsS -m 20 "https://www.jamesdare.com/data/activity.json" 2>/dev/null | jq -r '.generatedAt // empty')
    if [ "$LIVE_AT" != "$PUB_AT" ]; then
        log "live activity.json is $LIVE_AT but HEAD is $PUB_AT: deploying HEAD"
        bash tools/deploy-committed.sh >>"$LOG" 2>&1 || fail "the live site is behind main and the deploy failed (exit $?)"
    fi
    log "OK no value changed (activity published ${AGE_H}h ago): not deploying a timestamp"
else
    publish "chore(data): publish live figures ($(date -u '+%Y-%m-%d %H:%M UTC'))" "Changed: ${CHANGED[*]:-activity age ${AGE_H}h}." "${COMMIT_PATHS[@]}"
    log "OK published and live: changed=[${CHANGED[*]:-none}] activityAge=${AGE_H}h stars=$STARS jobs=$RAN"
fi

# 2. This morning's agent run, filmed against the numbers that are live now. A failed or stood-down recording
#    keeps the last clip (the recorder only moves files into place when every gate passes), so it warns.
if [ -n "${SKIP_FILM:-}" ]; then rrc=76; else bash tools/record-agent-feed.sh >>"$LOG" 2>&1; rrc=$?; fi
case $rrc in
    0) publish "chore(data): this morning's agent run, filmed ($(date -u '+%Y-%m-%d %H:%M UTC'))" "It checks the three public numbers on the front page." "${FEED[@]}"
       log "agent feed filmed and live, behind: $(jq -c '.drift // []' public/data/agent-feed.json)" ;;
    76) log "agent feed stood down (usage reserve) or skipped; keeping the last clip" ;;
    *) log "WARN: agent feed recorder exited $rrc; keeping the last clip"
       command -v notify_discord >/dev/null && notify_discord "🟠" "jamesdare.com agent footage not refreshed" \
           "tools/record-agent-feed.sh exited $rrc (3 = the public-safety gate refused the capture). The page keeps the last clip and labels its age. Log: ~/Library/Logs/passion-cron/jamesdare-agent-feed.log" \
           16763904 "jamesdare-data-publish · daily 09:40" >/dev/null 2>&1 ;;
esac
command -v job_ran >/dev/null && job_ran
exit 0
