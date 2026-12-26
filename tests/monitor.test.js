/* The Monitor, one wall and sixteen robots (4.105.0).
 *
 * What these pin:
 *   - every figure on the page is one figures.json actually generates, and none
 *     carries a typed fallback (a stale literal reads as correct, a dash does not);
 *   - every clip, poster and still a robot or a film points at ships in public/,
 *     and every clip that has a phone copy in the code has that file too;
 *   - a pick moves the words, the count, the wall and the focus order together;
 *   - the wall says which film it is showing, and never a film that is not on it;
 *   - the agent feed admits its age once the activity file is older than its window;
 *   - old anchors from the long page still land on the right room.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { initMonitor, routeFor, activitySummary, hudDate, dayText, agentFeedLabel, markAt, panelTurn } from '../js/monitor.js';
import { WORK_PROJECTS } from '../js/gate/content.js';
import { TOOLS, sprite, drawCrew } from '../js/crew.js';

const root = resolve(import.meta.dirname, '..');
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const figs = JSON.parse(readFileSync(resolve(root, 'public/data/figures.json'), 'utf8'));

describe('monitor markup', () => {
    it('reads only figures that figures.json generates or hand-counts with a note', () => {
        const keys = [...new Set([...html.matchAll(/data-fig="(\w+)"/g)].map((m) => m[1]))];
        expect(keys.length).toBeGreaterThan(20);
        // A hand count brings the day it was counted: js/system-figures.js offers it as <key>AsOf.
        const known = new Set([...Object.keys(figs.figures), ...Object.entries(figs.manual ?? {}).flatMap(([key, { asOf }]) => asOf ? [key, `${key}AsOf`] : [key])]);
        const missing = keys.filter((k) => !known.has(k));
        expect(missing).toEqual([]);
    });

    it('carries no typed value inside any [data-fig]', () => {
        const typed = [...html.matchAll(/<(\w+)[^>]*data-fig="(\w+)"[^>]*>([^<]*)</g)]
            .filter((m) => m[3].trim() !== '&#8212;')
            .map((m) => `${m[2]}="${m[3]}"`);
        expect(typed).toEqual([]);
    });

    it('ships every clip, poster and still a source or the reel points at', () => {
        const paths = new Set();
        for (const m of html.matchAll(/data-clips="([^"]+)"/g)) m[1].split(/\s+/).forEach((p) => paths.add(p));
        for (const m of html.matchAll(/(?:data-poster|data-lazy|poster)="(\/assets\/[^"]+)"/g)) paths.add(m[1]);
        expect(paths.size).toBeGreaterThan(20);
        const absent = [...paths].filter((p) => !existsSync(resolve(root, 'public', p.slice(1))));
        expect(absent).toEqual([]);
    });

    it('ships the lighter copy of every clip the page asks for one of', () => {
        const clips = [...html.matchAll(/data-clips="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)), missing = (list) => list.filter((p) => !existsSync(resolve(root, 'public', p.slice(1))));
        const walls = clips.filter((p) => /\/wall-[^/]+\.mp4$/.test(p)), films = clips.filter((p) => /\/film-[^/]+\.mp4$/.test(p));
        expect(walls.length).toBeGreaterThan(8);
        expect(films.length).toBe(6);
        // The front room's films come in AV1 for a browser that decodes it, the six films of the reel in a small cut.
        expect(missing(walls.map((p) => p.replace(/\.mp4$/, '-av1.mp4')))).toEqual([]);
        expect(missing(films.map((p) => p.replace(/\.mp4$/, '-s.mp4')))).toEqual([]);
        // Whoever has a cut for a window held upright says so, and it is there with its still. Only the agent's own log has none.
        const robots = [...html.matchAll(/<button[^>]*class="src"[^>]*>/g)].map(([tag]) => tag), tall = robots.filter((tag) => /\sdata-tall\s/.test(tag));
        expect(robots.filter((tag) => /data-clips/.test(tag) && !tall.includes(tag)).map((tag) => tag.match(/data-src="(\w+)"/)[1])).toEqual(['agent']);
        const cuts = tall.flatMap((tag) => [...tag.match(/data-clips="([^"]+)"/)[1].split(/\s+/), tag.match(/data-poster="([^"]+)"/)[1]]).map((p) => p.replace(/(-full)?(\.\w+)$/, '-s$2'));
        expect(cuts.length).toBeGreaterThan(26);
        expect(missing(cuts)).toEqual([]);
        expect(missing(cuts.filter((p) => /\/wall-.*\.mp4$/.test(p)).map((p) => p.replace(/\.mp4$/, '-av1.mp4')))).toEqual([]);
    });

    it('labels every tag list one-to-one with its clips, and a film with addresses in it needs no label', () => {
        for (const m of html.matchAll(/data-clips="([^"]+)"[^>]*data-tags="([^"]+)"/g)) expect(m[2].split('|').length).toBe(m[1].split(/\s+/).length);
        expect(html.match(/<button[^>]*id="src-sites"[^>]*>/)[0]).not.toMatch(/data-(tags|marks)/);
    });

    it('credits the films in the loop in time order, from its first second', () => {
        const lists = [...html.matchAll(/data-marks="([^"]+)"/g)].map((m) => m[1].split('|').map((one) => Number(one.split('=')[0])));
        expect(lists.length).toBeGreaterThan(0);
        for (const at of lists) {
            expect(at[0]).toBe(0);
            expect(at).toEqual([...at].sort((a, b) => a - b));
        }
    });

    it('credits the loop of music videos with the same names, at the same seconds, as the front room', () => {
        const marks = html.match(/id="src-films"[^>]*data-marks="([^"]+)"/)[1].split('|').map((one) => one.split('='));
        const { films } = WORK_PROJECTS.find(({ id }) => id === 'films');
        expect(marks.map(([from]) => Number(from))).toEqual(films.map(([from]) => from));
        // Where one video is up, both name it. While they change too fast for that, the Monitor lists whose they are.
        for (const [i, [, who, title]] of films.entries()) expect(marks[i][1]).toBe(title ? `${who}, ${title}` : 'Casper TNG, King Louie, Masicka, Street Bud');
        const words = html.slice(html.indexOf('id="take-films"')).match(/<p class="what">([^<]+)/)[1];
        expect(words).toMatch(/For King Louie and Masicka I was behind the camera/);
        expect(html).not.toMatch(/ten years/i);
    });

    it('says when a count of views was made, wherever it prints one', () => {
        const parts = html.split(/data-fig="directedViews(?:Short)?"/).slice(1);
        expect(parts.length).toBe(3);
        // The line under it, or the same sentence, carries the day.
        for (const after of parts) expect(after.slice(0, 620)).toContain('data-fig="directedViewsAsOf"');
    });

    it('never says he directed the Masicka video, which he filmed', () => {
        const film = html.slice(html.indexOf('id="film-masicka"'), html.indexOf('</div>\n                </div>', html.indexOf('id="film-masicka"')));
        expect(film).toContain('Directed by Donskilachi');
        expect(film).toContain('<dt>My part</dt><dd>Camera</dd>');
    });

    it('keeps the take panels and tabs that no-script readers fall back to', () => {
        expect(html).toContain('<noscript>');
        for (const v of ['monitor', 'crew', 'reel', 'call']) expect(html).toContain(`id="${v}"`);
        expect(html).toContain('data-book-intro');
        expect(html).toContain('id="system-chat"');
        expect(html).toContain('id="registry-graph"');
    });
});

describe('the robots', () => {
    const page = new DOMParser().parseFromString(html, 'text/html');
    it('gives every robot a name, a job, a tool that exists, a colour and its own words', () => {
        const robots = [...page.querySelectorAll('#switcher .src')];
        expect(robots.length).toBe(16);
        for (const r of robots) {
            const { src, tool, tint, scene } = r.dataset;
            const words = page.getElementById(`take-${src}`);
            expect(r.querySelector('.name')?.textContent, src).toMatch(/\S/);
            expect(scene, src).toMatch(/\S/);
            expect(TOOLS[tool], src).toBeDefined();
            expect(tint, src).toMatch(/^#[0-9a-f]{6}$/i);
            expect(words?.querySelector('.job')?.textContent, src).toMatch(/\S/);
            expect(words?.querySelector('h3')?.textContent, src).toMatch(/\S/);
            expect(r.getAttribute('aria-controls'), src).toBe(words.id);
            expect(words.getAttribute('aria-labelledby'), src).toBe(r.id);
        }
    });
    it('stands one known robot behind every number', () => {
        const ids = new Set([...page.querySelectorAll('#switcher .src')].map((r) => r.dataset.src));
        const cells = [...page.querySelectorAll('[data-robot]')].map((c) => c.dataset.robot);
        expect(cells.length).toBe(8);
        expect(new Set(cells).size).toBe(8);
        expect(cells.filter((c) => !ids.has(c))).toEqual([]);
    });
    it('draws one robot per button, once', () => {
        document.body.innerHTML = '<button class="src" data-tool="scissors" data-tint="#6fd3ff"><span class="name">Final Cut Pro AI</span></button><button class="src" data-tool="nope" data-tint="#6fd3ff"><span class="name">X</span></button>';
        expect(drawCrew(document)).toBe(1);
        expect(drawCrew(document)).toBe(0);
        const svg = document.querySelector('.sprite');
        expect(svg.nextElementSibling.className).toBe('name');
        expect(svg.querySelectorAll('.bod rect').length).toBeGreaterThan(50);
        expect(svg.querySelectorAll('.prop rect').length).toBeGreaterThan(5);
    });
    it('refuses an unknown tool or a malformed colour rather than drawing the wrong robot', () => {
        expect(sprite(document, 'nope', '#6fd3ff')).toBeNull();
        expect(sprite(document, 'scissors', 'red')).toBeNull();
    });
});

describe('routeFor', () => {
    const ids = ['fcp', 'agent', 'registry', 'manyroads'];
    it('maps the four tabs', () => {
        for (const v of ['monitor', 'crew', 'reel', 'call']) expect(routeFor(`#${v}`, ids)).toEqual({ view: v, source: null });
    });
    it('lands old long-page anchors on the right view and source', () => {
        expect(routeFor('#gates', ids)).toEqual({ view: 'monitor', source: null });
        expect(routeFor('#system', ids)).toEqual({ view: 'monitor', source: 'registry' });
        expect(routeFor('#system/fcp-mcp-server', ids)).toEqual({ view: 'monitor', source: 'registry' });
        expect(routeFor('#play', ids)).toEqual({ view: 'monitor', source: 'manyroads' });
        expect(routeFor('#contact', ids)).toEqual({ view: 'call', source: null });
        expect(routeFor('#betmetrics', [...ids, 'sites'])).toEqual({ view: 'monitor', source: 'sites' });
    });
    it('opens the reel on one film', () => {
        expect(routeFor('#reel/check', ids)).toEqual({ view: 'reel', source: 'check' });
        expect(routeFor('#crew/check', ids)).toEqual({ view: 'crew', source: null });
    });
    it('deep-links a source by its id, and falls back to the monitor', () => {
        expect(routeFor('#agent', ids)).toEqual({ view: 'monitor', source: 'agent' });
        expect(routeFor('#nope', ids)).toEqual({ view: 'monitor', source: null });
        expect(routeFor('', ids)).toEqual({ view: 'monitor', source: null });
    });
});

describe('agent feed age', () => {
    const data = { generatedAt: '2026-10-31T09:00:00Z', ranInWindow: 4, onTime: 6, jobsWatched: 6, windowHours: 36 };
    it('states the measurement plainly while it is inside its window', () => {
        const s = activitySummary(data, Date.parse('2026-10-31T20:00:00Z'));
        expect(s.stale).toBe(false);
        // A weekly job that ran on Sunday is on time on Friday, though it wrote nothing in 36 hours.
        expect(s.text).toBe('6 of 6 watched jobs ran on time');
    });
    it('compares nothing when the file has no count of the jobs that were on time', () => {
        expect(activitySummary({ ...data, onTime: undefined }, Date.parse('2026-10-31T20:00:00Z')).text).toBe('4 watched jobs wrote a log in 36 h');
    });
    it('says how old it is once the window has passed', () => {
        const s = activitySummary(data, Date.parse('2026-11-05T09:00:00Z'));
        expect(s.stale).toBe(true);
        expect(s.text).toContain('Read 5 days ago');
    });
    it('treats an unreadable timestamp as stale, never as current', () => {
        expect(activitySummary({ ...data, generatedAt: 'nope' }).stale).toBe(true);
    });
    it('formats the HUD date like a slate', () => {
        expect(hudDate('2026-10-31T12:00:00Z')).toBe('31 OCT 26');
        expect(hudDate('nope')).toBe('');
    });
    it('gives a day in words, and its age once it is two days old', () => {
        const now = Date.parse('2026-12-25T18:00:00Z');
        expect(dayText('2026-12-25T12:00:00Z', now)).toBe('25 Dec 2026');
        expect(dayText('2026-12-20T12:00:00Z', now)).toBe('20 Dec 2026, 5 days ago');
        expect(dayText('nope', now)).toBe('');
    });
});

describe('the wall', () => {
    it('names the film that is on at a second of the loop, and nothing before the first', () => {
        const marks = '0=First|1.6=Second|5.8=Third';
        expect(markAt(marks, 0)).toBe('First');
        expect(markAt(marks, 1.59)).toBe('Second');
        expect(markAt(marks, 1.5)).toBe('First');
        expect(markAt(marks, 99)).toBe('Third');
        expect(markAt('2=Late', 1)).toBe('');
        expect(markAt('', 1)).toBe('');
    });
    it('turns every panel, the nearest first, and ends with all of them turned', () => {
        expect(panelTurn(0, 0, 0)).toBe(0);
        expect(panelTurn(.3, 0, 0)).toBeGreaterThan(panelTurn(.3, 1.5, 0));
        for (const far of [0, .5, 1, 2.1, 9]) expect(panelTurn(1, far, 0)).toBeCloseTo(1, 6);
    });
});

describe('the filmed agent run', () => {
    const now = Date.parse('2026-10-31T20:00:00Z');
    it('dates a clean recent run like a slate', () => {
        expect(agentFeedLabel({ recordedAt: '2026-10-31T12:01:35Z', exitCode: 0 }, now)).toBe('31 OCT 26');
    });
    it('says how old the footage is once past the window', () => {
        expect(agentFeedLabel({ recordedAt: '2026-10-27T12:00:00Z', exitCode: 0 }, now)).toBe('27 OCT 26 · 4 DAYS OLD');
    });
    it('refuses a failed or undated run, so the log replay stays on air', () => {
        expect(agentFeedLabel({ recordedAt: '2026-10-31T12:00:00Z', exitCode: 1 }, now)).toBeNull();
        expect(agentFeedLabel({ recordedAt: 'nope', exitCode: 0 }, now)).toBeNull();
        expect(agentFeedLabel(null, now)).toBeNull();
    });
});

describe('the room', () => {
    let api;
    /* The page is one document for its whole life. Here every test opens it again, so the keys and hash the last one
     * listened for are let go first: a room that is gone must not answer the arrow keys. */
    let heard = [];
    const listen = [document, window].map((t) => [t, t.addEventListener]);
    const fill = () => { heard.forEach(([t, a]) => t.removeEventListener(...a)); heard = []; document.documentElement.innerHTML = html.replace(/^[\s\S]*?<html[^>]*>/, '').replace(/<\/html>\s*$/, ''); };
    const answers = (feed = null, activity = {}) => {
        const at = new Date().toISOString();
        const log = { generatedAt: at, windowHours: 36, ranInWindow: 4, onTime: 6, jobsWatched: 6, events: [{ time: '06:47', id: 'daily-brief', label: 'Morning brief compiled and sent' }], ...activity };
        globalThis.fetch = vi.fn((url) => Promise.resolve(String(url).includes('agent-feed')
            ? { ok: !!feed, json: () => Promise.resolve(feed) }
            : { ok: true, json: () => Promise.resolve(log) }));
        return at;
    };
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); };
    const go = (hash) => { window.history.replaceState(null, '', hash || window.location.pathname); };
    beforeEach(() => {
        for (const [t, on] of listen) t.addEventListener = (...a) => { heard.push([t, a]); on.apply(t, a); };
        fill();
        go('');
        window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
        window.HTMLMediaElement.prototype.pause = vi.fn();
        window.HTMLMediaElement.prototype.load = vi.fn();
        window.scrollTo = vi.fn();
        localStorage.removeItem('jd-coach-seen');
        answers();
        api = initMonitor(document, window);
    });
    afterEach(() => { go(''); for (const [t, on] of listen) t.addEventListener = on; });

    const $ = (id) => document.getElementById(id);
    const robot = (id) => $(`src-${id}`);
    const words = (id) => $(`take-${id}`);
    const press = (el, key) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

    it('opens on Final Cut Pro AI with its words up and its clip on the wall', () => {
        expect(api.current).toBe('fcp');
        expect(robot('fcp').getAttribute('aria-selected')).toBe('true');
        expect(words('fcp').hidden).toBe(false);
        expect(document.querySelectorAll('.take:not([hidden])').length).toBe(1);
        expect($('monitor').querySelector('[data-at]').textContent).toBe('01');
        expect($('pgm').getAttribute('src')).toContain('wall-fcp.mp4');
    });

    it('moves the words, the count, the wall and the focus order together', () => {
        robot('bib').click();
        expect(words('bib').hidden).toBe(false);
        expect(words('fcp').hidden).toBe(true);
        expect(document.querySelectorAll('.take:not([hidden])').length).toBe(1);
        expect($('monitor').querySelector('[data-at]').textContent).toBe('09');
        expect(robot('bib').tabIndex).toBe(0);
        expect(robot('fcp').tabIndex).toBe(-1);
        expect(document.querySelectorAll('#switcher [aria-selected="true"]').length).toBe(1);
        expect($('pgm').getAttribute('src')).toContain('wall-bib.mp4');
        expect(document.documentElement.style.getPropertyValue('--light')).toBe(robot('bib').dataset.tint);
    });

    it('does not restart the clip when you press the robot that is already up', () => {
        const before = window.HTMLMediaElement.prototype.play.mock.calls.length;
        robot('fcp').click();
        expect(window.HTMLMediaElement.prototype.play.mock.calls.length).toBe(before);
        expect($('monitor').querySelector('[data-at]').textContent).toBe('01');
    });

    it('shows the right thing for each kind of robot', () => {
        robot('registry').click();
        expect($('graphfeed').hidden).toBe(false);
        expect($('pgm').hidden).toBe(true);
        robot('os').click();
        expect($('pgm').hidden).toBe(false);
        expect($('pgm').getAttribute('src')).toContain('feed-os.mp4');
        expect($('graphfeed').hidden).toBe(true);
        robot('films').click();
        expect($('pgm').hidden).toBe(false);
    });

    it('says which film is on the wall, and says nothing for a robot with one clip', () => {
        robot('films').click();
        expect($('onWall').textContent).toBe('Shortiie Raw, Fire');
        // On this one every site carries its own address.
        robot('sites').click();
        expect($('onWall').textContent).toBe('');
        robot('fcp').click();
        expect($('onWall').textContent).toBe('');
    });

    it('plays the fifteen client sites as one film, the one from the front room', () => {
        robot('sites').click();
        expect($('pgm').getAttribute('src')).toBe('/assets/gate/work/wall-sites.mp4');
        expect($('pgm').loop).toBe(true);
    });

    it.each([
        ['a wide window', false, '/assets/gate/work/wall-films-av1.mp4', '/assets/system/monitor/feed-learning.mp4', /\/film-check\.mp4$/],
        ['a phone held upright', true, '/assets/gate/work/wall-films-s-av1.mp4', '/assets/system/monitor/feed-learning-s.mp4', /\/film-check-s\.mp4$/],
    ])('takes the cut that fits %s, and the lighter copy where the browser decodes it', (_, phone, wall, page, reel) => {
        const plain = window.matchMedia, can = window.HTMLMediaElement.prototype.canPlayType;
        try {
            window.matchMedia = (query) => ({ matches: phone && !query.includes('reduced-motion'), addEventListener() {} });
            window.HTMLMediaElement.prototype.canPlayType = (type) => type.includes('av01') ? 'probably' : '';
            fill();
            api = initMonitor(document, window);
            robot('films').click();
            expect($('pgm').getAttribute('src')).toBe(wall);
            robot('learning').click();
            expect($('pgm').getAttribute('src')).toBe(page);
            // The six music videos keep their own shape. On a phone they come smaller.
            go('#reel/check');
            api.route();
            expect($('pgm').getAttribute('src')).toMatch(reel);
        } finally {
            window.matchMedia = plain;
            window.HTMLMediaElement.prototype.canPlayType = can;
        }
    });

    it('slides the row on a small phone so whoever is up stands in the middle of it', () => {
        const row = robot('sites').parentElement, slid = vi.fn();
        Object.defineProperties(row, { scrollWidth: { value: 960, configurable: true }, clientWidth: { value: 330, configurable: true }, scrollTo: { value: slid, configurable: true } });
        Object.defineProperties(robot('sites'), { offsetLeft: { value: 900 }, offsetWidth: { value: 60 } });
        robot('sites').click();
        expect(slid).toHaveBeenLastCalledWith(expect.objectContaining({ left: 900 - (330 - 60) / 2 }));
        // With all sixteen in view nothing moves.
        Object.defineProperty(row, 'scrollWidth', { value: 330, configurable: true });
        slid.mockClear();
        robot('fcp').click();
        expect(slid).not.toHaveBeenCalled();
    });

    it('ends the words on a whole block on a phone, with an arrow for what follows, and only fades once they are scrolled', () => {
        let told = () => {};
        const { matchMedia } = window;
        window.ResizeObserver = class { constructor(tell) { told = tell; } observe() {} };
        window.matchMedia = (query) => ({ matches: query.includes('max-width: 760px'), addEventListener() {} });
        initMonitor();
        const copy = document.querySelector('#monitor .copy'), words = copy.parentElement, blocks = [...document.querySelectorAll('#take-fcp > *')];
        const box = (node, top, bottom) => { node.getBoundingClientRect = () => ({ top, bottom, height: bottom - top }); };
        const set = (...ends) => { blocks.forEach((node, i) => box(node, ends[i] - 30, ends[i])); told(); return [copy.style.getPropertyValue('--fold'), words.classList.contains('has-more')]; };
        box(copy, 0, 300);
        // The last two do not fit: the edge moves up to the end of the numbers.
        expect(set(20, 60, 110, 311, 170, 258, 342)).toEqual(['42px', true]);
        // One line of nine pixels under the numbers would sit under the arrow, so it waits with the rest.
        expect(set(20, 60, 110, 290, 170, 258, 342)).toEqual(['42px', true]);
        // Everything fits.
        expect(set(20, 60, 110, 250, 170, 200, 270)).toEqual(['40px', false]);
        // A tall list is cut by the fade, or it would leave a hole.
        expect(set(20, 60, 110, 700, 170, 171, 720)).toEqual(['40px', false]);
        set(20, 60, 110, 311, 170, 258, 342);
        copy.scrollTop = 12;
        copy.dispatchEvent(new Event('scroll'));
        expect([copy.style.getPropertyValue('--fold'), words.classList.contains('has-more')]).toEqual(['40px', false]);
        delete window.ResizeObserver;
        window.matchMedia = matchMedia;
    });

    it('holds the Nin logo once it is drawn, and never draws it twice', () => {
        robot('fandom').click();
        expect($('pgm').loop).toBe(false);
        $('pgm').currentTime = 6;
        $('pgm').dispatchEvent(new Event('ended'));
        expect($('pgm').currentTime).toBeCloseTo(Number(robot('fandom').dataset.hold), 3);
    });

    it('replays the agent log from the activity file, with its age', async () => {
        robot('agent').click();
        await settle();
        expect($('logfeed').hidden).toBe(false);
        expect($('logfeed').textContent).toContain('daily-brief');
        expect($('logfeed').textContent).toContain('6 of 6 watched jobs ran on time');
    });

    it('says so when the log cannot be read, instead of showing a quiet day', async () => {
        fill();
        globalThis.fetch = vi.fn(() => Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve(null) }));
        api = initMonitor(document, window);
        robot('agent').click();
        await settle();
        expect($('logfeed').textContent).toContain('could not be read');
    });

    it('plays the filmed run once the feed file confirms it, and says when it was filmed', async () => {
        fill();
        const at = answers({ recordedAt: new Date().toISOString(), exitCode: 0 });
        api = initMonitor(document, window);
        await settle();
        robot('agent').click();
        expect($('pgm').getAttribute('src')).toContain('feed-agent.mp4');
        expect($('logfeed').hidden).toBe(true);
        expect(document.querySelector('[data-filmed]').textContent).toBe(`Filmed ${dayText(at)}.`);
        expect(document.querySelector('[data-activity-line]').textContent).toBe('6 of 6 watched jobs ran on time.');
    });

    it('turns the log into the film when the link opened on the agent before the feed file landed', async () => {
        fill();
        go('#agent');
        answers({ recordedAt: new Date().toISOString(), exitCode: 0 });
        api = initMonitor(document, window);
        await settle();
        expect(api.current).toBe('agent');
        expect($('logfeed').hidden).toBe(true);
        expect($('pgm').getAttribute('src')).toContain('feed-agent.mp4');
    });

    it('keeps the log when the filmed run failed', async () => {
        fill();
        answers({ recordedAt: new Date().toISOString(), exitCode: 1 });
        api = initMonitor(document, window);
        robot('agent').click();
        await settle();
        expect($('logfeed').hidden).toBe(false);
        expect(document.querySelector('[data-filmed]').textContent).toBe('');
    });

    it('chooses with the arrow keys from anywhere, and takes the focus along inside the row', () => {
        press(document.body, 'ArrowRight');
        expect(api.current).toBe('fandom');
        expect(document.activeElement).not.toBe(robot('fandom'));
        robot('fandom').focus();
        press(robot('fandom'), 'ArrowRight');
        expect(api.current).toBe('films');
        expect(document.activeElement).toBe(robot('films'));
        press(robot('films'), 'End');
        expect(api.current).toBe('registry');
        press(robot('registry'), 'ArrowRight');
        expect(api.current).toBe('fcp');
        press(robot('fcp'), 'Home');
        expect(api.current).toBe('fcp');
    });

    it('leaves the arrow keys alone while somebody types', () => {
        press($('chat-input'), 'ArrowRight');
        expect(api.current).toBe('fcp');
    });

    it('steps with the arrows over the words', () => {
        const [back, on] = $('monitor').querySelectorAll('[data-step]');
        on.click();
        expect(api.current).toBe('fandom');
        back.click();
        back.click();
        expect(api.current).toBe('registry');
    });

    it('stops and starts the wall with Space, the button, or a press on the wall', () => {
        const hold = $('hold');
        hold.click();
        expect(api.held).toBe(true);
        expect(hold.getAttribute('aria-pressed')).toBe('true');
        expect(hold.getAttribute('aria-label')).toBe('Play the wall');
        press(document.body, ' ');
        expect(api.held).toBe(false);
        expect(hold.getAttribute('aria-label')).toBe('Pause the wall');
        const point = (type, x) => $('wall').dispatchEvent(new MouseEvent(type, { clientX: x, clientY: 100, bubbles: true }));
        point('pointerdown', 300);
        point('pointerup', 302);
        expect(api.held).toBe(true);
        point('pointerdown', 300);
        point('pointerup', 200);
        expect(api.current).toBe('fandom');
    });

    it('starts on hold under reduced motion, with the picture up', () => {
        fill();
        const was = window.matchMedia;
        window.matchMedia = (q) => ({ matches: /reduced-motion/.test(q), addEventListener() {}, removeEventListener() {} });
        window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
        api = initMonitor(document, window);
        window.matchMedia = was;
        expect(api.held).toBe(true);
        expect($('pgm').getAttribute('poster')).toContain('wall-fcp.webp');
        expect(window.HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    });

    it('shows "Pick a robot" until the first pick, then never again', () => {
        expect($('coach').hidden).toBe(false);
        robot('agent').click();
        expect($('coach').classList.contains('gone')).toBe(true);
        expect(localStorage.getItem('jd-coach-seen')).toBe('1');
        fill();
        initMonitor(document, window);
        expect($('coach').hidden).toBe(true);
    });

    it('shows one room at a time, marks its tab, and stops the wall where something else hangs', () => {
        go('#call');
        api.route();
        expect($('call').hidden).toBe(false);
        expect($('monitor').hidden).toBe(true);
        expect(document.querySelector('.tabs a[href="#call"]').getAttribute('aria-current')).toBe('page');
        expect(document.querySelectorAll('.tabs a[aria-current]').length).toBe(1);
        expect($('onWall').textContent).toBe('');
        expect(window.HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    });

    it('opens the reel on the film in the link, with its clip on the wall', () => {
        go('#reel/check');
        api.route();
        expect($('reel').hidden).toBe(false);
        expect($('film-check').hidden).toBe(false);
        expect(document.querySelectorAll('.reel-take:not([hidden])').length).toBe(1);
        expect($('pgm').getAttribute('src')).toContain('film-check.mp4');
        press(document.body, 'ArrowRight');
        expect($('film-dope').hidden).toBe(false);
    });

    it('stands the robots under their numbers, each a way to its work', () => {
        const stand = [...document.querySelectorAll('.stand a')];
        expect(stand.length).toBe(8);
        for (const a of stand) {
            const id = a.getAttribute('href').slice(1);
            expect(a.dataset.tool).toBe(robot(id).dataset.tool);
            expect(a.textContent.trim()).toBe(robot(id).querySelector('.name').textContent.trim());
            expect(a.querySelector('.sprite')).not.toBeNull();
        }
    });
});

/* The wall's size comes from the stylesheet. Work it out for windows people really have and hold it against 16:9. */
describe('the wall and the shape of a film', () => {
    const css = readFileSync(resolve(root, 'css/monitor.css'), 'utf8');
    const said = (block) => Object.fromEntries([...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
    const plain = said(css.match(/^:root \{([^}]+)\}/m)[1]);
    const low = said(css.match(/\(max-height: 820px\) \{\s*:root \{([^}]+)\}/)[1]);
    const small = said(css.match(/\(max-height: 700px\) \{\s*:root \{([^}]+)\}/)[1]);
    const big = said(css.match(/\(min-width: 1700px\) and \(min-height: 1000px\) \{ :root \{([^}]+)\}/)[1]);
    const wall = (width, height) => {
        const values = { ...plain, ...(height <= 820 ? low : {}), ...(height <= 700 ? small : {}), ...(width >= 1700 && height >= 1000 ? big : {}) };
        const sum = (text) => {
            let out = text;
            while (out.includes('var(')) out = out.replace(/var\((--[\w-]+)\)/g, (_, name) => `(${values[name]})`);
            out = out.replace(/([\d.]+)vw/g, `($1 * ${width / 100})`).replace(/([\d.]+)dvh/g, `($1 * ${height / 100})`).replaceAll('px', '').replaceAll('calc', '').replaceAll('min(', 'Math.min(');
            return Function('clamp', `return ${out}`)((least, want, most) => Math.max(least, Math.min(want, most)));
        };
        return { wide: sum(values['--wall-w']), high: sum(values['--wall-h']), words: sum(values['--words']), column: sum(values['--column']) };
    };

    it.each([[1280, 633], [1280, 720], [1366, 657], [1440, 756], [1440, 789], [1440, 900], [1512, 860], [1536, 730], [1920, 945], [1920, 1080], [2560, 1300]])('shows the whole film at %i by %i', (width, height) => {
        const { wide, high, words, column } = wall(width, height);
        // Four hundredths is less than a line of its picture: nobody sees that much gone.
        expect(wide * 9 / 16 / high).toBeLessThan(1.04);
        expect(high).toBeGreaterThan(height * .4);
        expect(words).toBeGreaterThan(column - 1);
    });
});
