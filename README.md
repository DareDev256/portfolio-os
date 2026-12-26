<div align="center">

# ◈ PASSION OS: an OS-style portfolio website in the browser

### A Desktop Operating System in the Browser: Zero Frameworks, Pure Web Standards

[![Version](https://img.shields.io/github/package-json/v/DareDev256/portfolio-os?style=flat-square&labelColor=0d0d0d&color=00f0ff)](package.json)
[![Last commit](https://img.shields.io/github/last-commit/DareDev256/portfolio-os?style=flat-square&labelColor=0d0d0d&color=00e676)](https://github.com/DareDev256/portfolio-os/commits/main)

**[▸ ENTER THE LIVE DEMO](https://jamesdare.com/os)**

</div>

---

The source of [jamesdare.com](https://jamesdare.com). Its `/os` page, Passion OS, is an OS-style portfolio website for anyone who wants a portfolio that works like a desktop: draggable windows, a GPU-composited glass UI, a Three.js lock screen and a Spotlight-style command palette, running entirely in the browser.

![Passion OS at jamesdare.com/os: the desktop with its app icons, the dock, and the Applications window open over it](docs/screenshots/2026-11-15_passion-os-window-1280.png)

## Quick start

```bash
git clone https://github.com/DareDev256/portfolio-os.git
cd portfolio-os
npm install
npm run dev     # Vite dev server; Passion OS is at /os
npm test        # Vitest
```

License: MIT, see [LICENSE](LICENSE).

## About

No UI framework: the DOM is built by hand. The browser bundle carries one dependency, `@vercel/analytics`; two of the server routes under `api/` use `@anthropic-ai/sdk`.

Built by [**James**](https://github.com/DareDev256), software engineer and video director, Toronto.

Every number below is reproducible from a clean clone. No figure in this README is typed by hand.

| Figure (measured 2026-12-25, 4.99.0) | Reproduce it |
|---|---|
| 921 tests across 57 files | `npm test` |
| 146 JavaScript modules | `git ls-files 'js/*.js' \| wc -l` |
| 55 stylesheets | `git ls-files '*.css' \| wc -l` |
| 2 runtime dependencies | `node -p "Object.keys(require('./package.json').dependencies).length"` |

## Five Surfaces

This repository builds **five** independent pages from one Vite config. Count them
yourself with `grep -c "resolve(import.meta.dirname" vite.config.js`, or read
`build.rollupOptions.input` in that file:

**Lit by the work (4.103.0).** A curved wall of screens stands behind James in the front room and plays five pieces of work (`ON_STAGE` in `js/gate/content.js`). `js/gate/wall.js` holds the wall, the reel both rooms share and the floor that mirrors it. The light on the people is read from the clips by `tools/wall-light.py`, which writes `js/gate/wall-light.js`: run it again when a clip changes. Clips are `public/assets/gate/work/wall-<name>.mp4` (and `-s.mp4` for phones, `.webp` for the still, `-t.webp` for the row). Before the room loads, `/` paints the first still, one sentence, the five rows and two buttons (`#first` and `#pitch` in `gate/index.html`). Arrow keys, WASD or a controller walk James and change the wall. Client work is not listed here: it is on stiersolutions.ca.

**The home page is a room (4.97.0).** `/` is built from `gate/index.html` and `js/gate/`; the studio described below moved to `/old`. In its Computer tab the monitor grows until Passion OS runs live inside it, and Rogue can drive it for the visitor (`js/gate/os-guide.js`). His games run in there too (4.98.0): `js/arcade.js` lists them, and a game only opens inside when its own site allows jamesdare.com in `frame-ancestors` and `vercel.json` names it in `frame-src`. `/#play` goes straight there. What Rogue remembers about a visitor is `js/gate/memory.js`, in their browser only.

**Just shipped (4.81.0).** The newest projects stand on a low display in front of the director's desk (`js/studio/ships.js`; figures in `public/assets/studio/ships/`). Add one there: its card text, date, live link and a `.gltf` with its `.bin` and `.webp`.

**Phone speed (4.86.0).** The studio redraws its shadow ten times a second instead of every frame, and browsers keep the 3D files for a day.

**The character screen (4.85.0).** The room blurs behind James; he blinks, follows the pointer, dances (Mesh2Motion CC0 clips) and can be photographed from five angles.

**The rooftop (4.84.0).** The Digivice warps to Passion's rooftop, a frame from https://rooftop.jamesdare.com.

**James on set (4.83.0).** The director is a 3D anime James with a character select HUD (`js/studio/james.js`). His model files live in `public/james-mock/`, outside git: `scripts/cf-deploy.sh` refuses to deploy without them.

**The studio dog (4.82.0).** Stormy lies on her bed beside the director's chair (`js/studio/stormy.js`; model in `public/assets/studio/stormy/`, made in Tripo Studio). It loads when the browser is idle; a tap plays her look and wag clips and opens her card.

**Served paths are not source paths.** From 4.69.0 to 4.96 the studio (`studio/index.html`) was served at `/`; the Monitor's source stays `index.html` (the nightly snapshot job and the studio tools edit it there) and it is served at `/monitor`. Since 4.97.0 `/` is the room (`gate/index.html`) and the studio is at `/old`. `tools/promote-studio.mjs` renames the two pages in the bundle and gives `npm run dev` / `preview` the same paths.

| Route | Entry | What it is |
|---|---|---|
| `/` | `gate/index.html` + `css/gate.css` + `js/gate/` | **THE ROOM**, the home page since 4.97.0. James, his crew and his work in one dark three.js room, with Home, Work, Crew, Contact and Build tabs. |
| `/old` | `studio/index.html` + `css/studio.css` + `js/studio.js` + `js/studio/` | **THE STUDIO**, the home page from 4.69.0 to 4.96. The Monitor's 16 crew agents on a white soundstage in three.js, under a hiring masthead (open to roles, book a call, résumé, the Monitor). The room is modelled and light-baked in Blender (`tools/studio/build_set.py`), each station plays that source's real footage, an A camera covers one source at a time, the director's monitor opens Passion OS and the Digivice opens Passion. Reads the crew from `/monitor` and every number from `figures.json`. A first visit opens on a short pass across the lab, the Vegapunk board and the throne (4.67.0). Each station screen shows its real takes (commits) from git, a 14-day strip and the newest take's age, and a tally lamp burns red on stations that shipped in the last 24 hours (4.68.0). The Monarch on the throne is built to James's build in Blender with MPFB and seated forward on the throne the way he sits (`tools/studio/build_monarch.py`, 4.70.0); the hand-built figure stays as the fallback. `--hair=afro|braids` builds design options and `tools/studio/monarch-bench.html` (dev only) renders any build in the site's own shader (4.72.1). In the anime look the throne seats the **anime Monarch** (4.73.0): James's design (braids, a black long coat with violet trim, Jordan 4 Black Cats, 4.74.0) from a front/side/back sheet through Tripo P2 and Tripo's auto-rig, seated and given a bone per braid in Blender (`tools/studio/build_monarch_anime.py`, `blackcat_texture.py`), loaded by `js/studio/monarch-anime.js` (the GLTF loader is a lazy chunk), cel-shaded with glowing violet trim (`INK.monarch`), head following the camera, braids on springs (`js/studio/springs.js`). Since 4.76.0 the hooded Monarch (all-black trench, hood up) sits the throne, with the braids one as its fallback. If it cannot load, the MPFB Monarch takes the throne. `tools/studio/monarch-live.html` is its dev viewer. **The Shoot** (4.77.0, `js/studio/shoot.js`, only on `?shoot=1` until the co-star's yes): a photoshoot corner on open floor stage right: his co-star poses on a white paper sweep between two softboxes and James stands in front of her with a camera, seen over his shoulder (Blender stand-ins from `tools/studio/build_shoot.py`, MPFB; her four poses, his two: camera up, checking the screen, 4.78.0). A `The Shoot` pill flies there; each tap fires his flash, moves her to her next pose and prints the shot from his camera as a polaroid with a Save link. Every live figure is drawn cel-shaded with ink lines, and the throne as shadows in violet (`js/studio/anime.js`, 4.71.0; the default since 4.72.0). The `Clean look` pill in the masthead switches back, the pick is stored per visitor, and `?look=clean` or `?look=anime` forces one. Every crew robot wears the TdotsSolutionsz atom on its chest and back, and Robot 01 in the lab carries it too (`crewBadge()` in `js/studio/rig.js`, 4.79.0). A device with no WebGL is sent to `/monitor`. Added at `/studio` in 4.65.0, baked set in 4.66.0. |
| `/monitor` | `index.html` + `css/monitor.css` + `js/monitor.js` | **THE MONITOR** — the hiring surface from 4.62.0 to 4.68.1, `/` until the studio took it. A director's video village: program monitor, a switcher with one button per project, a slate with each project's receipt, and Crew / Reel / Call tabs. Every figure and link as plain HTML. The old Passion OS routes (`/about`, `/work`, `/resume`...) land here. |
| `/os` | `os/index.html` + `js/main.js` | **Passion OS** — the desktop environment this README documents. Everything below describes this surface. |
| `/coldopen` | `coldopen/index.html` | **COLD OPEN** — the writeup of the artist-site engine at [github.com/DareDev256/musician-website-builder](https://github.com/DareDev256/musician-website-builder). Added in 4.21.0. |

### Rebuilding the studio set

The studio's room (at `/old`) is baked, not hand-placed. When the Monitor gains or loses a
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

The four are deliberately kept apart in type, palette, layout skeleton and motion
signature; `css/system.css` carries the divergence record at the top of the file.
Client services and the client roster live on
[tdotssolutionsz.com](https://tdotssolutionsz.com), not here.

### Generated figures

Every public number on `/` comes from `public/data/figures.json`, written by
`npm run figures` (`tools/build-figures.mjs`) and committed. Sources: GitHub, PyPI,
the MediaWiki API, the system snapshot, and, since 4.60.0, the Bodies In Boxes game
counters (read from `~/.local/state/passion-cron/panels/bib.json`, which
`passion-cron/bib-panel.py` writes from the game's database). The generator refuses a
missing, failed or day-old bib panel. The page prints an "as of" stamp beside those counts
and adds the age once they are 3 days old. Re-run `bib-panel.py`, then `npm run figures`,
then commit the data files and deploy.

A gate can be deep linked by its template name, for example `/#bodies-in-boxes`.

## Quick Start

**Prerequisites:** Node.js 18+ and npm 9+.

```bash
git clone https://github.com/DareDev256/portfolio-os.git
cd portfolio-os
npm install
npm run dev
```

Open `http://localhost:5173` for the hiring surface, or `http://localhost:5173/os/` for the desktop. Click the lock screen to enter the OS.

## What You're Looking At

### Desktop Environment

- **Window Manager** — Drag, resize, minimize, maximize, z-index focus management with ceiling-bounded normalization. Animated open/close with glass shimmer effects.
- **Desktop Icons** — Custom SVG icons in a recruiter-optimized 4-column grid. Right-click context menus on each. Includes the Arcade (games that run inside the OS) and a curated Portfolio showcase.
- **Purple Reign Showcase** — Opens with the **"Amethyst Aperture"** — a cinematic camera-iris reveal (`clip-path: circle()`) that opens from center to reveal the creative director's identity. James Olusoga's name appears in muted gold Playfair Display serif with staggered letter-spacing animation, a gold divider line draws itself, and the role tagline fades in amethyst. Below, the "Ascending Core" — a rotating CSS 3D obsidian crystal with internal amethyst glow — fractures apart on scroll. The "Amethyst Code" glitch effect resolves to unveil the section title. An "Obsidian Veil" monolith overlay fractures into six polygon shards with amethyst edge-glow before scattering apart. Featured projects display as cinematic scroll-snap chapters with forcefield reveal, gilded gold shimmer on titles, staggered animations, dot navigation, and syntax-highlighted code snippets with copy-to-clipboard. CTA buttons feature "Opulent Interface" micro-interactions: embossed depth, animated gold border trace, and letter-spacing breathe on hover. Each chapter has a "Catalyst Aura" — a mouse-reactive amethyst-gold glow with hexagonal crystal lens that follows the cursor.
- **Command Palette** — `Cmd+K` / `Ctrl+K` opens a Spotlight-style fuzzy-search launcher across all apps and system toggles.
- **Dock** — macOS-style magnetic magnification (icons swell on cursor proximity with Gaussian falloff), active window indicators, minimize-to-dock animation, hover tooltips.
- **Client-Side Routing** — Deep-linkable URLs (`/about`, `/work`, `/resume`, `/terminal`) via History API.
- **Themes** — Dark/light toggle with wallpaper cycling. State persists in localStorage.
- **Ambient System Telemetry** — Live CPU/RAM metrics in the top bar fluctuate via weighted random walks, session uptime counter, visit tracking with welcome toasts, and periodic contextual tips.

### Visual Effects Stack

- **MMBN Cyberspace Background** — Three.js perspective grid with cobalt data streams, glowing network nodes, and a deep blue-purple void sky.
- **3D Mahoraga Wheel** — Three.js lock screen centerpiece. 60fps + antialiasing on desktop, 30fps lean mode on mobile.
- **Glass UI** — `backdrop-filter` frosted panels on windows, top bar, dock, and desktop icons — GPU-optimized with reduced blur radii.
- **3D Icon Tilt** — Desktop icons respond to cursor position with gyroscopic 3D perspective tilt (±18°) and an inner light bloom that shifts to simulate overhead lighting. Mouse-tracked via CSS custom properties, MutationObserver for dynamic icons. Respects `prefers-reduced-motion`.
- **Tokenized Motion System** — All transitions use design tokens (`--transition-fast/medium/slow`, `--ease-decel/accel/spring`) instead of hardcoded values. Entry animations decelerate, exits accelerate, emphasis bounces — no generic `ease` defaults.
- **Catalyst Pulse** — Ambient breathing energy field behind the lock screen hero. A gold-core radial glow with an amethyst outer halo pulsates in a 4s/6s dual-rhythm breath cycle, with geometric crosshair lines and corner brackets framing the wheel. Moving the cursor toward screen center intensifies the glow — a proximity-driven reveal that makes the lock screen feel alive before the user interacts. CSS-animated with GPU-composited `will-change`, JS mouse tracking for intensity. Respects `prefers-reduced-motion`.
- **Parallax Depth Engine** — Mouse-driven lock screen layers + wheel-driven cinematic depth separation + ambient drift + scroll-driven desktop background shifts. 4-layer depth with lerp smoothing, scroll momentum decay, sine-wave ambient oscillation, MutationObserver for dynamic windows, `will-change` GPU compositing. Scroll the hero to pull layers apart at different rates. Respects `prefers-reduced-motion`.
- **Holographic Blueprint Reveal** — Project cards in the Applications window enter with a tech-blueprint animation: gold corner crosshairs lock on, edge-trace lines draw themselves (gold → amethyst gradient), a scan line sweeps, then content resolves from blur to clarity. Overlay fades out after completion. CSS-only, zero JS overhead. Respects `prefers-reduced-motion`.
- **Signature Accents** — Gold HUD corner brackets materialize on active windows like Stark Industries targeting overlays. A gold focus-flash briefly warms the border on window activation, and the titlebar line shifts to a breathing gold-amethyst heartbeat pulse. Active window titles gain a faint gold text-shadow. Pure CSS, zero JS overhead. Respects `prefers-reduced-motion`.
- **Sonar Pulse** — Click anywhere on the desktop surface and concentric gold/amethyst rings radiate outward from the impact point like a Stark Industries targeting ping. A crosshair flashes at the origin while a JetBrains Mono HUD readout floats upward showing click coordinates and a randomized sector status tag (`SECTOR CLEAR`, `SIGNAL NOMINAL`, etc.). Three staggered rings alternate gold/amethyst with decreasing opacity. Debounced to prevent spam. Desktop-only, respects `prefers-reduced-motion`.
- **Glimmer Sweep** — Diagonal gold-to-amethyst light sweep on hover for portfolio cards, project cards, portfolio links, and dock icons. GPU-composited `translateX` animation with `ease-decel` fade-out. Respects `prefers-reduced-motion`.
- **Golden Cadence** — Mouse-reactive metallic sheen on the top bar and dock. A gold/holographic radial gradient tracks the cursor, simulating light catching on brushed metal. CSS custom properties bridge JS cursor tracking to GPU-composited radial gradients. Dock border warms to gold on proximity. Respects `prefers-reduced-motion`.
- **Purple Haze Reveal Curtain** — Cinematic lock-to-desktop transition. Two amethyst velvet panels (CSS noise texture) cover the screen during boot, a golden seam draws across the divide, an atmospheric bloom radiates from center, then the panels part vertically to reveal the desktop. Inspired by Prince's Purple Rain staging. Uses design system motion tokens. Respects `prefers-reduced-motion`.
- **Black Mirror Signal Acquisition** — Cinematic "Act 0" pre-intro on the lock screen. Three staggered interference bars sweep vertically with gold-amethyst gradients, edge glows pulse from screen boundaries, and a "SIGNAL ACQUIRED" data flash flickers in stepped keyframes before dissolving into the existing boot sequence.
- **Cursor Aurora** — Lock screen tracks mouse position via CSS custom properties, rendering a dual-layer amethyst/gold radial glow that follows the cursor. GPU-composited, zero layout thrash. INITIALIZE button shifts to amethyst hover state to match.
- **Scroll-Triggered Reveals** — Elements inside window content animate into view as they scroll into the viewport. IntersectionObserver-driven with five variants (fade-up, fade-left, fade-right, scale, clip-up), staggered delay cascades, amethyst accent-line on project cards, gold accent sweep on service cards. Applied across Portfolio, About, Contact, Services, Applications, and Media windows. MutationObserver auto-wires new windows. Respects `prefers-reduced-motion`.
- **Unveiling Gauntlet** — The About Me window is a cinematic multi-stage scroll experience. Three full-height stages (Identity, Mission, Arsenal) reveal progressively with CSS perspective-based depth transforms (`translateZ`), staggered child animations, gold divider sweeps with spring easing, and an SVG "auric signature" monogram that draws itself via `stroke-dashoffset` as each stage enters view. Built on a dedicated `Gauntlet` IntersectionObserver module that auto-wires new windows via MutationObserver.
- **System Whispers** — Ambient floating HUD data fragments that drift across the desktop at low opacity. Monospace text snippets (cipher hashes, neural-link telemetry, system diagnostics) spawn at random positions and float upward in gold/cyan, creating a "data-in-the-air" holographic lab atmosphere. Max 6 concurrent, auto-pauses when tab hidden. Respects `prefers-reduced-motion`.
- **Glitch Text** — Hover over any window title and watch controlled chromatic aberration fire: amethyst and gold ghost layers slice through the text via `clip-path` insets, shifting left/right in stepped keyframes before resolving cleanly. MutationObserver auto-wires new windows, keeps `data-text` synced on breadcrumb navigation. Pure CSS animation, JS only for attribute wiring. Respects `prefers-reduced-motion`.
- **Spectral Echo** — Window materialization burst. When a window opens, a gold border outline expands outward from the window bounds with amethyst corner crosshairs and a scanning light band, then fades — like a holographic interface powering up in Stark's lab. Complements the glitch-close animation symmetrically (open = energy burst, close = glitch disintegration). MutationObserver auto-wires to all windows. One-shot CSS animation, single disposable div, zero JS overhead after spawn. Respects `prefers-reduced-motion`.
- **Phantom Reticle** — A spring-physics HUD targeting reticle that follows the cursor with elastic easing. A dashed gold ring with crosshairs smoothly tracks movement, then "locks on" to interactive elements (dock items, icons, buttons) by snapping to their center, scaling proportionally, and shifting from gold to amethyst. Clicks trigger an expanding pulse ring. DOM-light (5 elements), GPU-composited with `mix-blend-mode: screen`. Respects `prefers-reduced-motion`.
- **Cipher Decode** — Code-viewer panels don't just appear — they *materialize*. When a `.cv-panel` scrolls into view, every syntax token scrambles through hex/glyph noise before resolving left-to-right in a wavefront pattern, while a gold scan line sweeps across the code block. Characters flash gold on resolve before settling to their syntax color. IntersectionObserver-triggered, MutationObserver auto-wires dynamically added panels. Respects `prefers-reduced-motion`.
- **Neural Link** — Hover over a desktop icon and watch luminous energy lines trace to its nearest neighbors — like neural pathways firing in a cybernetic brain. Lines draw themselves with a gold→amethyst gradient using `stroke-dashoffset` animation, glow with dual drop-shadow halos (gold + amethyst), and fade smoothly on hover end. SVG overlay layer, MutationObserver for dynamic icons. Respects `prefers-reduced-motion`.
- **Pulse Grid** — A reactive ambient floor grid overlays the desktop surface. Faint geometric lines become visible as the cursor approaches — nearby cells illuminate with a gold→amethyst radial glow using quadratic distance falloff. Like walking through Stark's lab with a light-up floor. Canvas-based (zero layout thrash), redraws only on cursor movement via single `requestAnimationFrame`. Pauses when tab hidden. Desktop-only, respects `prefers-reduced-motion`.
- **Ambient Drift** — Luminous floating orbs drift across the desktop in slow organic paths driven by smoothed noise. 7 gold & amethyst spheres pulse gently in brightness and repel from the cursor — like dust motes catching light in a darkened lab. Canvas-based with additive `screen` blend mode, edge-fade for seamless wrapping. Pauses when tab hidden. Desktop-only, respects `prefers-reduced-motion`.
- **Cosmic Dust** — Faint twinkling star-field of 50 tiny particles drifting across the desktop. Particles twinkle via smooth oscillation with rare stochastic flares — brief gold/amethyst radial glows that decay exponentially, like distant starlight through darkened glass. Deepest ambient layer (z:1), no cursor interaction by design. Canvas-based, additive blend, edge-fade wrapping. Desktop-only, respects `prefers-reduced-motion`.
- **Obsidian Veil** — Full-viewport monolith overlay that fractures to reveal project chapters in the Purple Reign showcase. Six irregular polygon shards tile the viewport as a solid black surface. As the user scrolls past the hero, amethyst glow traces the fracture lines via `drop-shadow` on `clip-path` shapes, then shards fly apart with staggered delays and directional rotation while gold/amethyst scatter particles bloom from the fracture intersection points. Two-phase scroll-driven choreography (glow at 50%, shatter at 70%) sequences after the crystal fracture for layered dramatic impact. CSS-only animation, zero extra JS modules. Respects `prefers-reduced-motion`.
- **Amethyst Aperture** — Cinematic camera-iris reveal on the portfolio hero. A `clip-path: circle()` animation opens from center to reveal the creative director's identity — gold serif name, self-drawing divider, amethyst role tagline — with 6-stage staggered timing that layers with the existing glitch animations. Brushed-metal texture overlay. Respects `prefers-reduced-motion`.
- **Void Scroll** — Global cyberpunk scrollbar theme (6px neon-cyan thumb, amethyst on active) replaces all default browser scrollbars. Every window gains a 2px scroll-progress indicator at its top edge — a luminous bar that fills left-to-right with a radial glow at the leading tip. MutationObserver detects dynamically spawned windows; ResizeObserver handles async content. rAF-throttled. Respects `prefers-reduced-motion`.
- **Arc Reactor** — Active window focus effect inspired by Stark Industries circuitry. A racing energy trace (gold→amethyst→cyan conic gradient) orbits the active window's titlebar border via CSS `@property` animated rotation, while four corner energy nodes pulse at staggered intervals. The effect activates on window focus and deactivates on blur, making window switching feel like powering up terminals in a sci-fi command center. CSS `mask-composite: exclude` carves the gradient into a thin border ring — zero JS animation loops. MutationObserver for dynamic windows. Respects `prefers-reduced-motion`.
- **Phantom Keys** — Holographic keystroke projections. Typing on the desktop surface spawns brief, glowing characters that float upward and dissolve — like Tony Stark's projected holographic keyboard. Characters materialize at the viewport's bottom center with horizontal jitter, rise 120px with lateral drift via CSS custom properties (`--drift-x`), and fade through blur. Gold/amethyst two-tone palette, JetBrains Mono font, 60ms cooldown with a 6-element pool cap to prevent GPU saturation. Only fires on printable keys outside inputs/textareas/contentEditable regions. Respects `prefers-reduced-motion`.
- **Holographic Card Tilt** — Project cards respond to the cursor with 3D perspective tilt (±8°) and a holographic light sweep. A gold-to-amethyst radial gradient follows the cursor across the card surface via `mix-blend-mode: screen`, blueprint corner markers illuminate with gold glow, and cards spring back with `--ease-decel` on leave. Uses `relatedTarget`-aware `mouseleave` handling to prevent flicker when crossing internal child element boundaries. Event-delegation-based for dynamic cards. Desktop-only, respects `prefers-reduced-motion`.
- **Cursor Trails** — Particle effects with PlayStation/chakra symbols. Lazy-initialized, throttled to 30fps.
- **Toast Notifications** — Non-blocking notification queue with success/error/warning/info types, auto-dismiss progress bar, hover-to-pause, and `aria-live` screen reader support.
- **Easter Eggs** — Konami code, triple-click glitch pulse, type "418" for teapot, `Ctrl+Shift+V` for system info, 18 terminal sass commands.

### Desktop Icons (21)

| Icon | Type | What It Does |
|------|------|-------------|
| **ABOUT_ME.exe** | Window | Bio, role, location, color-coded skills grid |
| **RESUME** | Window | PDF viewer |
| **CONNECT** | Window | Contact form with validation |
| **LINKEDIN** | External | Opens LinkedIn profile |
| **SKILLS_MATRIX** | Window | Interactive skills visualization |
| **GITHUB_OPS** | Window | Live GitHub API integration |
| **PORTFOLIO** | Window | Curated 5-project featured showcase with tech badges, live demo links, and rich cards |
| **APPLICATIONS** | Window | 33 real projects across 7 categories with DEPLOYED/SOURCE badges, Lab Notes click-to-reveal diagnostics, and classified dossier declassification reveals (scan-line sweep + ACCESS GRANTED stamp). Top category surfaces hackathon submissions and other selected credentials. |
| **DEV_TERMINAL** | Window | Fake terminal with 18 sass commands (`neofetch`, `cowsay`, `matrix`...) |
| **Vibe_Coder.exe** | External | Browser-based game — deployed project link |
| **IMG_GEN.ai** | External | AI image generation tool — deployed project link |
| **ARCADE** | Window | Many Roads, Speed Keys and One Lesson run inside the OS; Bodies In Boxes opens its own tab |
| **SHOWCASE.mp4** | Lightbox | Featured video showcase |
| **MUSIC_VIDEOS** | External | Music video portfolio |
| **SETTINGS** | Window | Theme, wallpaper, sound, cursor trail toggles |
| **NOTES** | Window | Sticky notes with 5 color themes, localStorage persistence, auto-save |
| **FOCUS_TIMER** | Window | Pomodoro timer with canvas ring, 3 presets (25/50/90 min), session stats |
| **CALC.exe** | Window | Cyberpunk calculator with keyboard input, expression chaining, glass UI |
| **WEATHER** | Window | Live weather with geolocation, current conditions, 3-day forecast via Open-Meteo |
| **SYS_MONITOR** | Window | Live FPS graph, heap usage, DOM count, network info, uptime |
| **TROPHIES.exe** | Window | Achievement system — 10 unlockable trophies for exploring the OS (explorer, speed demon, night owl, completionist...) |

### Security (Hardened Across v3.1–v3.57.2)

- All `innerHTML` routed through DOMPurify (SRI hash on CDN) — including window content, titlebar icons, taskbar icons, and start menu items
- HTTP security headers on every page (CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy), written in `vercel.json` and served by Cloudflare
- URL injection prevention — allowlist-based router, CSS breakout stripping
- `State.setWallpaper()` validates URLs through `Sanitize.url()` before localStorage persistence — prevents stored CSS injection via localStorage poisoning; gradient tokens validated against an explicit allowlist; `data:image/` URIs restricted to safe MIME types (png, jpeg, gif, webp)
- `Sanitize.attr()` allowlists only safe raster `data:image/` MIMEs (png, jpeg, gif, webp) — blocks svg+xml, Flash, and all non-image data: URIs; returns control-char-stripped output to prevent validation/output mismatch (CWE-116)
- `Sanitize.url()` enforced on all `href`/`src` attributes sourced from external data (project links, media posters, GitHub avatars, lightbox images) — blocks `blob:`, `ftp:`, and other dangerous URI schemes
- `Sanitize.cssUrl()` strips CSS-breaking characters (`'`, `"`, `(`, `)`, `;`, `\`) from URLs embedded in CSS `url('...')` contexts — prevents stored CSS injection via crafted backup imports
- Prototype pollution protection on all `localStorage` reads — `loadJSON()` strips `__proto__`/`constructor`/`prototype` + legacy mutation methods (`__defineGetter__`, `__defineSetter__`, `__lookupGetter__`, `__lookupSetter__`) from every parsed value; depth-limited to 20 levels to prevent stack overflow DoS (CWE-674)
- Admin Dashboard renders all tab content through `Sanitize.setHTML()` (defense-in-depth against future template injection)
- CSP `connect-src` allowlists only known API origins (GitHub, Open-Meteo, Passion API) — stale wildcards removed
- All external API fetches protected by `AbortController` timeout (8s) via shared `fetchWithTimeout` — prevents frozen interfaces on slow/unreachable APIs
- localStorage `JSON.parse` wrapped in try/catch with fallbacks
- SVG content sanitized before DOM insertion
- CSP `img-src` locked to explicit GitHub asset domains
- YouTube/Vimeo video ID regex validation — blocks injection via crafted embed URLs
- Direct `<video>` sources validated through `Sanitize.url()` — blocks `javascript:`, `data:`, `blob:` URI schemes from admin-editable media entries
- Iframe `sandbox="allow-scripts allow-same-origin allow-presentation"` on all video embeds — blocks top-navigation, form submission, and popups
- Navigator API values HTML-escaped before innerHTML interpolation (defense-in-depth against extension/polyfill mutation)
- Weather widget validates API response shape and coordinate inputs
- GitHub API response shape validation — rejects malformed cache/API data before rendering
- `rel="noopener noreferrer"` on all `target="_blank"` links — prevents tabnapping
- Contact form input length limits (name 100, email 254, message 2000) — prevents mailto URI abuse
- All `Sanitize.*()` inputs capped at 500KB (`MAX_INPUT_LENGTH`) — prevents ReDoS and algorithmic-complexity attacks on sanitization functions (CWE-400)
- Terminal `cat` command uses `Object.hasOwn()` instead of bracket-notation — prevents prototype property leakage (CWE-1321)
- `openExternal()` rejects URLs exceeding 2048 characters — caps input before `window.open()` processing
- Terminal command history bounded at 100 entries — prevents unbounded memory growth in long sessions (CWE-770)
- Desktop icon, dock icon, and properties window rendering sanitized at point-of-use — `Sanitize.hexColor()` for colors, `Sanitize.text()` for labels/IDs, `Sanitize.url()` for SVG icon paths (defense-in-depth against stored XSS via localStorage-backed desktop items)

### Accessibility (WCAG)

- `aria-live` regions for screen reader announcements
- Focus trapping in modals, lightbox, login, welcome, and tour overlays
- Skip-link for keyboard users
- 44px minimum touch targets on mobile
- `prefers-reduced-motion` respected globally
- ESC key priority chain: modal > lightbox > tour > window

### Performance

- Animation loops auto-pause when tab is hidden (`visibilitychange` API)
- State decoupled from FX via `CustomEvent` observer pattern
- Lazy-loaded modules (terminal, GitHub, skills, galaxy background — only fetched when needed)
- InteractionEngine throttled to 30fps; Aurora to ~24fps
- Zero `backdrop-filter` on desktop icons (pure GPU cost, zero visual payoff on dark backgrounds)
- Clean timer/RAF lifecycle — clock intervals, taskbar clocks, ambient timers, drag-inertia frames, and lightbox pan state properly cleared on teardown and re-init

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `?` | Show keyboard shortcuts overlay |
| `Cmd+K` / `Ctrl+K` | Open command palette |
| `ESC` | Close active overlay (priority: modal > lightbox > tour > window) |
| `←` `→` | Navigate lightbox images |
| `Tab` / `Shift+Tab` | Cycle focus within trapped overlays |
| `↑↓` `Enter` | Navigate and select in command palette |
| `Ctrl+Shift+V` | System info easter egg |
| `↑↑↓↓←→←→BA` | Konami code easter egg |
| Triple-click desktop | Glitch pulse effect |
| Type `418` | I'm a teapot |

## Project Health

| Metric | Value |
|--------|-------|
| **Test Coverage** | 607 tests across 33 files (vitest + jsdom) |
| **Security** | DOMPurify on all innerHTML, 10 HTTP headers, CSP, SRI |
| **Accessibility** | WCAG focus trapping, aria-live, skip-link, reduced-motion |
| **Performance** | Lazy-loaded modules, RAF pausing, 30fps-throttled FX |
| **Lint** | 0 ESLint warnings, Prettier-formatted |
| **Bundle** | 132 kB main chunk, code-split lazy modules |

## Deep Dive: 3D Icon Tilt (`icon-tilt.js`)

The desktop icons respond to cursor proximity with a gyroscopic 3D perspective tilt — a small module (83 LOC) that punches well above its weight in perceived polish. Here's how it works under the hood.

### The Math

Every icon tracks its center relative to the viewport. On `mousemove`, the cursor position is normalized to a `−1…1` coordinate space:

```
          −1
           │
  −1 ──────┼────── +1     nx = (clientX − centerX) / halfWidth
           │               ny = (clientY − centerY) / halfHeight
          +1
```

These normalized values drive two things:

1. **Tilt angles** — `rotateY(nx × 18°)` and `rotateX(−ny × 18°)`. The Y-axis tracks horizontal movement, X-axis tracks vertical (inverted so the icon tilts *toward* the cursor, not away).
2. **Light bloom position** — The `::before` pseudo-element renders a `radial-gradient` spotlight. Its center shifts *opposite* to the tilt (`50% + n × 30%`), simulating overhead lighting — when the icon tilts left, the light appears to come from the right. This sells the 3D illusion.

### CSS Architecture

The JS never touches `transform` directly. Instead it writes four CSS custom properties:

| Property | Default | Range | Purpose |
|----------|---------|-------|---------|
| `--tilt-x` | `0deg` | ±18° | X-axis rotation |
| `--tilt-y` | `0deg` | ±18° | Y-axis rotation |
| `--bloom-x` | `50%` | 20–80% | Light bloom horizontal |
| `--bloom-y` | `50%` | 20–80% | Light bloom vertical |

CSS consumes them via `transform: perspective(600px) rotateX(var(--tilt-x)) rotateY(var(--tilt-y))` on `.desktop-icon-box`, and `radial-gradient(circle at var(--bloom-x) var(--bloom-y), ...)` on the `::before` pseudo-element. This separation means the effect is entirely CSS-removable — delete the custom properties and the icons fall back to flat, zero-breakage.

### Why It Feels Right

- **`perspective(600px)`** — Close enough to create visible depth without fisheye distortion. Values below 400px warp aggressively; above 800px the tilt becomes imperceptible.
- **`will-change: transform`** — Promotes the element to its own compositor layer. The GPU handles the 3D transform instead of triggering layout/paint cycles.
- **`ease-out` transition on transform** — The icon follows the cursor with slight inertia on the way in, then springs back smoothly on `mouseleave` when all properties reset to defaults.
- **`MutationObserver`** — Auto-wires icons added dynamically to the DOM, so no manual re-init is needed when the desktop grid changes.

### Accessibility

The module checks `prefers-reduced-motion: reduce` at init and listens for live changes via `matchMedia.addEventListener('change')`. When reduced motion is active, `handleMove` early-returns — icons remain static. The bloom and tilt custom properties stay at their defaults, so the frosted glass appearance is preserved without any motion.

### Files

| File | Role |
|------|------|
| `js/icon-tilt.js` | Mouse tracking, coordinate math, custom property writes |
| `css/styles.css:1068–1111` | `.desktop-icon-box` transform + `::before` bloom gradient |
| `css/glass.css:464–465` | Glass system integration (tilt vars in glass transforms) |

---

## Why No Frameworks?

Not ideology. Proof of depth.

Routing, state management, component lifecycle, lazy loading, accessibility — everything you'd expect from a React/Next.js build — implemented against the raw DOM API. 76 hand-written modules that prove understanding of what frameworks abstract away.

**The constraint is the point.** Anyone can `npx create-next-app`. Building a desktop OS with draggable windows, GPU-composited glass, and WebGL backgrounds from scratch is a different conversation.

## Architecture

```
js/                                 # 76 ES modules, zero framework imports
├── main.js                         # Entry — orchestrates boot, lazy-loads FX
├── boot.js                         # Cinematic boot sequence
├── login.js                        # Lock screen + 3D wheel init
├── desktop.js                      # Icon grid, context menus, app launchers
├── windows.js                      # Window manager (drag, resize, z-index)
├── state.js                        # localStorage persistence + CustomEvent bus
├── router.js                       # History API deep-linkable routing
├── command-palette.js              # Cmd+K fuzzy-search launcher
├── data-loader.js                  # Centralized JSON fetcher with caching
├── dom-helpers.js                  # Shared utilities (PALETTE, initDesktopCanvas, createPointerTracker, isPageHidden, prefersReducedMotion, shouldSkipDesktopEffects, createDecorativeEl, getElementCenter, isElementVisible, isInViewport, openExternal, animateCounter, loadJSON, saveJSON, downloadJSON, loadBool, saveBool, createRevealSystem, createThrottledLoop, resizeCanvasDPR, bootstrapCanvasEffect, setCanvasEffectEnabled)
├── sanitize.js                     # DOMPurify wrapper
├── notifications.js                # Toast notification queue system
├── shortcuts-overlay.js            # Press ? to show all keyboard shortcuts
├── modal.js                        # Prompt/alert dialogs with focus trapping
├── focus-trap.js                   # WCAG focus trapping utility
├── lightbox.js                     # Image/video viewer (YouTube, Vimeo, MP4)
├── terminal.js                     # Dev terminal with 18 sass commands
├── github.js                       # Live GitHub API integration
├── skills.js                       # Interactive skills visualization
├── sticky-notes.js                 # Persistent sticky notes with color themes
├── pomodoro-timer.js               # Focus timer with canvas ring + work/break cycles
├── calculator.js                   # Glass calculator with keyboard input + expression chaining
├── system-monitor.js               # Live FPS, heap, DOM count dashboard
├── galaxy-background.js            # Three.js MMBN cyberspace grid
├── mahoraga-wheel-3d.js            # Three.js 3D wheel (60fps/30fps adaptive)
├── aurora.js                       # Aurora visual effects (~24fps throttled)
├── fx.js                           # Visual FX layer (~30fps throttled)
├── glyphs.js                       # Glyph rendering system
├── warp.js                         # Warp tunnel transition effect
├── loader.js                       # DOM-safe loading states
├── welcome.js                      # First-visit welcome overlay
├── tour.js                         # Interactive guided tour
├── mobile.js                       # Touch detection + responsive injection
├── startmenu.js                    # Start menu + system tray
├── admin.js                        # No-code content editor (console-only)
├── audiofx.js                      # Audio effects system
├── version.js                      # Single source of truth for app version
├── scroll-reveal.js                # IntersectionObserver scroll-triggered animations
├── parallax.js                     # Parallax depth engine (mouse + scroll + ambient drift)
├── dock-magnify.js                 # macOS-style dock icon magnification
├── ambient-system.js               # Live system telemetry simulation
├── weather.js                      # Geolocation weather widget (Open-Meteo)
├── achievements.js                 # Achievement state tracking + unlock logic
├── achievement-viewer.js           # Trophy display window renderer
├── code-viewer.js                  # Syntax-highlighted code panel renderer
├── gauntlet.js                     # About Me multi-stage scroll reveal (Unveiling Gauntlet)
├── galaxy-init.js                  # Three.js scene bootstrap + lazy-load orchestrator
├── digivice-intro.js               # Digivice-themed lock screen intro animation
├── purple-haze.js                  # Purple Rain reveal curtain transition
├── passion-chat.js                 # Passion AI chat integration
├── passion-live.js                 # Live status indicator
├── passion-ambient.js              # Ambient Passion API telemetry overlay
├── icon-tilt.js                    # 3D gyroscopic icon tilt (±18°) with light bloom
├── glitch-text.js                  # Chromatic aberration hover on window titles
├── catalyst-pulse.js               # Breathing energy field behind lock screen hero
├── sonar-pulse.js                  # Click-to-ping concentric ring effect
├── spectral-echo.js                # Window open materialization burst
├── phantom-reticle.js              # Spring-physics HUD targeting reticle
├── whispers.js                     # Ambient floating HUD data fragments
├── cipher-decode.js                # Holographic code materialization on scroll
├── neural-link.js                  # Luminous connection traces between icons
├── pulse-grid.js                   # Reactive ambient floor grid (canvas)
├── ambient-drift.js                # Luminous floating orbs (canvas)
├── cosmic-dust.js                  # Twinkling star-field particles (canvas)
├── interactions/
│   ├── engine.js                   # Orchestrator (30fps throttled)
│   ├── cursor-trail.js             # Particle cursor effects
│   ├── cursor-tracker.js           # Mouse position tracking
│   ├── cursor-reactive.js          # Reactive cursor animations
│   ├── sound-manager.js            # UI sound effects
│   ├── easter-eggs.js              # Konami, 418, glitch pulse
│   └── micro-interactions.js       # Hover/click micro-animations
│
css/                                # 50 modular stylesheets
├── variables.css                   # Design tokens (colors, spacing, fonts, motion easing, transition shorthands)
├── reset.css                       # Normalize + base resets
├── styles.css                      # Core layout, dock, desktop, icons
├── glass.css                       # Glassmorphism + backdrop-filter
├── windows.css                     # Window chrome, animations, states
├── galaxy.css                      # MMBN cyberspace theme
├── modal.css                       # Dialog overlays
├── forms.css                       # Input, button, validation styles
├── accessibility.css               # WCAG, reduced-motion, skip-link
├── mobile.css                      # Responsive breakpoints, touch targets
├── interactions.css                # Cursor, hover, micro-animation styles
├── command-palette.css             # Cmd+K launcher
├── system-monitor.css              # Performance dashboard gauges
├── notifications.css               # Toast notification queue
├── shortcuts-overlay.css           # Keyboard shortcuts overlay
├── sticky-notes.css                # Sticky notes card grid
├── pomodoro-timer.css              # Focus timer ring and controls
├── calculator.css                  # Calculator glass keypad and display
├── portfolio.css                   # Featured project showcase cards
├── welcome.css                     # First-visit overlay
├── tour.css                        # Guided tour steps
├── loading.css                     # Boot sequence, spinners
└── admin.css                       # Content editor panel
├── achievements.css                # Trophy display and unlock animations
├── code-viewer.css                 # Syntax-highlighted panel styles
├── gauntlet.css                    # Unveiling Gauntlet multi-stage scroll
├── purple-haze.css                 # Purple Rain reveal curtain
├── passion.css                     # Passion AI integration styles
├── weather.css                     # Weather widget conditions + forecast
├── signature-accents.css           # Gold HUD corner brackets + focus flash
├── whispers.css                    # Ambient floating HUD fragments
├── sonar-pulse.css                 # Click-to-ping concentric rings
├── catalyst-pulse.css              # Breathing energy field glow
├── phantom-reticle.css             # Spring-physics targeting reticle
├── glitch-text.css                 # Chromatic aberration title hover
├── spectral-echo.css               # Window open materialization burst
├── cipher-decode.css               # Holographic code materialization
├── neural-link.css                 # Icon connection traces
├── pulse-grid.css                  # Reactive floor grid canvas container
├── ambient-drift.css               # Floating orbs canvas container
├── cosmic-dust.css                 # Star-field canvas container
│
tests/                              # 607 vitest tests across 33 files
├── sanitize.test.js                # XSS sanitization (54 tests)
├── state.test.js                   # State persistence + events (17 tests)
├── state-toggles.test.js           # Auto-generated boolean toggles (14 tests)
├── data-loader.test.js             # JSON fetch + cache (9 tests)
├── router.test.js                  # Path validation + routing (12 tests)
├── focus-trap.test.js              # Tab cycling + cleanup (7 tests)
├── lightbox.test.js                # Video ID validation + sandbox (20 tests)
├── dom-helpers.test.js             # openExternal, animateCounter, loadJSON, saveJSON, downloadJSON (21 tests)
├── dom-helpers-edge.test.js        # el(), visibility, viewport, protocol edges (27 tests)
├── modal.test.js                   # Dialog init, dismiss, prompt, alert (18 tests)
├── command-palette.test.js         # Fuzzy search, keyboard nav, ARIA, execute (22 tests)
├── mobile.test.js                  # Device detection, viewport meta, mobile styles (11 tests)
├── github.test.js                  # API response validation (7 tests)
├── github-stats.test.js            # GitHub stats display + error handling (12 tests)
├── windows.test.js                 # Window manager, titlebar, cascade, content (65 tests)
├── desktop-utils.test.js           # Desktop utilities + DOMPurify fallback (23 tests)
├── scroll-reveal.test.js           # IntersectionObserver, MutationObserver, WeakSet dedup (9 tests)
├── notifications.test.js           # Toast queue, auto-dismiss, hover pause/resume, a11y (17 tests)
├── calculator.test.js              # Glass calculator input + expression chaining (12 tests)
├── terminal.test.js                # Terminal command parsing + sass responses (15 tests)
├── dock-magnify.test.js            # Dock magnification Gaussian falloff (8 tests)
├── icon-tilt.test.js               # 3D tilt coordinate math + reduced-motion (10 tests)
├── glitch-text.test.js             # Chromatic aberration wiring + MutationObserver (9 tests)
├── phantom-reticle.test.js         # Reticle spring physics + element snapping (11 tests)
├── desktop-effects.test.js         # v3.59–v3.63 surface FX logic cores (31 tests)
└── smoke.test.js                   # Critical path integration: DOM, routing, contact form, responsive (27 tests)
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Core** | HTML5, CSS3 (custom properties, glassmorphism), JavaScript ES6 modules |
| **3D** | Three.js (galaxy background, Mahoraga wheel) |
| **Security** | DOMPurify 3.0.8 (SRI), security headers from `vercel.json` |
| **Build** | Vite 7.x |
| **Test** | Vitest 4.x, jsdom |
| **Lint** | ESLint 9.x, Prettier |
| **Deploy** | Cloudflare Workers with static assets |
| **Fonts** | Tomorrow, Orbitron, JetBrains Mono (Google Fonts) |

**Zero framework dependencies.** Vanilla JavaScript core — Three.js for 3D, DOMPurify for XSS protection.

## Browser Support

Chrome 61+ · Firefox 60+ · Safari 11+ · Edge 79+

## Development

```bash
npm run dev       # Vite dev server (localhost:5173)
npm run build     # Production build to dist/
npm run preview   # Preview production build
npm run test      # Run vitest
npm run lint      # ESLint
npm run format    # Prettier
```

The project uses **Vite** for dev/build, **Vitest** + **jsdom** for testing, and **ESLint** + **Prettier** for code quality. `package.json` lists two runtime dependencies: `@vercel/analytics`, imported by `js/main.js` into the browser bundle, and `@anthropic-ai/sdk`, used only by the serverless routes in `api/`. Everything else is dev tooling.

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

### Local Preview (Production Build)

```bash
npm run build      # Vite build → dist/
npm run preview    # Serve dist/ on localhost:4173
```

### Environment Notes

- No `.env` file is needed to run the pages. Without the Worker, `/api/*` does not answer: the chat and the live booking times stay empty.
- The Service Worker (`sw.js`) caches assets locally with network-first for navigation and LRU eviction at 150 entries

## Documentation

| Document | Description |
|----------|-------------|
| [DOCUMENTATION.md](DOCUMENTATION.md) | Complete user guide — desktop apps, keyboard shortcuts, customization, deployment |
| [ADMIN_DASHBOARD_GUIDE.md](ADMIN_DASHBOARD_GUIDE.md) | No-code content editor (console-only) |
| [EASTER_EGGS_GUIDE.md](EASTER_EGGS_GUIDE.md) | All hidden easter eggs and secret interactions |
| [CHANGELOG.md](CHANGELOG.md) | Full version history from v1.0 to present |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture — all 76 modules, dependency graph, init sequence |
| [docs/GLOSSARY.md](docs/GLOSSARY.md) | Terminology and codebase glossary |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Common issues and solutions |
| [docs/anthropic-claude-code-marketing-ops.md](docs/anthropic-claude-code-marketing-ops.md) | Case study: Anthropic's marketing team using Claude Code for ad ops |
| [docs/research-bloomberg-terminal-analogy.md](docs/research-bloomberg-terminal-analogy.md) | Bloomberg Terminal analogy for AI-assisted development |
| [docs/research-cursor-poach-boomerang.md](docs/research-cursor-poach-boomerang.md) | Cursor poached Claude Code's leads; Anthropic hired them back in 14 days |

## License

MIT, see [LICENSE](LICENSE).

---

<div align="center">

**No frameworks. No dependencies. No excuses.**

[▸ Live Demo](https://jamesdare.com) · [Source](https://github.com/DareDev256/portfolio-os) · [Changelog](CHANGELOG.md)

</div>
