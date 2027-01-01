<div align="center">

# JAMES OS: a portfolio website that works like a games console

### A room you walk around in, a wall of screens that plays the work, and a home screen for the rest. three.js and plain JavaScript, no framework.

[![Version](https://img.shields.io/github/package-json/v/DareDev256/portfolio-os?style=flat-square&labelColor=0d0d0d&color=592894)](package.json)
[![Last commit](https://img.shields.io/github/last-commit/DareDev256/portfolio-os?style=flat-square&labelColor=0d0d0d&color=592894)](https://github.com/DareDev256/portfolio-os/commits/main)

**[Step into the void](https://jamesdare.com)** · **[The Monitor](https://jamesdare.com/monitor)**

</div>

---

The source of [jamesdare.com](https://jamesdare.com), the interactive portfolio website of [James](https://github.com/DareDev256), software engineer and video director, Toronto.

![James OS at jamesdare.com/os: a row of covers, the film of the chosen one filling the screen behind it, and a bar of apps](docs/pictures/james-os.jpg)

## Quick start

```bash
git clone https://github.com/DareDev256/portfolio-os.git
cd portfolio-os
npm install
npm run dev     # the room is at /, James OS at /os, the Monitor at /monitor
npm test        # Vitest
```

Node.js 20.19 or newer. License: MIT, see [LICENSE](LICENSE).

## The pages

One Vite config builds seven pages (`grep -c "resolve(import.meta.dirname" vite.config.js`). The room, the Monitor, James OS and Passion's board share one look: black, white type, one-pixel lines, and light that comes from whatever is playing.

| Route | Entry | What it is |
|---|---|---|
| `/` | `void/index.html` + `css/void.css` + `js/void/` | **THE VOID**, the home page since 5.0.0. One huge pi in the dark. James and PiKnight stand on it, the first shadow bots run through space on light, the ninja of Nin Online leaps about and Rogue goes wherever he likes. Tap anyone, drag to turn space, or follow Rogue through the pale pi to what James has made. Words on it: who he is, Email, WhatsApp, GitHub |
| `/room` | `gate/index.html` + `css/gate.css` + `js/gate/` | **THE ROOM**, the home page from 4.97 to 4.144. James, his crew and his work in one dark three.js room, with Home, Work, Crew, Contact and Build tabs. Put away since 6.2.0: it leads to `/` (`AWAY` in `cf/worker.mjs`). |
| `/os` | `os/index.html` + `css/os.css` + `js/os/` | **JAMES OS**, the home screen of a console since 4.112.0. Each cover plays its film behind the page, and the second press opens it. The apps run in windows: résumé, videos, code, a terminal, the games, a way to reach James. Put away since 6.2.0: it leads to `/` (`AWAY` in `cf/worker.mjs`). |
| `/monitor` | `index.html` + `css/monitor.css` + `js/monitor.js` | **THE MONITOR**, rebuilt in 4.105.0. One wall of screens and sixteen pixel robots, one for each project: pick a robot and its work plays on the wall. Its views are Projects, Numbers, Reel and Call. Every figure and link is plain HTML. Older addresses (`/about`, `/work`, `/resume`...) land here. |
| `/passion` | `passion/index.html` + `css/board.css` + `js/passion/` | **PASSION**, the board of my own AI agent since 4.113.0: what needs me, what ran, and how old every number is. The rows are samples; the film of the morning's run is real. |
| `/coldopen` | `coldopen/index.html` | **COLD OPEN**, how the artist-site engine at [github.com/DareDev256/musician-website-builder](https://github.com/DareDev256/musician-website-builder) works. |
| `/old` | `studio/index.html` + `css/studio.css` + `js/studio.js` + `js/studio/` | **THE STUDIO**, the home page from 4.69.0 to 4.96, open again since 5.0.0. Put away since 6.2.0: it leads to `/` (`AWAY` in `cf/worker.mjs`). |

**Served paths are not source paths.** The Monitor's source stays `index.html`, because the nightly data job edits it there, and it is served at `/monitor`. `tools/promote-studio.mjs` renames the pages in the bundle and gives `npm run dev` and `preview` the same paths.

**One header.** `public/sitebar.css` draws his name plate and the four links on every page. The front room draws its own plate and takes only the links. `/fandom-flow` is written by a script outside this repository and carries a copy of the rules. `tests/site-header.test.js` keeps them the same.

**A phone held sideways** gets the layout for a low, wide window (`js/sideways.js` and the blocks with that name in the stylesheets).

### The void

![The void: a huge violet pi in the dark with a hooded figure and a horned knight on top, and small robots running through space on rings of light](docs/pictures/void.jpg)

- **The ground is a line.** `js/void/pi.js` grows the pi on PiKnight's chest into a solid and walks once round its edge. Everybody has a place along that line, and their down is straight into it.
- **Nobody copies him.** James plays the moves of the room (`js/gate/powers/`). Each bot has its own route in `js/void/runners.js`, and every footfall leaves a plate of light.
- **The other side is one list.** `js/void/stops.js` says what Rogue shows and in which order; `js/void/hall.js` is the way there. Add a stop to the list and it has a place.
- **Touch him** and it is a character select: `js/void/select.js` draws it and holds the list of who is there, `js/void/pick.js` is its words, `js/void/army.js` the shadows that come up behind him. Touch PiKnight and the void is shown as bare triangles.
- The bots are the first ones, of 15 December 2026: their model and their light are kept in `public/assets/void/shadowbot.glb` and `js/void/shadow-bots.js`.
- With less motion asked for, or with no 3D, the page is a still picture and the three links.

### The room

![The room: James in front of a curved wall of screens that plays his work, with Rogue and the dog](docs/pictures/room.jpg)

- **The wall plays what he works on now** (`ON_STAGE` in `js/gate/content.js`). `js/gate/wall.js` holds the wall, the reel all three pages share and the floor that mirrors it. The light on the people is read from the clips by `tools/wall-light.py`, which writes `js/gate/wall-light.js`: run it again when a clip changes. Clips are `public/assets/gate/work/wall-<name>.mp4` (`-s.mp4` is the 4:3 cut for tall phones, `-av1.mp4` plays where the browser can, `.webp` is the still, `-t.webp` the cover, and `-full` the whole picture for the Monitor where the room shows a closer one). `tools/wall-film.sh` makes all of them from one finished film, and says where on the picture people will stand. The credit on the wall comes from `films` beside each piece: the second it starts, whose it is, what James did.
- **The wall travels.** Between Work and the other tabs one wall goes with the camera (`glideWall` in `js/gate/scene.js`), so the film never leaves the screen. On a wide screen the words of every tab stand in one column under his name (`inColumn` and `windowPose` in `js/gate/logic.js`, and the block with the same sizes in `css/gate.css`). Behind people it goes out of focus (`SOFT` in `js/gate/scene.js`), and on Work it comes closer where a clip names a part (`work` in `CLIPS`).
- **Fast first.** Before the room loads, `/room` paints the first film, two lines, the rows and two buttons (`#first` and `#pitch` in `gate/index.html`).
- **Arrow keys, WASD or a controller walk James** and change the wall. His steps tear the room open (`js/gate/tear.js`).
- **The Computer tab** brings the monitor up until James OS runs live inside it, and Rogue can drive it for the visitor (`js/gate/os-guide.js`). `/room#play` goes straight there, and `/#play` still leads to it.
- What Rogue remembers about a visitor is `js/gate/memory.js`, in their browser only.

### The Monitor

![The Monitor: one project's film on a wall of screens above a row of sixteen pixel robots](docs/pictures/monitor.jpg)

### James OS

| File | What is in it |
|---|---|
| `js/os/content.js` | The covers, their words and films, and the apps. Most of it comes from the room's own list, so the two pages cannot disagree. |
| `js/os/index.js` | The home screen: picking, the tour that runs until the first press, keys, a controller, a swipe. |
| `js/os/film.js`, `js/panels.js` | The film behind the page, and the panels that turn it into the next one. The Monitor uses the same panels. |
| `js/os/windows.js` | Windows: drag, bring forward, minimize, fill the screen, close. On a phone they are sheets. |
| `js/os/apps.js`, `js/os/terminal.js` | What is inside each window. |
| `js/os/logic.js` | Everything that can be tested without a page. |
| `js/arcade.js` | The games. One only opens inside when its own site allows jamesdare.com in `frame-ancestors` and `vercel.json` names it in `frame-src`. |

`/os/<name>` or `/os?open=<name>` opens a cover or an app, and `/os?play=<game>` starts a game.

### Passion's board

![Passion, a drawn heroine in a dark and red helmet, in front of a pink wall of panels, beside her board with sample rows](docs/pictures/passion.jpg)

The rows, the run and the ages stand in `passion/index.html`, so they read without a script. `js/passion/index.js` adds what moves, and `js/passion/logic.js` holds what she says and the rules that can be tested without a page. The board talks to no server: the one file it reads is the date of the film (`public/data/agent-feed.json`).

**The old desktop.** Until 4.111.0 `/os` was Passion OS, a desktop with icons and a dock. The tag [`passion-os-classic`](https://github.com/DareDev256/portfolio-os/tree/passion-os-classic) is its last version and [its description](docs/archive/passion-os-classic.md) is kept. Its files are still in `js/` and `css/`, and no page loads them (`tests/old-desktop.test.js`).

### The studio

The studio reads its crew from the Monitor of its own time, kept in `tests/fixtures/studio-crew.html` and served as
`public/assets/studio/crew.html` (a test keeps the two the same).

Its room is baked, not hand-placed. When that crew gains or loses a
source, the set must be rebaked (the page refuses a set baked for another crew size,
and `tests/studio.test.js` goes red):

```bash
node tools/studio/dump-layout.mjs                      # layout.json from index.html + js/studio/layout.js
/Applications/Blender.app/Contents/MacOS/Blender -b -P tools/studio/build_set.py -- --samples 192 --size 2048 --exposure -2.2
node tools/studio/make-feeds.mjs                       # 480px station copies of every Monitor clip
```

Add `--preview out.png` to the Blender line for a quick lit render from the home camera
instead of a bake.

The Monarch on the throne is built separately, from MPFB (MakeHuman for Blender, in the
user's Blender extensions), and needs rebuilding only when his look or the throne changes:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 -P tools/studio/build_monarch.py
```

`-- --dry` runs every guard and writes nothing; `-- --dry --preview out.png` (add `--hands`
for the hands) renders a quick Workbench look. It refuses to write a figure that does not sit
on the seat with his soles on the dais, faces the wrong way, is mirrored, has inward normals,
is missing a zone, or runs over budget. No photo is stored in the repo.

**Just shipped (4.81.0).** The newest projects stand on a low display in front of the director's desk (`js/studio/ships.js`; figures in `public/assets/studio/ships/`). Add one there: its card text, date, live link and a `.gltf` with its `.bin` and `.webp`.

**Phone speed (4.86.0).** The studio redraws its shadow ten times a second instead of every frame, and browsers keep the 3D files for a day.

**The character screen (4.85.0).** The room blurs behind James; he blinks, follows the pointer, dances (Mesh2Motion CC0 clips) and can be photographed from five angles.

**The rooftop (4.84.0).** The Digivice warps to Passion's rooftop, a frame from https://rooftop.jamesdare.com.

**James on set (4.83.0).** The director is a 3D anime James with a character select HUD (`js/studio/james.js`). His model files live in `public/james-mock/`, outside git: `scripts/cf-deploy.sh` refuses to deploy without them.

**The studio dog (4.82.0).** Stormy lies on her bed beside the director's chair (`js/studio/stormy.js`; model in `public/assets/studio/stormy/`, made in Tripo Studio). It loads when the browser is idle; a tap plays her look and wag clips and opens her card.

### Generated figures

Every public number on `/` comes from `public/data/figures.json`, written by
`npm run figures` (`tools/build-figures.mjs`) and committed. Sources: GitHub, PyPI,
the MediaWiki API, the system snapshot, and, since 4.60.0, the Bodies In Boxes game
counters (read from `~/.local/state/passion-cron/panels/bib.json`, which
`passion-cron/bib-panel.py` writes from the game's database). The generator refuses a
missing, failed or day-old bib panel. The page prints an "as of" stamp beside those counts
and adds the age once they are 3 days old. Re-run `bib-panel.py`, then `npm run figures`,
then commit the data files and deploy.

The wiki's own figures move three times a day with `/fandom-flow`, so a build reads them from that page
(`tools/wiki-count.mjs`) and stops when it cannot. The views under his name and the two counts under his rows on the first screen are filled in by `tools/page-record.mjs` in the same way. `tools/publish-live-data.sh` is the morning job: it sends the numbers
out first, then records the agent's film and sends that.

## About the code

No UI framework: the pages are plain HTML, CSS and JavaScript modules, and none of them loads an npm package. three.js comes from a CDN (first line of `js/gate/scene.js`). Two of the server routes under `api/` use `@anthropic-ai/sdk`.

These figures were measured, and each can be measured again from a clean clone:

| Figure (measured 2027-01-01, 6.3.0) | Measure it |
|---|---|
| 1417 tests in 91 files | `npm test` |
| 203 JavaScript modules, 86 of them the old desktop's | `git ls-files 'js/*.js' \| wc -l` |
| 60 stylesheets, 48 of them the old desktop's | `git ls-files '*.css' \| wc -l` |

```bash
npm run dev       # Vite dev server on localhost:5173
npm run build     # production build to dist/
npm run preview   # serve dist/
npm test          # Vitest and jsdom
npm run lint      # ESLint
npm run format    # Prettier
```

## Deployment

[jamesdare.com](https://jamesdare.com) is a **Cloudflare Worker** with static assets (since 2026-11-19). A push to `main` deploys nothing by itself.

```bash
DRY_RUN=1 bash tools/deploy-committed.sh   # build the committed HEAD and stop
bash tools/deploy-committed.sh             # build it, deploy it, and compare the live files with the commit
```

- `tools/deploy-committed.sh` builds from a clean temporary worktree of `HEAD`, never the working tree, and refuses to run off `main`. The scheduled data jobs call it after they push.
- `scripts/cf-deploy.sh` runs the Vite build, turns the headers in `vercel.json` into `dist/_headers`, and runs `wrangler deploy` from `cf/`. It refuses without the private 3D models.
- `cf/worker.mjs` serves the `/api/*` routes, the redirects and the rewrites. `vercel.json` stays the one place where headers, redirects and rewrites are written.
- Secrets for the `/api/*` routes live in the Worker (`wrangler secret put`), never in this repository.

### Look at the built site

```bash
npm run build      # Vite build → dist/
npm run preview    # Serve dist/ on localhost:4173
```


### Environment notes

- No `.env` file is needed to run the pages. Without the Worker, `/api/*` does not answer: the chat and the live booking times stay empty.
- The site has no service worker. `public/sw.js` only takes away the one the old desktop installed, so do not delete it.

## Documentation

| Document | Description |
|----------|-------------|
| [CHANGELOG.md](CHANGELOG.md) | Every version since v1.0 |
| [DEPLOY.md](DEPLOY.md) | How the site is deployed |
| [docs/archive/passion-os-classic.md](docs/archive/passion-os-classic.md) | The old desktop, with its guides: [user guide](DOCUMENTATION.md), [content editor](ADMIN_DASHBOARD_GUIDE.md), [architecture](docs/ARCHITECTURE.md), [glossary](docs/GLOSSARY.md), [troubleshooting](docs/TROUBLESHOOTING.md) |
| [docs/anthropic-claude-code-marketing-ops.md](docs/anthropic-claude-code-marketing-ops.md) | Case study: Anthropic's marketing team using Claude Code for ad ops |
| [docs/research-bloomberg-terminal-analogy.md](docs/research-bloomberg-terminal-analogy.md) | Bloomberg Terminal analogy for AI-assisted development |
| [docs/research-cursor-poach-boomerang.md](docs/research-cursor-poach-boomerang.md) | Cursor poached Claude Code's leads; Anthropic hired them back in 14 days |

## License

MIT, see [LICENSE](LICENSE).
