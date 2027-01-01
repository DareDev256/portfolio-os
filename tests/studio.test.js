/* THE STUDIO (4.65.0).
 *
 * What these pin:
 *   - the studio reads its crew from the Monitor's own markup: 16 sources, in
 *     switcher order, each with a role, a tool it can hold and a slate;
 *   - the text mirror for crawlers names the same crew in the same order;
 *   - no figure on the page is typed: every [data-fig] ships as a dash and is
 *     a key figures.json actually generates, and a missing key renders a dash;
 *   - every number carries its age, and an old file says how old;
 *   - the terminal escapes what a visitor types and its links land on real pages;
 *   - /os only points its exit at the studio when the visitor came from it.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCrew, fillFigures, textOf, fig, asOfLabel, isNightShift, torontoHour, GATES, DASH } from '../js/studio/slates.js';
import { createTerminal, OPEN, LINKS } from '../js/studio/terminal.js';
import { TOOL_IDS, MOTION } from '../js/studio/tools3d.js';
import { TOOLS } from '../js/crew.js';
// existsSync comes from the node:fs import further down (imports hoist).
import { SERVED, promoteStudio } from '../tools/promote-studio.mjs';

const root = resolve(import.meta.dirname, '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');
const parse = (html) => new DOMParser().parseFromString(html, 'text/html');
const home = parse(read('index.html'));
const studio = parse(read('studio/index.html'));
const gate = parse(read('gate/index.html')); // the home page from 4.88 to 4.144, kept at /room
const space = parse(read('void/index.html')); // the home page since 5.0.0
const figs = JSON.parse(read('public/data/figures.json'));
/* The hidden studio read its crew from the Monitor of 4.62 to 4.105. That page is kept as a fixture: the studio's own
 * page is open again at /old since 5.0.0 and reads the served copy of it. */
const crewPage = parse(read('tests/fixtures/studio-crew.html'));
const crew = parseCrew(crewPage);

describe('crew read from the Monitor', () => {
    it('finds all 16 sources in switcher order', () => {
        const ids = [...crewPage.querySelectorAll('.src[data-src]')].map((b) => b.dataset.src);
        expect(crew).toHaveLength(16);
        expect(crew.map((c) => c.id)).toEqual(ids);
        expect(crew.map((c) => c.n)).toEqual(ids.map((_, i) => i + 1));
    });

    it('gives every crew member a role, a tint and a slate with a what line', () => {
        for (const c of crew) {
            expect(c.role, c.id).toMatch(/\S/);
            expect(c.tint, c.id).toMatch(/^#[0-9a-f]{6}$/i);
            expect(c.what, `${c.id} has no .what in its take`).not.toBeNull();
            expect(textOf(c.what, figs.figures).length, c.id).toBeGreaterThan(20);
        }
    });

    it('can put a 3D tool in every hand the Monitor draws', () => {
        for (const c of crew) expect(TOOL_IDS, `${c.id} holds ${c.tool}`).toContain(c.tool);
        for (const id of TOOL_IDS) expect(TOOLS[id], id).toBeDefined();
        for (const id of TOOL_IDS) expect(MOTION[id], id).toBeDefined();
    });

    it('strips THE CALL label from the call line', () => {
        const c = crew.find((x) => x.id === 'fcp');
        expect(c.call.textContent).not.toMatch(/THE CALL/);
        expect(c.call.textContent).toMatch(/Strangers adopted it/);
    });

    it('returns no crew, not a guess, when the switcher is missing', () => {
        expect(parseCrew(parse('<main><p>moved</p></main>'))).toEqual([]);
    });
});

describe('the text mirror', () => {
    it('names the same crew, in the same order, as the Monitor', () => {
        const items = [...studio.querySelectorAll('#mirror li')].map((li) => [li.dataset.src, li.textContent.trim()]);
        expect(items).toEqual(crew.map((c) => [c.id, `${c.role}: ${c.scene}`]));
    });
});

describe('figures', () => {
    it('ships every studio figure as a dash, never a typed number', () => {
        const els = [...studio.querySelectorAll('[data-fig]')];
        expect(els.length).toBeGreaterThan(8);
        for (const el of els) expect(el.textContent.trim(), el.dataset.fig).toBe(DASH);
    });

    it('reads only keys figures.json generates', () => {
        const keys = new Set([...studio.querySelectorAll('[data-fig]')].map((el) => el.dataset.fig));
        for (const g of GATES) keys.add(g.big);
        ['stars', 'pypiVersion', 'wikiReverted', 'wikiRevertSample', 'bibRuns', 'bibVersion', 'siteVersion', 'passionVersion', 'repos', 'jobs', 'clientSites', 'clientSitesUp', 'installs'].forEach((k) => keys.add(k));
        for (const k of keys) expect(figs.figures, `figures.json has no "${k}"`).toHaveProperty(k);
    });

    it('fills what it has and dashes what it does not', () => {
        const d = parse('<p><span data-fig="repos">x</span> <span data-fig="nope">y</span></p>');
        const missing = fillFigures(d, { repos: '130' });
        expect(d.querySelector('[data-fig=repos]').textContent).toBe('130');
        expect(d.querySelector('[data-fig=nope]').textContent).toBe(DASH);
        expect(missing).toEqual(['nope']);
        expect(fig({}, 'repos')).toBe(DASH);
        expect(fig(null, 'repos')).toBe(DASH);
    });

    it('fills a stat whose own element carries the figure', () => {
        const fcp = crew.find((c) => c.id === 'fcp');
        const stars = fcp.stats.find((s) => s.label === 'stars');
        expect(textOf(stars.value, figs.figures)).toBe(String(figs.figures.stars));
        const d = parse('<dd data-fig="repos">x</dd>').body.firstChild;
        fillFigures(d, { repos: '130' });
        expect(d.textContent).toBe('130');
    });

    it('labels a source with no date by its kind, as the Monitor does', () => {
        expect(crew.find((c) => c.id === 'agent').date).toBe('LOG');
    });

    it('fills a slate from the live file', () => {
        const agent = crew.find((c) => c.id === 'agent');
        expect(textOf(agent.what, figs.figures)).toContain(`${figs.figures.repos}-repo`);
        expect(textOf(agent.what, {})).toContain(`${DASH}-repo`);
    });
});

describe('age', () => {
    const now = new Date('2026-11-13T05:00:00Z');
    it('stamps a fresh file with its Toronto time and no age', () => {
        expect(asOfLabel('2026-11-12T14:42:17Z', now)).toMatch(/^as of Nov 12, 9:42 AM ET$/);
    });
    it('says how old a stale file is', () => {
        expect(asOfLabel('2026-11-09T14:42:17Z', now)).toMatch(/3 days old$/);
    });
    it('admits a missing or broken stamp', () => {
        expect(asOfLabel(null, now)).toBe('figures unavailable');
        expect(asOfLabel('not a date', now)).toBe('figures unavailable');
    });
    it('runs the night shift from 20:00 to 06:00 Toronto', () => {
        expect([19, 20, 23, 0, 5, 6].map(isNightShift)).toEqual([false, true, true, true, true, false]);
        expect(torontoHour(new Date('2026-11-13T05:00:00Z'))).toBe(0);
    });
});

describe('terminal', () => {
    const t = () => createTerminal({ crew: () => crew, figures: () => figs.figures, asOf: () => 'as of test', now: () => new Date('2026-11-13T05:00:00Z') });

    it('escapes what the visitor typed', () => {
        const r = t().run('cat <img src=x onerror=alert(1)>');
        expect(r.html).not.toMatch(/<img/);
        expect(t().run('<script>').html).not.toMatch(/<script>/);
    });

    it('lists the crew and fills neofetch from figures.json', () => {
        expect(t().run('crew').html).toContain('fcp-mcp-server');
        expect(t().run('neofetch').html).toContain(String(figs.figures.repos));
        const empty = createTerminal({ crew: () => [], figures: () => ({}), asOf: () => '' });
        expect(empty.run('neofetch').html).toContain(DASH);
        expect(empty.run('crew').html).toMatch(/did not load/);
    });

    it('answers sudo hire james with the call sheet', () => {
        expect(t().run('sudo hire james').html).toContain('href="/#call"');
        expect(t().run('sudo rm -rf /').html).toMatch(/1st AD/);
    });

    it('opens /os through the studio door and exits on exit', () => {
        expect(t().run('open os').action).toEqual({ type: 'open', href: '/os?from=studio' });
        expect(t().run('exit').action).toEqual({ type: 'exit' });
        expect(t().run('clear').action).toEqual({ type: 'clear' });
    });

    it('completes commands and file names', () => {
        const term = t();
        expect(term.complete('neo').value).toBe('neofetch ');
        expect(term.complete('cat ab').value).toBe('cat about.txt');
        expect(term.complete('c').options).toEqual(['cat', 'crew', 'clear']);
    });

    it('links only to pages the build ships or the outside world', () => {
        const vite = read('vite.config.js');
        const internal = [...LINKS.map(([, u]) => u), ...Object.values(OPEN)].filter((u) => u.startsWith('/')).map((u) => u.split(/[?#]/)[0]);
        // Served path -> source file (4.69.0: the studio is /, the Monitor /monitor).
        const pages = { '/': 'void/index.html', '/monitor': 'index.html', '/os': 'os/index.html' };
        for (const p of internal) {
            expect(pages[p], `${p} is not a known page`).toBeDefined();
            expect(vite).toContain(`'${pages[p]}'`);
        }
    });
});

describe('the way in and out', () => {
    it('has put the front pages of before away: they lead to the void and nothing of them is served (6.2.0)', async () => {
        const { default: worker } = await import('../cf/worker.mjs');
        const asked = [], shelf = { ASSETS: { fetch: (r) => { asked.push(new URL(r.url ?? r).pathname); return new Response('page', { status: 200, headers: { 'content-type': 'text/html' } }); } } };
        const ask = (p) => worker.fetch(new Request(`https://www.jamesdare.com${p}`), shelf);
        for (const p of ['/room', '/room/', '/old', '/old/', '/gate', '/gate/index.html', '/studio', '/studio/x', '/os', '/os/about']) {
            const r = await ask(p);
            expect([r.status, r.headers.get('location')], p).toEqual([302, 'https://www.jamesdare.com/']);
        }
        for (const p of ['/james-mock/james-j5.glb', '/james-mock/sandra.glb', '/assets/studio/shoot-james.bin', '/assets/gate/throne.glb']) expect((await ask(p)).status, p).toBe(404);
        expect(asked).toEqual([]);
        expect((await ask('/james-mock/james-shadow.glb')).status).toBe(200);
        // The Worker only sees the paths this list names, and the pages themselves are still in the repository.
        for (const p of ['/old', '/room', '/os']) expect(read('cf/wrangler.jsonc')).toContain(`"${p}", "${p}/*"`);
        for (const file of ['studio/index.html', 'gate/index.html', 'os/index.html']) expect(read(file).length).toBeGreaterThan(1000);
    });

    it('gives the studio at /old the crew it was built for', () => {
        expect(read('js/studio.js')).toMatch(/CREW_URL = '\/assets\/studio\/crew\.html'/);
        expect(read('public/assets/studio/crew.html')).toBe(read('tests/fixtures/studio-crew.html'));
    });

    it('builds the void and serves it at /, the room at /room, the Monitor at /monitor, the studio at /old', () => {
        expect(read('vite.config.js')).toContain("studio: resolve(import.meta.dirname, 'studio/index.html')");
        expect(read('vite.config.js')).toContain("gate: resolve(import.meta.dirname, 'gate/index.html')");
        expect(SERVED).toEqual({ 'void/index.html': 'index.html', 'gate/index.html': 'room/index.html', 'index.html': 'monitor/index.html', 'studio/index.html': 'old/index.html' });
        for (const old of [studio, gate]) expect(old.querySelector('meta[name=robots]').getAttribute('content')).toBe('noindex');
        const v = JSON.parse(read('vercel.json'));
        // Old /studio links land on the studio; nothing still rewrites to a /studio file the build no longer ships.
        expect(v.redirects).toContainEqual({ source: '/studio', destination: '/old', permanent: false });
        expect(v.redirects).toContainEqual({ source: '/studio/:path*', destination: '/old', permanent: false });
        expect(v.rewrites.filter((r) => r.destination.startsWith('/studio'))).toEqual([]);
        expect(v.rewrites).toContainEqual({ source: '/monitor', destination: '/monitor/index.html' });
        // The old James OS routes (/about, /work, /resume...) were always the content page: they stay on the Monitor.
        const legacy = v.rewrites.find((r) => r.source.includes('about|work'));
        expect(legacy.destination).toBe('/monitor/index.html');
    });

    it('moves the four pages in the bundle, and refuses a bundle missing any', () => {
        const gen = promoteStudio().generateBundle.handler;
        const bundle = { 'index.html': { fileName: 'index.html', who: 'monitor' }, 'studio/index.html': { fileName: 'studio/index.html', who: 'studio' }, 'os/index.html': { fileName: 'os/index.html', who: 'os' }, 'gate/index.html': { fileName: 'gate/index.html', who: 'gate' }, 'void/index.html': { fileName: 'void/index.html', who: 'void' } };
        gen.call({ error: (m) => { throw new Error(m); } }, {}, bundle);
        expect(Object.keys(bundle).sort()).toEqual(['index.html', 'monitor/index.html', 'old/index.html', 'os/index.html', 'room/index.html']);
        expect(bundle['index.html']).toMatchObject({ who: 'void', fileName: 'index.html' });
        expect(bundle['room/index.html']).toMatchObject({ who: 'gate', fileName: 'room/index.html' });
        expect(bundle['monitor/index.html']).toMatchObject({ who: 'monitor', fileName: 'monitor/index.html' });
        const half = { 'index.html': { fileName: 'index.html' } };
        expect(() => gen.call({ error: (m) => { throw new Error(m); } }, {}, half)).toThrow(/must all be in the bundle/);
    });

    it('keeps the Monitor\'s identity in the room, with no typed figure', () => {
        expect(gate.querySelector('link[rel=canonical]').getAttribute('href')).toBe('https://www.jamesdare.com/room');
        expect(space.querySelector('meta[name=robots]')).toBeNull();
        expect(space.querySelector('link[rel=canonical]').getAttribute('href')).toBe('https://www.jamesdare.com');
        const ld = (doc) => JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent);
        const { name, ...rest } = ld(gate);
        const { name: legal, ...monitorRest } = ld(home);
        expect(name).toBe('James');
        expect(legal).not.toBe(name);
        expect(rest).toEqual(monitorRest);
        expect(gate.querySelector('meta[name=description]').getAttribute('content')).not.toMatch(/\d/);
        const og = gate.querySelector('meta[property="og:image"]').getAttribute('content');
        expect(og).toBe('https://www.jamesdare.com/thumbnails/og-gate.jpg');
        expect(existsSync(resolve(root, 'public', new URL(og).pathname.slice(1)))).toBe(true);
        // The Monitor moved: its canonical says where it lives now.
        expect(home.querySelector('link[rel=canonical]').getAttribute('href')).toBe('https://www.jamesdare.com/monitor');
    });

    it('says James, never a surname, in what a visitor reads', () => {
        const seen = [studio.querySelector('title'), studio.querySelector('#mast'), studio.querySelector('#mirror')].map((n) => n.textContent).join(' ');
        expect(seen).toMatch(/James/);
        expect(seen).not.toMatch(/Olusoga|\bDare\b/);
    });

    it('offers the hiring doors from the masthead: book, résumé, the Monitor', () => {
        const hrefs = [...studio.querySelectorAll('#mast .pills a')].map((a) => a.getAttribute('href'));
        expect(hrefs[0]).toBe('/book');
        expect(studio.querySelector('#mast .pills a.hot').getAttribute('href')).toBe('/book');
        expect(hrefs).toContain('/monitor');
        // The résumé opens through /cv: its file name carries the surname the page never shows.
        expect(hrefs).toContain('/cv');
        const cv = JSON.parse(read('vercel.json')).redirects.find((r) => r.source === '/cv');
        expect(cv.permanent).toBe(false);
        expect(existsSync(resolve(root, 'public', cv.destination.slice(1)))).toBe(true);
        expect(hrefs).not.toContain('/');
    });

    it('reads the crew it was built for, never from / (which is another page now)', () => {
        const js = read('js/studio.js');
        expect(js).toMatch(/const MONITOR_URL = '\/monitor';/);
        expect(js).toMatch(/fetch\(CREW_URL,/);
        expect(js).not.toMatch(/fetch\('\/'/);
    });

    it('sends a device with no WebGL to the Monitor instead of a blank home page', () => {
        const js = read('js/studio.js');
        const fallback = js.slice(js.indexOf("throw new Error('no context')"), js.indexOf('const small ='));
        expect(fallback).toMatch(/location\.replace\(`\$\{MONITOR_URL\}/);
        expect(studio.querySelector('#nogl a').getAttribute('href')).toBe('/monitor');
    });

    it('paints the name and the way to book before the set: the loader sits under the masthead', () => {
        const css = read('css/studio.css');
        const z = (sel) => Number(new RegExp(`\\n\\${sel} \\{[^}]*z-index: (\\d+)`).exec(css)?.[1]);
        expect(z('.load')).toBeLessThan(z('.mast'));
        expect(z('.nogl')).toBeGreaterThan(z('.mast'));
    });

    it('lists /monitor in the sitemap', () => {
        expect(read('public/sitemap.xml')).toContain('<loc>https://www.jamesdare.com/monitor</loc>');
    });

    it('lets the hidden attribute beat the stylesheet, so the no-WebGL card stays hidden', () => {
        // 4.65.0 shipped locally with .nogl { display: grid } overriding [hidden]: the
        // fallback card covered a working scene. Only a rendered check caught it.
        expect(read('css/studio.css')).toMatch(/\[hidden\]\s*\{\s*display:\s*none\s*!important;?\s*\}/);
    });

    it('carries no inline script, which the site CSP would block', () => {
        // JSON-LD is data, never executed, so the CSP does not apply to it.
        const inline = [...studio.querySelectorAll('script')].filter((s) => !s.getAttribute('src') && s.getAttribute('type') !== 'application/ld+json');
        expect(inline).toHaveLength(0);
    });
});

/* ------------------------------------------------------------------ 4.66.0: the baked set, real screens, the cast */
import { setLayout, stationPose, RISER, CENTER, THRONE, LAB, POSTER, FLAT, SOFTBOXES } from '../js/studio/layout.js';
import { setProblem, loadSet } from '../js/studio/set.js';
import { coverFit, screenKind, lowerThirds, feedFor } from '../js/studio/screens.js';
import { EXTRA_SLATES } from '../js/studio/cast.js';
import { existsSync, statSync, readdirSync } from 'node:fs';

const setJson = JSON.parse(read('public/assets/studio/set.json'));
const feeds = JSON.parse(read('public/assets/studio/feeds/manifest.json'));

describe('the baked set', () => {
    it('was baked for exactly the crew the Monitor has', () => {
        expect(setJson.stations).toBe(crew.length);
        expect(setJson.ids).toEqual(crew.map((c) => c.id));
        expect(setProblem(setJson, crew.length)).toBe('');
    });

    it('refuses a set baked for another crew size, or one that runs past its bin', () => {
        expect(setProblem(setJson, crew.length + 1)).toMatch(/baked for/);
        expect(setProblem(null, 16)).toBe('no manifest');
        const short = { ...setJson, bin: { ...setJson.bin, bytes: 100 } };
        expect(setProblem(short, crew.length)).toMatch(/runs past/);
    });

    it('ships every file set.json names, inside its size budget', () => {
        const bin = resolve(root, 'public/assets/studio', setJson.bin.file);
        expect(statSync(bin).size).toBe(setJson.bin.bytes);
        expect(setJson.bin.bytes).toBeLessThan(1_400_000);
        for (const t of Object.values(setJson.textures)) {
            const f = resolve(root, 'public/assets/studio', t.file);
            expect(existsSync(f), t.file).toBe(true);
            expect(statSync(f).size).toBeLessThan(1_200_000);
        }
    });

    it('decodes to the room it was modelled as (Int16 positions, three.js frame)', () => {
        const buf = readFileSync(resolve(root, 'public/assets/studio', setJson.bin.file));
        const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        const cyc = setJson.meshes.find((m) => m.name === 'cyc');
        const q = new Int16Array(ab, cyc.position, cyc.vertices * 3);
        const lo = [Infinity, Infinity, Infinity];
        const hi = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < q.length; i += 3) {
            for (let a = 0; a < 3; a++) {
                const v = cyc.center[a] + (cyc.half[a] * q[i + a]) / 32767;
                lo[a] = Math.min(lo[a], v);
                hi[a] = Math.max(hi[a], v);
            }
        }
        // floor at y 0 running to z 30 in front, the cove's wall at z -14 going up: Y is up, nothing rotated
        expect(lo[1]).toBeCloseTo(0, 2);
        expect(hi[1]).toBeGreaterThan(20);
        expect(hi[2]).toBeCloseTo(30, 1);
        expect(lo[2]).toBeCloseTo(-14, 1);
        expect(hi[0]).toBeCloseTo(46, 1);
        const idx = cyc.indexType === 'u32' ? new Uint32Array(ab, cyc.index, cyc.indices) : new Uint16Array(ab, cyc.index, cyc.indices);
        expect(Math.max(...idx)).toBeLessThan(cyc.vertices);
    });

    it('falls back to the hand-built set when the files are missing', async () => {
        const real = globalThis.fetch;
        globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => null });
        const warn = console.warn;
        console.warn = () => {};
        try {
            expect(await loadSet({}, {}, 16)).toBeNull();
        } finally {
            globalThis.fetch = real;
            console.warn = warn;
        }
    });
});

describe('the layout the bake and the page share', () => {
    it('puts half the crew on the floor and half on the riser, all facing the middle', () => {
        const L = setLayout(16);
        expect(L.stations).toHaveLength(16);
        expect(L.stations.filter((s) => s.back)).toHaveLength(8);
        for (const s of L.stations) {
            expect(s.y).toBe(s.back ? RISER.top : 0);
            const toC = Math.atan2(CENTER.x - s.x, CENTER.z - s.z);
            expect(s.ry).toBeCloseTo(toC, 6);
        }
    });

    it('keeps the throne, the lab and the inspo board clear of every station', () => {
        const poses = Array.from({ length: crew.length }, (_, i) => stationPose(i, crew.length));
        for (const p of [THRONE, LAB.robot, LAB.builder]) {
            for (const s of poses) expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeGreaterThan(2);
        }
        const gateEdges = [-2.6 - 0.85, 2.6 + 0.85];
        expect(POSTER.x + POSTER.w / 2).toBeLessThan(gateEdges[0]);
        expect(POSTER.x - POSTER.w / 2).toBeGreaterThan(-FLAT.w / 2);
    });
});

describe('the station screens', () => {
    it('reads what the Monitor plays for each source', () => {
        const by = Object.fromEntries(crew.map((c) => [c.id, c]));
        expect(by.fcp.clips.length).toBeGreaterThan(0);
        expect(by.sites.clips.length).toBe(by.sites.tags.length);
        expect(by.bib.still).toMatch(/\.jpg$/);
        expect(screenKind(by.fcp)).toBe('clips');
        expect(screenKind(by.bib)).toBe('still');
        expect(screenKind(by.registry)).toBe('graph');
        expect(screenKind(by.sixjutsu)).toBe('none');
    });

    it('has a small station copy of every clip on the Monitor', () => {
        const clips = [...new Set(crew.flatMap((c) => c.clips))];
        expect(clips.length).toBeGreaterThan(10);
        for (const clip of clips) {
            const copy = feeds.clips[clip];
            expect(copy, `${clip} has no station copy: run node tools/studio/make-feeds.mjs`).toBeDefined();
            expect(statSync(resolve(root, 'public', copy.slice(1))).size).toBeLessThan(statSync(resolve(root, 'public', clip.slice(1))).size);
            expect(feedFor(clip, feeds)).toBe(copy);
        }
        expect(feedFor('/x.mp4', feeds)).toBe('/x.mp4');
    });

    it('crops footage to fill the screen without stretching it', () => {
        const wide = coverFit(1280, 720, 5 / 3);
        expect(wide.ry).toBe(1);
        expect(wide.rx).toBeCloseTo((5 / 3) / (16 / 9), 6);
        expect(wide.ox).toBeCloseTo((1 - wide.rx) / 2, 6);
        const tall = coverFit(640, 640, 5 / 3);
        expect(tall.rx).toBe(1);
        expect(tall.ry).toBeCloseTo(0.6, 6);
    });

    it('fills every lower third from figures.json, with a dash for what is missing', () => {
        const fcp = crew.find((c) => c.id === 'fcp');
        expect(lowerThirds(fcp, figs.figures).join(' ')).toContain(String(figs.figures.stars));
        expect(lowerThirds(fcp, {}).join(' ')).toContain(DASH);
        // a stat with no value node at all still prints a dash, never a guess
        expect(lowerThirds({ kind: 'rec', scene: 'x', what: null, stats: [{ value: null, label: 'stars' }] }, {})).toEqual([`${DASH} stars`]);
        const agent = crew.find((c) => c.id === 'agent');
        const activity = JSON.parse(read('public/data/activity.json'));
        const lines = lowerThirds(agent, figs.figures, { activity });
        expect(lines.some((l) => l.includes(activity.events[0].label))).toBe(true);
        const reg = crew.find((c) => c.id === 'registry');
        const registry = JSON.parse(read('public/data/registry-graph.json'));
        expect(lowerThirds(reg, figs.figures, { registry })[0]).toContain(`${registry.totals.repos} repos`);
    });
});

describe('the cast', () => {
    it('says "James" and never a surname, and keeps personal names off the set', () => {
        const copy = JSON.stringify(EXTRA_SLATES);
        expect(copy).not.toMatch(/\bDare\b|Olusoga|Sandra/);
        for (const f of ['studio/index.html', 'js/studio.js', 'js/studio/cast.js', 'js/studio/screens.js', 'js/studio/terminal.js', 'js/studio/monarch.js', 'tools/studio/build_monarch.py']) {
            expect(read(f), f).not.toMatch(/\bDare\b|Olusoga|dare-studio/);
        }
    });

    it('has a slate for every set piece you can tap', () => {
        for (const id of ['throne', 'claude', 'passion', 'robot', 'poster', 'shoot']) {
            expect(EXTRA_SLATES[id].what.length, id).toBeGreaterThan(30);
            expect(EXTRA_SLATES[id].role, id).toMatch(/\S/);
        }
    });
});

/* THE WALK-IN (4.67.0): on a first visit the camera flies the lab, the Vegapunk
 * board and the throne, then lands on the wide shot. Any input hands it back. */
import { WALKIN, SHOTS, walkinPose, shouldWalkIn, WALKIN_AGAIN_MS } from '../js/studio/walkin.js';

describe('the walk-in', () => {
    // a stand-in camera: every shot sits at its own point, distance on x
    const AT = { robot: [-8, 1, -4], poster: [-4, 3, -7], throne: [9, 2, -9], james: [0, 1.7, 7.9], home: [0, 4.7, 12.3] };
    const shotFor = (name, dist = 0) => ({ pos: [AT[name][0] + dist, AT[name][1], AT[name][2]], look: AT[name] });

    it('opens on the lab, names the lab, the board, the throne and the director in that order, and lands home', () => {
        expect(walkinPose(0, shotFor).pos).toEqual(shotFor('robot', WALKIN[0].dist).pos);
        expect(walkinPose(0, shotFor).cap).toMatch(/robot lab/);
        const end = walkinPose(WALKIN[WALKIN.length - 1].t + 1, shotFor);
        expect(end.done).toBe(true);
        expect(end.pos).toEqual(AT.home);
        expect(end.cap).toBeNull();
        const caps = [];
        for (let t = 0; t < 10; t += 0.05) {
            const c = walkinPose(t, shotFor).cap;
            if (caps[caps.length - 1] !== c) caps.push(c);
        }
        expect(caps).toEqual(['Stage left · the robot lab', 'Back wall · Dr. Vegapunk', 'Back right · the throne', 'Front · the director', null]);
    });

    it('only names shots the page can frame, in time order, and is short', () => {
        for (let i = 0; i < WALKIN.length; i += 1) {
            expect(SHOTS).toContain(WALKIN[i].shot);
            if (i) expect(WALKIN[i].t).toBeGreaterThan(WALKIN[i - 1].t);
        }
        expect(WALKIN[WALKIN.length - 1].shot).toBe('home');
        expect(WALKIN[WALKIN.length - 1].t).toBeLessThanOrEqual(10);
    });

    it('never jumps: one frame moves the camera a little, never a cut', () => {
        let prev = walkinPose(0, shotFor).pos;
        let most = 0;
        for (let t = 1 / 60; t < 9; t += 1 / 60) {
            const p = walkinPose(t, shotFor).pos;
            most = Math.max(most, Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]));
            prev = p;
        }
        expect(most).toBeGreaterThan(0);
        expect(most).toBeLessThan(0.5);
    });

    it('plays once a month, never under reduced motion, and always on ?walkin', () => {
        const now = 1_800_000_000_000;
        expect(shouldWalkIn({ reduce: false, now })).toBe(true);
        expect(shouldWalkIn({ reduce: false, seenAt: 'junk', now })).toBe(true);
        expect(shouldWalkIn({ reduce: false, seenAt: String(now - 864e5), now })).toBe(false);
        expect(shouldWalkIn({ reduce: false, seenAt: String(now - WALKIN_AGAIN_MS - 1), now })).toBe(true);
        expect(shouldWalkIn({ reduce: true, now })).toBe(false);
        expect(shouldWalkIn({ reduce: true, search: '?walkin', seenAt: String(now), now })).toBe(true);
        expect(shouldWalkIn({ reduce: false, search: '?walking', now: now, seenAt: String(now) })).toBe(false);
    });

    it('hands the camera back on any touch, wheel, key or tap target', () => {
        const src = read('js/studio.js');
        const body = (marker) => src.slice(src.indexOf(marker), src.indexOf('\n}', src.indexOf(marker)) + 2);
        expect(body("canvas.addEventListener('pointerdown'")).toContain('endWalkIn()');
        expect(body("canvas.addEventListener('wheel'")).toContain('endWalkIn()');
        expect(body("addEventListener('keydown', (e) => {\n    endWalkIn")).toContain('endWalkIn()');
        expect(body('function activate(h)')).toContain('endWalkIn()');
        // and the pass only runs in the wide shot, so a tap mid-pass is never fought
        expect(src).toMatch(/if \(walk && state\.mode === 'wide'\)/);
    });
});

/* 4.68.0: the takes. Each station screen reads its real commits from
 * public/data/stations.json (tools/build-stations.mjs). What these pin:
 *   - a take is a commit on a branch or HEAD: tags never count, because the
 *     nightly snapshot tags every dirty repo and would read as work done today;
 *   - days are Toronto days, and a commit after 7 pm ET does not leak into tomorrow;
 *   - someone else's project cloned onto this Mac is not his takes;
 *   - the published file carries numbers only, never a commit message;
 *   - a station the file does not carry keeps the Monitor's own label.
 */
import { gitLogArgs, bucketDays, parseLog, summarize, ownRepo, dayKey } from '../tools/build-stations.mjs';
import { takesFor, ageLabel, rolling, takesLine, takeDate, stripHeights, stripLabel, ROLLING_HOURS } from '../js/studio/takes.js';

describe('the takes', () => {
    const TZ = 'America/Toronto';
    const now = Date.parse('2026-11-13T15:00:00Z'); // 10:00 ET
    const stationsFile = JSON.parse(read('public/data/stations.json'));
    const map = JSON.parse(read('data/station-repos.json'));

    it('counts branches and HEAD, never tags', () => {
        const a = gitLogArgs({ repo: 'x' });
        expect(a).not.toContain('--all');
        expect(a).not.toContain('--tags');
        expect(a).toEqual(expect.arrayContaining(['HEAD', '--branches', '--remotes']));
        const p = gitLogArgs({ repo: 'x', paths: ['os', 'js/os'] });
        expect(p.slice(p.indexOf('--'))).toEqual(['--', 'os', 'js/os']);
        expect(gitLogArgs({}, 15)).toContain('--since=15.days.ago');
    });

    it('buckets by Toronto day, oldest first', () => {
        const lateYesterday = Date.parse('2026-11-13T04:30:00Z'); // 23:30 ET on the 12th
        const earlyToday = Date.parse('2026-11-13T05:30:00Z'); // 00:30 ET on the 13th
        const old = Date.parse('2026-10-01T12:00:00Z');
        expect(dayKey(lateYesterday, TZ)).toBe('2026-11-12');
        const d = bucketDays([lateYesterday, earlyToday, earlyToday, old], now, TZ, 14);
        expect(d).toHaveLength(14);
        expect(d[13]).toBe(2);
        expect(d[12]).toBe(1);
        expect(d.reduce((x, y) => x + y, 0)).toBe(3);
    });

    it('counts a commit once by hash and drops one dated in the future', () => {
        const t = Math.floor(now / 1000);
        const m = parseLog(`aaaaaaa ${t - 60}\naaaaaaa ${t - 60}\nbbbbbbb ${t + 86400}\nnot a line\n`, now);
        parseLog(`aaaaaaa ${t - 60}\nccccccc ${t - 3600}\n`, now, m);
        expect([...m.keys()].sort()).toEqual(['aaaaaaa', 'ccccccc']);
        const s = summarize(m, 2, now, TZ, 14);
        expect(s).toEqual({ repos: 2, takes: 2, inWindow: 2, days: [...new Array(13).fill(0), 2], lastAt: new Date((t - 60) * 1000).toISOString() });
    });

    it('leaves other people\'s projects out of the registry count', () => {
        expect(ownRepo('git@github.com:DareDev256/sixjutsu.git', '/x', ['DareDev256'])).toBe(true);
        expect(ownRepo('https://github.com/daredev256/coldopen', '/x', ['DareDev256'])).toBe(true);
        expect(ownRepo('https://github.com/hacksider/Deep-Live-Cam.git', '/x', ['DareDev256'])).toBe(false);
        expect(ownRepo('/x', '/x', ['DareDev256'])).toBe(true); // no origin: local work
        expect(ownRepo('https://gitlab.com/someone/thing.git', '/x', ['DareDev256'])).toBe(false);
    });

    it('publishes numbers only, for every mapped station, a fortnight long', () => {
        expect(stationsFile.windowDays).toBe(map.windowDays);
        for (const [id, s] of Object.entries(stationsFile.stations)) {
            expect(Object.keys(map.stations)).toContain(id);
            expect(Object.keys(s).sort()).toEqual(['days', 'inWindow', 'lastAt', 'repos', 'takes']);
            expect(s.days).toHaveLength(stationsFile.windowDays);
            expect(s.inWindow).toBe(s.days.reduce((a, b) => a + b, 0));
            expect(s.takes).toBeGreaterThanOrEqual(s.inWindow);
            if (s.lastAt) expect(Number.isNaN(Date.parse(s.lastAt))).toBe(false);
        }
        expect(Object.keys(stationsFile.all).sort()).toEqual(['active', 'days', 'inWindow', 'scanned']);
        // every station id in the map is a real source on the Monitor
        const ids = crew.map((c) => c.id);
        for (const id of Object.keys(map.stations)) expect(ids).toContain(id);
    });

    it('labels age, rolling and the strip from the file', () => {
        const at = (h) => new Date(now - h * 36e5).toISOString();
        expect(ageLabel(at(0.2), now)).toBe('12M AGO');
        expect(ageLabel(at(3), now)).toBe('3H AGO');
        expect(ageLabel(at(50), now)).toBe('2D AGO');
        expect(ageLabel(null, now)).toBeNull();
        expect(rolling({ lastAt: at(ROLLING_HOURS - 0.5) }, now)).toBe(true);
        expect(rolling({ lastAt: at(ROLLING_HOURS + 0.5) }, now)).toBe(false);
        expect(rolling(null, now)).toBe(false);
        expect(takeDate('2026-11-13T04:30:00Z')).toBe('12 NOV 26');
        expect(stripHeights([0, 2, 4])).toEqual([0, 0.5, 1]);
        expect(stripHeights([0, 0])).toEqual([0, 0]);
        const st = { repos: 1, takes: 40, inWindow: 3, days: [...new Array(13).fill(0), 3], lastAt: at(3) };
        expect(takesLine(st, 14, now)).toBe('3 takes in 14 days · last 3h ago');
        expect(takesLine({ all: true, repos: 54, inWindow: 1191, days: [] }, 14, now)).toBe('1,191 takes across 54 repos in 14 days');
        expect(stripLabel(st, 14, now)).toMatch(/^3 takes in the last 14 days, oldest day first: 0, .*3\. The newest landed 3h ago\.$/);
    });

    it('a station the file does not carry keeps its Monitor label', () => {
        const films = crew.find((c) => c.id === 'films');
        expect(takesFor(stationsFile, films)).toBeNull();
        expect(takesFor(null, films)).toBeNull();
        const reg = crew.find((c) => c.kind === 'graph');
        expect(takesFor(stationsFile, reg).all).toBe(true);
        const fcp = crew.find((c) => c.id === 'fcp');
        const lines = lowerThirds(fcp, figs.figures, { stations: stationsFile }, now);
        expect(lines[0]).toMatch(/^\d+ takes? in 14 days/);
        expect(lowerThirds(fcp, figs.figures, {}, now)[0]).not.toMatch(/takes/);
        // the registry keeps its repo totals first, the takes second
        const registry = JSON.parse(read('public/data/registry-graph.json'));
        const r = lowerThirds(reg, figs.figures, { registry, stations: stationsFile }, now);
        expect(r[0]).toContain('repos ·');
        expect(r[1]).toMatch(/takes across \d+ repos in 14 days/);
    });

    it('is wired: fetched by the page, built and published daily', () => {
        const src = read('js/studio.js');
        expect(src).toContain('json(STATIONS_URL)');
        expect(src).toMatch(/s\.rolling = rolling\(takesFor\(data\.stations, s\.c\)\)/);
        const pub = read('tools/publish-live-data.sh');
        expect(pub).toContain('node tools/build-stations.mjs');
        expect(pub).toMatch(/PATHS=\([^)]*public\/data\/stations\.json/);
        expect(pub).toMatch(/public\/data\/stations\.json\) jq -Sc/);
        expect(read('studio/index.html')).toContain('id="sTakes"');
    });
});

/* THE MONARCH (4.70.0): the figure on the throne is built to James's build in
 * Blender (tools/studio/build_monarch.py) and swapped in by cast.js; the
 * hand-built figure stays as the fallback. These decode the shipped bytes and
 * check the fit on their own, so a bad build cannot pass on the builder's word. */
import { monarchProblem, buildMonarch, loadMonarch, MONARCH_ZONES } from '../js/studio/monarch.js';

const monarchJson = JSON.parse(read('public/assets/studio/monarch.json'));
const monarchBin = (() => {
    const b = readFileSync(resolve(root, 'public/assets/studio', monarchJson.bin.file));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
})();
const FAKE3 = {
    Vector3: class { constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); } },
    BufferAttribute: class { constructor(array, itemSize, normalized = false) { Object.assign(this, { array, itemSize, normalized }); } },
    BufferGeometry: class {
        constructor() { this.attributes = {}; this.groups = []; }
        setAttribute(n, a) { this.attributes[n] = a; }
        setIndex(a) { this.index = a; }
        addGroup(start, count, materialIndex) { this.groups.push({ start, count, materialIndex }); }
        computeBoundingSphere() {}
    },
    Mesh: class { constructor(g, m) { this.geometry = g; this.material = m; } },
    Group: class {
        constructor() { this.children = []; const pos = { x: 0, y: 0, z: 0, fromArray: (a) => { [pos.x, pos.y, pos.z] = a; } }; this.position = pos; }
        add(c) { this.children.push(c); }
    },
};
const looks = Object.fromEntries(MONARCH_ZONES.map((z) => [z, { zone: z }]));
const built = buildMonarch(FAKE3, monarchJson, monarchBin, looks);
/** The points of one zone of one built part, in the Monarch's frame (y 0 = seat top, facing +Z). */
function zonePoints(part, zone) {
    const mesh = part === 'head' ? built.head.children[0] : built.body;
    const off = part === 'head' ? built.head.position : { x: 0, y: 0, z: 0 };
    const pos = mesh.geometry.attributes.position.array;
    const idx = mesh.geometry.index.array;
    const pts = [];
    for (const g of mesh.geometry.groups.filter((x) => MONARCH_ZONES[x.materialIndex] === zone)) {
        for (let i = g.start; i < g.start + g.count; i++) {
            const v = idx[i] * 3;
            pts.push([pos[v] + off.x, pos[v + 1] + off.y, pos[v + 2] + off.z]);
        }
    }
    return pts;
}

describe('the Monarch', () => {
    it('ships a usable monarch.json and a bin of exactly the size it names, inside budget', () => {
        expect(monarchProblem(monarchJson)).toBe('');
        expect(monarchBin.byteLength).toBe(monarchJson.bin.bytes);
        expect(monarchJson.bin.bytes).toBeLessThan(420_000);
        expect(monarchJson.fit.tris).toBeLessThanOrEqual(16000);
        expect(built.tris).toBe(monarchJson.fit.tris);
    });

    it('refuses a bin that is too short, a gap between zones, an unknown zone, or no eyes', () => {
        expect(monarchProblem(null)).toBe('no manifest');
        expect(monarchProblem({ ...monarchJson, bin: { ...monarchJson.bin, bytes: 100 } })).toMatch(/runs past/);
        const gap = structuredClone(monarchJson);
        gap.parts[0].groups[1].start += 3;
        expect(monarchProblem(gap)).toMatch(/not contiguous/);
        const odd = structuredClone(monarchJson);
        odd.parts[1].groups[0].zone = 'cape';
        expect(monarchProblem(odd)).toMatch(/unknown zone/);
        expect(monarchProblem({ ...monarchJson, eyes: [] })).toBe('no eyes');
    });

    it('sits on the throne: on the seat, soles on the dais, calves clear of the seat, inside the armrests', () => {
        const pants = zonePoints('body', 'pants');
        const soles = zonePoints('body', 'sole');
        const lowest = Math.min(...soles.map((p) => p[1]));
        expect(lowest).toBeGreaterThan(-0.535);
        expect(lowest).toBeLessThan(-0.465);
        // the seat's top is y 0, and the buttocks rest on it (joggers stand a centimetre off the skin)
        expect(Math.min(...pants.filter((p) => p[2] < 0.1).map((p) => p[1]))).toBeCloseTo(-0.011, 1);
        const shins = pants.filter((p) => p[1] < -0.12);
        expect(Math.min(...shins.map((p) => p[2]))).toBeGreaterThan(0.42);
        for (const part of ['body', 'head']) {
            for (const z of MONARCH_ZONES) {
                for (const p of zonePoints(part, z)) {
                    if (Math.abs(p[0]) > 0.54 && p[2] > -0.48 && p[2] < 0.48 && p[1] < 0.23) throw new Error(`${part} ${z} inside an armrest at ${p}`);
                }
            }
        }
    });

    it('faces the room, head up, left eye on his left: nothing mirrored or lying down', () => {
        const pivot = built.head.position;
        expect(pivot.y).toBeGreaterThan(0.3);
        const [l, r] = built.eyes;
        expect(l.z).toBeGreaterThan(0);
        expect(r.z).toBeGreaterThan(0);
        expect(l.y).toBeGreaterThan(0);
        expect(l.x).toBeGreaterThan(r.x);
        const cap = zonePoints('head', 'cap');
        const beard = zonePoints('head', 'beard');
        expect(Math.max(...cap.map((p) => p[1]))).toBeGreaterThan(Math.max(...beard.map((p) => p[1])));
        expect(Math.min(...soles(), Infinity)).toBeLessThan(pivot.y);
        function soles() { return zonePoints('body', 'sole').map((p) => p[1]); }
    });

    it('ships the solids it generated right side out (an inside-out shoe renders as its own outline)', () => {
        for (const z of ['shoe', 'sole', 'hair']) {
            const p = zonePoints(z === 'hair' ? 'head' : 'body', z);
            let vol = 0;
            for (let i = 0; i < p.length; i += 3) {
                const [a, b, c] = [p[i], p[i + 1], p[i + 2]];
                vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
            }
            expect(vol, z).toBeGreaterThan(0);
        }
    });

    it('carries the look in zones and the palette in code: every zone has geometry and a material', () => {
        const zones = new Set();
        for (const mesh of [built.body, built.head.children[0]]) {
            expect(mesh.material).toHaveLength(MONARCH_ZONES.length);
            for (const g of mesh.geometry.groups) zones.add(MONARCH_ZONES[g.materialIndex]);
        }
        expect([...zones].sort()).toEqual([...MONARCH_ZONES].sort());
        expect(read('public/assets/studio/monarch.json')).not.toMatch(/color|#[0-9a-f]{6}/i);
    });

    it('keeps the hand-built figure when the files are missing', async () => {
        const real = globalThis.fetch;
        globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => null });
        const warn = console.warn;
        console.warn = () => {};
        try {
            expect(await loadMonarch(FAKE3, looks)).toBeNull();
        } finally {
            globalThis.fetch = real;
            console.warn = warn;
        }
    });

    it('is the one cast.js puts on the throne, and the throne shot frames him', () => {
        const cast = read('js/studio/cast.js');
        expect(cast).toMatch(/loadMonarch\(THREE, monarchLook\)/);
        expect(cast).toMatch(/monarch\.remove\(capsule\)/);
        expect(cast).toMatch(/monarch: \(\) => \(\{ built: fig\.built/);
        expect(cast).toMatch(/fig\.built \? monarch\.localToWorld/);
        expect(read('js/studio.js')).toMatch(/frameSpot\(spot, fwd, built \? 3\.3 : 4\.6, 0\.2, built \? 0\.6 : 0\)/);
    });

    it('keeps the photos it was matched to out of the repo', () => {
        for (const dir of ['tools/studio', 'public/assets/studio']) {
            const files = readdirSync(resolve(root, dir));
            expect(files.filter((f) => /\.(jpe?g|heic|png)$/i.test(f)), dir).toEqual([]);
        }
        expect(read('tools/studio/build_monarch.py')).toMatch(/no\s+photo is stored in this repo/);
    });
});

/* THE ANIME LOOK (4.71.0): cel bands, ink lines and a shadow variant for the
 * throne. James picked A on 2026-11-14, so it is the default since 4.72.0 and the
 * clean look is one tap away in the masthead. */
import { lookFrom, otherLook, inkSize, INK, DEFAULT_LOOK, LOOK_KEY } from '../js/studio/anime.js';

describe('the anime look', () => {
    it('is the default, the address wins over a stored pick, and only a known look is taken', () => {
        expect(DEFAULT_LOOK).toBe('anime');
        expect(lookFrom('')).toBe('anime');
        expect(lookFrom('', 'clean')).toBe('clean');
        expect(lookFrom('?look=anime', 'clean')).toBe('anime');
        expect(lookFrom('?walkin&look=clean')).toBe('clean');
        expect(lookFrom('?look=<script>')).toBe('anime');
        expect(lookFrom('', 'sepia')).toBe('anime');
        expect(otherLook('anime')).toBe('clean');
        expect(otherLook('clean')).toBe('anime');
    });

    it('puts a switch back to the clean look in the masthead, and stores the pick', () => {
        const html = read('studio/index.html');
        expect(html).toMatch(/<nav class="pills"[\s\S]*<button class="look" id="lookBtn" type="button">[\s\S]*<\/nav>/);
        const js = read('js/studio.js');
        expect(js).toMatch(/const LOOK = lookFrom\(location\.search, storedLook\);/);
        expect(js).toMatch(/localStorage\.getItem\(LOOK_KEY\)/);
        expect(js).toMatch(/localStorage\.setItem\(LOOK_KEY, next\)/);
        expect(js).toMatch(/u\.searchParams\.set\('look', next\)/);
        expect(LOOK_KEY).toBe('studio.look');
    });

    it('sizes the ink in device pixels, the same on every screen shape', () => {
        const [x, y] = inkSize(2, 1000, 500, 2);
        expect(x).toBeCloseTo(0.008, 6);
        expect(y).toBeCloseTo(0.016, 6);
        expect(inkSize(2, 0, 0, 1).every(Number.isFinite)).toBe(true);
    });

    it('draws the throne as shadows: a violet line and a darker ramp than the crew', () => {
        expect(INK.shadow.color).not.toBe(INK.crew.color);
        expect(Math.max(...INK.shadow.bands)).toBeLessThan(Math.max(...INK.crew.bands));
        const cast = read('js/studio/cast.js');
        expect(cast).toMatch(/k\.onFigure\?\.\(monarch, 'shadow'\);[\s\S]*k\.onFigure\?\.\(monarch, 'shadow'\)/);
        expect(cast).toMatch(/shadows\.forEach\(\(r\) => k\.onFigure\?\.\(r\.a, 'shadow'\)\)/);
    });

    it('is applied to the whole live set after the cast, never to the hand-built cyc', () => {
        const js = read('js/studio.js');
        expect(js).toMatch(/onFigure: animeApply \}\);\n {4}animeApply\(scene, 'crew'\);/);
        expect(js).toMatch(/cyc\.userData\.noToon = true;/);
        expect(js).toMatch(/if \(LOOK !== 'anime'\) return;/);
    });
});

/* THE ANIME MONARCH (4.73.0): the rigged Tripo P2 model of James's design (braids, a black
 * long coat with violet trim, Black Cats) seated on the throne in the anime look, with the
 * MPFB Monarch as the fallback. Its glowing trim is an anime.js option; its braids swing on
 * springs.js. */
import { animeProblem, MONARCH_ANIME, MONARCH_ANIME_BONES } from '../js/studio/monarch-anime.js';
import { toonCopy } from '../js/studio/anime.js';
import { SPRING } from '../js/studio/springs.js';

describe('the anime Monarch', () => {
    const gltfPath = 'public' + MONARCH_ANIME;
    const gltf = JSON.parse(read(gltfPath));
    const names = gltf.nodes.map((n) => n.name);

    it('ships as a glTF whose buffer and texture are plain files beside it, at the sizes it claims', () => {
        for (const b of gltf.buffers) {
            expect(b.uri.split('?')[0]).toBe('monarch-anime.bin');
            expect(statSync(resolve(root, 'public/assets/studio', b.uri.split('?')[0])).size).toBe(b.byteLength);
        }
        expect(gltf.images.map((i) => i.uri.split('?')[0]).sort()).toEqual(['monarch-anime-shoe.webp', 'monarch-anime.webp']);
        for (const i of gltf.images) expect(existsSync(resolve(root, 'public/assets/studio', i.uri.split('?')[0]))).toBe(true);
        // no data: or blob: images, which the site CSP would block
        expect(JSON.stringify(gltf.images)).not.toMatch(/data:|blob:/);
        const total = ['monarch-anime.gltf', 'monarch-anime.bin', 'monarch-anime.webp', 'monarch-anime-shoe.webp'].reduce((n, f) => n + statSync(resolve(root, 'public/assets/studio', f)).size, 0);
        expect(total).toBeLessThan(800_000);
    });

    it('is skinned to a skeleton with the head, eyes and a bone per braid strand', () => {
        expect(gltf.skins).toHaveLength(1);
        const joints = gltf.skins[0].joints.map((j) => names[j]);
        for (const b of MONARCH_ANIME_BONES) expect(joints).toContain(b);
        expect(joints.filter((n) => n.startsWith('Braid_')).length).toBeGreaterThanOrEqual(10);
    });

    it('refuses a model without a skinned mesh or a missing bone, so the fallback runs', () => {
        const all = Object.fromEntries(MONARCH_ANIME_BONES.map((n) => [n, {}]));
        expect(animeProblem(all, 1)).toBe('');
        expect(animeProblem(all, 0)).toMatch(/no skinned mesh/);
        const { Head, ...noHead } = all;
        expect(Head).toBeDefined();
        expect(animeProblem(noHead, 1)).toMatch(/missing bones Head/);
    });

    it('is seated only in the anime look, falls back to the MPFB Monarch, and turns its head and braids', () => {
        const cast = read('js/studio/cast.js');
        expect(cast).toMatch(/const braids = \(\) => loadAnimeMonarch\(THREE, MONARCH_ANIME\)\.then\(\(am\) => \(am \? useAnime\(am\) : mpfb\(\)\)\);/);
        expect(cast).toMatch(/if \(k\.look === 'anime'\) loadAnimeMonarch\(THREE, MONARCH_HOOD, \{ eyeSprites: true \}\)\.then\(\(am\) => \(am \? useAnime\(am\) : braids\(\)\)\);\n {8}else mpfb\(\);/);
        // with the chibi model on the server, the older figures are neither downloaded nor shown
        expect(cast).toMatch(/monarch\.visible = false;\n {4}fetch\('\/james-mock\/monarch\.glb', \{ method: 'HEAD' \}\)/);
        expect(cast).toMatch(/if \(chibi\) return;\n {8}monarch\.visible = true;/);
        expect(cast).toMatch(/k\.onFigure\?\.\(monarch, 'monarch'\)/);
        expect(cast).toMatch(/turnHead\(THREE, am, monarch, fig\.yaw\);/);
        expect(cast).toMatch(/am\.springs\.step\(dt\);/);
        expect(cast).toMatch(/kind: fig\.kind/);
        expect(read('js/studio.js')).toMatch(/crew: agents, look: LOOK, onFigure: animeApply/);
        // the loader is fetched only when needed, and points at the pinned three the CSP allows
        expect(read('js/studio/monarch-anime.js')).toMatch(/await import\('\.\/vendor\/GLTFLoader\.js'\)/);
        expect(read('js/studio/vendor/GLTFLoader.js')).toMatch(/from 'https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\/build\/three\.module\.js'/);
        expect(read('vercel.json')).toMatch(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\//);
    });

    it('lights its violet trim only when the variant asks for glow', () => {
        class Color { constructor(c) { this.c = c; } clone() { return new Color(this.c); } multiplyScalar() { return this; } }
        class DataTexture { constructor() { this.needsUpdate = false; } }
        class MeshToonMaterial { constructor(o) { Object.assign(this, o); this.userData = {}; } }
        const FAKE = { Color, DataTexture, MeshToonMaterial, RGBAFormat: 1, NearestFilter: 2 };
        const shader = () => ({ uniforms: {}, fragmentShader: 'void main() {\n#include <emissivemap_fragment>\n#include <opaque_fragment>\n}' });
        const lit = toonCopy(FAKE, { color: new Color(1) }, INK.monarch);
        const sh = shader(); lit.onBeforeCompile(sh);
        expect(sh.uniforms.uGlow).toBeDefined();
        expect(sh.fragmentShader).toMatch(/totalEmissiveRadiance \+= uGlow \* violet;/);
        expect(lit.customProgramCacheKey()).toMatch(/-glow-/);
        const plain = toonCopy(FAKE, { color: new Color(1) }, INK.crew);
        const sh2 = shader(); plain.onBeforeCompile(sh2);
        expect(sh2.uniforms.uGlow).toBeUndefined();
        expect(sh2.fragmentShader).not.toMatch(/uGlow/);
    });

    it('steps its springs at no more than a thirtieth of a second, so a background tab cannot fling the braids', () => {
        expect(SPRING.maxDt).toBeLessThanOrEqual(1 / 30);
        expect(read('js/studio/springs.js')).toMatch(/Math\.min\(Math\.max\(dt, 0\), o\.maxDt\)/);
    });
});

/* THE HOODED MONARCH (4.75.0): an all-black belted trench, hood up, the eyes the only colour.
 * Each Arise swaps between it and the braids, loaded the first time it is asked for. */
describe('the hooded Monarch', () => {
    const g = JSON.parse(read('public/assets/studio/monarch-hood.gltf'));
    it('ships its glTF, buffer and two textures as plain files, light enough to load on a tap', () => {
        const files = ['monarch-hood.gltf', ...g.buffers.map((b) => b.uri.split('?')[0]), ...g.images.map((i) => i.uri.split('?')[0])];
        expect(g.images.map((i) => i.uri.split('?')[0]).sort()).toEqual(['monarch-hood-shoe.webp', 'monarch-hood.webp']);
        for (const b of g.buffers) expect(statSync(resolve(root, 'public/assets/studio', b.uri.split('?')[0])).size).toBe(b.byteLength);
        const total = files.reduce((n, f) => n + statSync(resolve(root, 'public/assets/studio', f)).size, 0);
        expect(total).toBeLessThan(800_000);
        const joints = g.skins[0].joints.map((j) => g.nodes[j].name);
        for (const b of MONARCH_ANIME_BONES) expect(joints).toContain(b);
    });
    it('sits the throne from the first frame, with the braids and MPFB Monarchs behind it, and glow sprites on its eyes (the H3.5 texture has natural eyes)', () => {
        const cast = read('js/studio/cast.js');
        expect(cast).toMatch(/loadAnimeMonarch\(THREE, MONARCH_HOOD, \{ eyeSprites: true \}\)\.then\(\(am\) => \(am \? useAnime\(am\) : braids\(\)\)\)/);
        expect(cast).toMatch(/arise: \(\) => \{ arise = 1\.6; \}/);
        expect(cast).not.toMatch(/swapHood/);
        expect(read('js/studio/monarch-anime.js')).toMatch(/eyes: eyeSprites \? \[bones\.L_Eye, bones\.R_Eye\] : \[\]/);
    });
});

/* 4.75.1: the .bin and .webp are cached for hours while the .gltf is revalidated, so every file a
 * glTF names carries a hash of its bytes; a stale buffer can never be paired with a new glTF. */
import { createHash } from 'node:crypto';
describe('the Monarch glTFs bust the cache', () => {
    for (const name of ['monarch-anime.gltf', 'monarch-hood.gltf']) {
        it(`${name} names every file with the hash of its current bytes`, () => {
            const g = JSON.parse(read('public/assets/studio/' + name));
            for (const it of [...g.buffers, ...g.images]) {
                const [file, q] = it.uri.split('?v=');
                const hash = createHash('sha256').update(readFileSync(resolve(root, 'public/assets/studio', file))).digest('hex').slice(0, 10);
                expect(q, `${name} -> ${file}`).toBe(hash);
            }
        });
    }
});

/* THE SHOOT (4.77.0; 4.78.0 James behind the camera): a photoshoot corner, built only on ?shoot=1 until
 * the co-star says yes to her likeness on the public site. She poses on the paper, he shoots, and the
 * photo from his camera prints as a polaroid. */
import { shootFrom, nextPose, polaroidCaption, polaroidCrop, povFov, photographerPose, shootToWorld, SHOOT, SHOOT_FILES, SHOOT_HEIGHT, SHOOT_MARKS, SHOOT_VIEW, CHECK_SECONDS } from '../js/studio/shoot.js';
describe('the shoot', () => {
    it('only exists when the address asks for it', () => {
        expect(shootFrom('')).toBe(false);
        expect(shootFrom('?look=anime')).toBe(false);
        expect(shootFrom('?shoot=0')).toBe(false);
        expect(shootFrom('?shoot=10')).toBe(false);
        expect(shootFrom('?shoot=1')).toBe(true);
        expect(shootFrom('?look=clean&shoot=1')).toBe(true);
        const js = read('js/studio.js');
        expect(js).toMatch(/const SHOOT_ON = shootFrom\(location\.search\)/);
        expect(js).toMatch(/if \(SHOOT_ON\) \{\n\s+shoot = createShoot\(/);
    });

    it('cycles her poses and wraps; he checks the screen between takes and is shooting at the flash', () => {
        expect([0, 1, 2, 3].map((k) => nextPose(k, 4))).toEqual([1, 2, 3, 0]);
        expect(nextPose(4, 0)).toBe(0);
        expect(photographerPose(0)).toBe(0);
        expect(photographerPose(0.02)).toBe(0);
        expect(photographerPose((CHECK_SECONDS.from + CHECK_SECONDS.to) / 2)).toBe(1);
        expect(photographerPose(CHECK_SECONDS.to + 0.1)).toBe(0);
        expect(photographerPose(99)).toBe(0);
    });

    it('puts her on the paper and him in front of her, facing her', () => {
        const { costar: c, james: j } = SHOOT_MARKS;
        expect(c.z).toBeLessThan(1);
        expect(j.z - c.z).toBeGreaterThan(2.2);
        // his model faces +Z; turned by ry it must point back at her
        const fx = Math.sin(j.ry), fz = Math.cos(j.ry);
        const tx = c.x - j.x, tz = c.z - j.z, n = Math.hypot(tx, tz);
        expect((fx * tx + fz * tz) / n).toBeGreaterThan(0.99);
    });

    it('crops the polaroid portrait and inside the frame at any screen shape', () => {
        for (const [w, h] of [[1440, 900], [390, 844], [2880, 1800], [800, 800]]) {
            const c = polaroidCrop(w, h);
            expect(c.sw / c.sh).toBeCloseTo(0.8, 1);
            expect(c.sx).toBeGreaterThanOrEqual(0);
            expect(c.sy).toBeGreaterThanOrEqual(0);
            expect(c.sx + c.sw).toBeLessThanOrEqual(w);
            expect(c.sy + c.sh).toBeLessThanOrEqual(h);
        }
        expect(polaroidCaption(3, new Date('2026-11-15T12:00:00Z'))).toMatch(/^TAKE 03 · THE SHOOT · /);
        // the photo camera widens so its crop, not the whole canvas, spans the framing angle
        expect(povFov(900, 900)).toBeCloseTo(38, 0);
        expect(povFov(1688, 975)).toBeGreaterThan(60);
    });

    it('takes the photo from his camera with him hidden, then redraws the set before the frame shows', () => {
        const js = read('js/studio.js');
        expect(js).toMatch(/if \(shoot\?\.aim\(povCam\)\) \{/);
        expect(js).toMatch(/shoot\.photographer\(false\);\n\s+renderer\.render\(scene, povCam\);\n\s+shoot\.photographer\(true\);/);
        expect(js).toMatch(/drawImage\(src, sx, sy, sw, sh, 0, 0, c\.width, c\.height\);\n\s+if \(photo\) renderer\.render\(scene, camera\);/);
    });

    it('reads the polaroid in the same task that drew the frame', () => {
        expect(read('js/studio.js')).toMatch(/renderer\.render\(scene, camera\);\n\s+if \(shotPending\) \{ printPolaroid\(shotPending\); shotPending = 0; \}/);
    });

    it('stands clear of the risers, craft services and the throne', () => {
        const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
        expect(d(SHOOT, CENTER)).toBeGreaterThan(RISER.r2 + 1.5);
        expect(d(SHOOT, THRONE)).toBeGreaterThan(4);
        expect(d(SHOOT, { x: 6.9, z: -0.9 })).toBeGreaterThan(3.5);
        // the framing camera, at both distances, must not stand in craft services or a set softbox
        expect(read('js/studio.js')).toMatch(/frameSpot\(shoot\.spot\(\), shoot\.facing\(\), 4\.0,/);
        const n = Math.hypot(SHOOT_VIEW.dir.x, SHOOT_VIEW.dir.z);
        for (const dist of [4.0, 4.0 * 1.35]) {
            const f = shootToWorld({ x: SHOOT_VIEW.spot.x + (SHOOT_VIEW.dir.x / n) * dist, z: SHOOT_VIEW.spot.z + (SHOOT_VIEW.dir.z / n) * dist });
            expect(d(f, { x: 6.9, z: -0.9 })).toBeGreaterThan(2.5);
            for (const s of SOFTBOXES) expect(d(f, s)).toBeGreaterThan(2.5);
        }
    });

    it('ships no personal name: files, copy, the build script', () => {
        const files = ['js/studio/shoot.js', 'tools/studio/build_shoot.py', 'public/assets/studio/shoot-james.gltf', 'public/assets/studio/shoot-costar.gltf'];
        for (const f of files) expect(read(f), f).not.toMatch(/sandra|shortiie|rawraw|olusoga/i);
        expect(polaroidCaption(1)).not.toMatch(/James|&/);
    });

    const NODES = { james: ['flash_0', 'flash_1', 'pose_0', 'pose_1'], costar: ['pose_0', 'pose_1', 'pose_2', 'pose_3'] };
    for (const [who, url] of Object.entries(SHOOT_FILES)) {
        it(`${who}: every pose (and his flash points), a hashed buffer, a sane height`, () => {
            const g = JSON.parse(read('public' + url));
            expect(g.nodes.map((n) => n.name).sort()).toEqual(NODES[who]);
            for (const b of g.buffers) {
                const [file, q] = b.uri.split('?v=');
                const hash = createHash('sha256').update(readFileSync(resolve(root, 'public/assets/studio', file))).digest('hex').slice(0, 10);
                expect(q, `${who} -> ${file}`).toBe(hash);
            }
            expect(SHOOT_HEIGHT[who]).toBeGreaterThan(1.4);
            expect(SHOOT_HEIGHT[who]).toBeLessThan(2.1);
        });
    }
});

describe('the TdotsSolutionsz atom badge (4.79.0)', () => {
    const rig = read('js/studio/rig.js');
    const badgeFile = rig.match(/BADGE_URL = '([^']+)'/)[1];
    it('ships the file the rig points at', () => {
        expect(existsSync(resolve(root, 'public' + badgeFile))).toBe(true);
    });
    it('every white crew body wears it; the violet shadows do not', () => {
        const whiteRigs = (src) => src.match(/buildBody\([^)]*\{ body: M\.white[^}]*\}/g) || [];
        const all = [...whiteRigs(read('js/studio.js')), ...whiteRigs(read('js/studio/cast.js'))];
        expect(all.length).toBe(4); // station crew, grip, runner, builder
        for (const r of all) expect(r).toContain('badge: crewBadge(THREE)');
        expect(read('js/studio/cast.js')).toMatch(/body: shadowBody, visor: M\.visor, steel: joint \}/);
    });
    it('rig builds the badge only when given one, and keeps it out of the anime pass', () => {
        expect(rig).toMatch(/if \(mats\.badge\)/);
        expect(rig).toMatch(/strip\.userData\.noToon = true/);
        expect(rig).toMatch(/for \(const centre of \[0, Math\.PI\]\)/);
    });
    it('Robot 01 carries the atom, not the old gold hexagon', () => {
        expect(read('js/studio/cast.js')).toMatch(/emblem = new THREE\.Mesh\(new THREE\.PlaneGeometry\([^)]*\), crewBadge\(THREE\)\)/);
    });
});

/* JUST SHIPPED (4.81.0): the newest projects on a stand in front of the director's desk. */
import { SHIPS, SHIP_BASE, STAND, FACING, slotX, nextShip } from '../js/studio/ships.js';
describe('just shipped', () => {
    const dir = resolve(root, 'public/assets/studio/ships');
    it('every card has its words, its date and a link that is not a vercel.app address', () => {
        expect(SHIPS.length).toBe(3);
        for (const s of SHIPS) {
            expect(s.what.length, s.id).toBeGreaterThan(40);
            expect(s.call.length, s.id).toBeGreaterThan(20);
            expect(s.date, s.id).toMatch(/^\d{2} [A-Z]{3} \d{2}$/);
            expect(s.link.href, s.id).toMatch(/^https:\/\//);
            expect(s.link.href, s.id).not.toMatch(/vercel\.app/);
        }
    });
    it('the cards keep their limits', () => {
        const by = Object.fromEntries(SHIPS.map((s) => [s.id, `${s.what} ${s.call}`]));
        expect(by.onelesson).toMatch(/robots are simulated/);
        expect(by.onelesson).toMatch(/finalist among 98 projects/);
        expect(by.onelesson).not.toMatch(/top 6/i);
        expect(by.paystub).toMatch(/not legal advice/);
        expect(by.stagecheck).toMatch(/not public yet/);
    });
    it('each figure loads files that exist, at their stated size, with no texture inside the model', () => {
        expect(SHIP_BASE).toBe('/assets/studio/ships/');
        let total = 0;
        for (const s of SHIPS) {
            const gltf = JSON.parse(readFileSync(resolve(dir, s.file), 'utf8'));
            for (const b of gltf.buffers) {
                expect(statSync(resolve(dir, b.uri)).size, b.uri).toBe(b.byteLength);
                total += b.byteLength;
            }
            // the content policy refuses blob: textures, so each image is its own file
            for (const i of gltf.images) {
                expect(i.uri, s.id).toMatch(/\.webp$/);
                total += statSync(resolve(dir, i.uri)).size;
            }
        }
        expect(total).toBeLessThan(700_000);
    });
    it('figures stand apart, face the audience and take turns from the pill', () => {
        expect(slotX(1) - slotX(0)).toBeCloseTo(STAND.gap);
        expect(slotX(0)).toBeCloseTo(-slotX(SHIPS.length - 1));
        expect(FACING).toBeCloseTo(-Math.PI / 2);
        expect(SHIPS.map((s) => nextShip(s.id))).toEqual(['paystub', 'stagecheck', 'onelesson']);
        expect(read('studio/index.html')).toMatch(/id="shipBtn"[^>]*hidden/);
        expect(read('js/studio.js')).toMatch(/h\.type === 'ship'/);
    });
});

/* THE STUDIO DOG (4.82.0): Stormy on her bed beside the director's chair. */
import { STORMY_URL, STORMY_AT, SLATE as STORMY_SLATE, TAP_SEQUENCE } from '../js/studio/stormy.js';
describe('the studio dog', () => {
    const file = resolve(root, 'public' + STORMY_URL);
    const dir = resolve(file, '..');
    const gltf = JSON.parse(readFileSync(file, 'utf8'));
    it('loads files that exist at their stated size, textures as plain webp files, inside a budget', () => {
        let total = statSync(file).size;
        for (const b of gltf.buffers) { expect(statSync(resolve(dir, b.uri)).size, b.uri).toBe(b.byteLength); total += b.byteLength; }
        // the content policy refuses blob: textures, so each image is its own file
        for (const i of gltf.images) { expect(i.uri).toMatch(/\.webp$/); total += statSync(resolve(dir, i.uri)).size; }
        expect(total).toBeLessThan(1_000_000);
        expect(gltf.extensionsRequired || []).not.toContain('EXT_meshopt_compression'); // no decoder is vendored
    });
    it('has every clip the module plays, and a skin to play them on', () => {
        const names = gltf.animations.map((a) => a.name);
        for (const n of ['lie', ...TAP_SEQUENCE]) expect(names).toContain(n);
        expect(gltf.skins.length).toBe(1);
    });
    it('keeps the card plain and names nobody but her', () => {
        expect(STORMY_SLATE.what.length).toBeGreaterThan(40);
        expect(`${STORMY_SLATE.what} ${STORMY_SLATE.call}`).not.toMatch(/sandra|olusoga|—/i);
        expect(STORMY_SLATE.call).toMatch(/Tripo Studio/);
    });
    it('sits on the floor clear of the desk, the chair and the just-shipped stand, and loads when idle', () => {
        for (const at of [STORMY_AT.wide, STORMY_AT.narrow]) {
            expect(Math.hypot(at.x - 0, at.z - 4.45)).toBeGreaterThan(0.8); // the chair
            expect(at.z).toBeGreaterThan(3.2 + 1.1 / 2 + 0.3); // in front of the desk
        }
        expect(Math.hypot(STORMY_AT.wide.x - 2.6, STORMY_AT.wide.z - 4.5)).toBeGreaterThan(2);
        const studio = read('js/studio.js');
        expect(studio).toMatch(/stormy\.loadWhenIdle\(\)/);
        expect(studio).toMatch(/h\.type === 'stormy'/);
        expect(studio).toMatch(/frameSpot\(at, dir, [^)]*, showStormySlate\)/); // her card waits for the camera, so it never lands on her mid-flight
        expect(read('js/studio/stormy.js')).toMatch(/requestIdleCallback/);
    });
});
