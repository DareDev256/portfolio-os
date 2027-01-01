#!/usr/bin/env bash
# Deploy jamesdare.com to Cloudflare Workers (static assets + API routes).
# Moved off Vercel 2026-11-19 (Hobby team paused for Fluid CPU). Static is served free;
# cf/worker.mjs runs only for /api/* and the vercel.json redirects/rewrites.
# Secrets live in the Worker (wrangler secret put/bulk), never in this repo.
set -euo pipefail
cd "$(dirname "$0")/.."
# The 3D models are likeness files: kept out of this public repo, but a deploy without them breaks the studio.
[ -f public/james-mock/james-j4.glb ] || { echo "REFUSED: public/james-mock/ is missing (private studio models)"; exit 1; }
npm run build
# Vercel Web Analytics does not exist on Cloudflare; drop its tag so it cannot 404.
for f in dist/index.html dist/room/index.html dist/old/index.html dist/coldopen/index.html dist/monitor/index.html dist/os/index.html dist/passion/index.html; do
  [ -f "$f" ] && perl -0pi -e 's#<script defer src="/_vercel/insights/script\.js"></script>\s*##g' "$f"
done
# vercel.json headers -> dist/_headers (static files) and cf/global-headers.json (Worker responses).
python3 - <<'PY'
import json
v=json.load(open('vercel.json')); out=[]; glob=None
for blk in v['headers']:
    src=blk['source']
    path={'/sw.js':'/sw.js','/data/(.*)':'/data/*','/james-mock/(.*)':'/james-mock/*',
          **{f'/assets/studio/(.*).{e}':f'/assets/studio/*.{e}' for e in ('bin','gltf','webp','mp4')}}.get(src,'/*' if src=='/(.*)' else None)
    if path is None: raise SystemExit('unknown header source: '+src)
    if path=='/*': glob=blk['headers']
    out.append(path); out+= [f"  {h['key']}: {h['value']}" for h in blk['headers']]
open('dist/_headers','w').write('\n'.join(out)+'\n')
json.dump({h['key']:h['value'] for h in glob}, open('cf/global-headers.json','w'))
PY

# Cloudflare hands a new version out over about a minute. In that minute one server has the new page while another still has
# the old files, and a visitor gets a page without its style (seen three times on 2026-12-27). So a build with new files goes
# up in two steps: first the page that is live now plus the new files, and once those answer everywhere, the new page.
# The scripts and styles of the build before stay up with it, for pages that are already open.
LAST="${JD_LAST_BUILD:-$HOME/Library/Application Support/jamesdare-deploy/last}"
SITE="${SITE_URL:-https://www.jamesdare.com}"
# tools/deploy-committed.sh gives a folder and tidies it. By hand the system's temporary folder is used.
STEP="${JD_STEP:-$(mktemp -d "${TMPDIR:-/tmp}/jd-step.XXXXXX")}"
wrangle() { (cd cf && npx -y wrangler@4 deploy "$@"); }
clone() { mkdir -p "$2"; cp -Rc "$1/." "$2/" 2>/dev/null || cp -R "$1/." "$2/"; }
files() { (cd "$1" && find . -type f ! -name '.*' | sort); }
clone dist "$STEP/built"
if [ -d "$LAST/assets" ]; then
  comm -13 <(files "$LAST") <(files dist) > "$STEP/new"
  if [ -s "$STEP/new" ]; then
    echo "step 1 of 2: $(wc -l < "$STEP/new" | tr -d ' ') new files, under the page that is live now"
    clone "$LAST" "$STEP/first"
    while IFS= read -r f; do mkdir -p "$STEP/first/$(dirname "$f")"; cp "dist/$f" "$STEP/first/$f"; done < "$STEP/new"
    wrangle --assets "$STEP/first"
    # Twenty good answers in a row for a script or a style, and never sooner than a minute.
    probe="$(grep -E '^\./assets/[^/]+\.(js|css)$' "$STEP/new" | head -1 || true)"
    [ -n "$probe" ] || probe="$(grep -vE '\.html$|/_' "$STEP/new" | head -1 || true)"
    sleep 60; row=0
    if [ -n "$probe" ]; then
      for _ in $(seq 1 120); do
        if curl -fsS -m 10 -o /dev/null "$SITE/${probe#./}?step=$RANDOM" 2>/dev/null; then row=$((row + 1)); else row=0; fi
        [ "$row" -ge 20 ] && break; sleep 1
      done
      [ "$row" -ge 20 ] || { echo "REFUSED: ${probe#./} does not answer everywhere yet. The old page stays up."; exit 1; }
    fi
    echo "step 2 of 2: the new page"
  fi
  for f in "$LAST"/assets/*.js "$LAST"/assets/*.css; do
    if [ -e "$f" ] && [ ! -e "dist/assets/$(basename "$f")" ]; then cp "$f" dist/assets/; fi
  done
fi
wrangle
# What this build made, without the files it carried over, is what the next one starts from.
mkdir -p "$(dirname "$LAST")"
if [ -d "$LAST" ]; then mv "$LAST" "$STEP/before"; fi
mv "$STEP/built" "$LAST"
