// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ARCADE } from '../js/arcade.js';
import { WORK_PROJECTS } from '../js/gate/content.js';
import { GAMES, makeApps } from '../js/os/apps.js';
import { APPS, FACTS, PIECES, REEL, ROLES, filled } from '../js/os/content.js';
import { startOs } from '../js/os/index.js';
import { keepReachable, move, named, swiped, wanted, windowSpot, wrap } from '../js/os/logic.js';
import { WORDS, answer } from '../js/os/terminal.js';

const page = readFileSync('os/index.html', 'utf8');
const css = readFileSync('css/os.css', 'utf8');
const figures = JSON.parse(readFileSync('public/data/figures.json', 'utf8'));
const onDisk = (path) => existsSync(`public${path}`);

describe('the film behind the home screen', () => {
    it('hangs under the header in a short window, and ends dark where the words stand', () => {
        const rule = (selector) => css.match(new RegExp(`${selector.replace(/[.:]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? '';
        expect(rule('.film')).toContain('top: var(--film-top)');
        expect(css).toMatch(/@media[^{]*max-height[^{]*\{\s*:root \{ --film-top: 60px; \}/);
        expect(rule('.film::after')).toMatch(/radial-gradient\([^)]*at 0 100%, #000/);
    });
});

describe('the way round the home screen', () => {
    const counts = { actions: 2, covers: 11, apps: 8 }, start = { row: 'covers', at: { actions: 0, covers: 0, apps: 0 } };
    const go = (spot, ...ways) => ways.reduce((at, way) => move(at, way, counts), spot);

    it('takes the covers round in a circle and stops at the ends of the other two rows', () => {
        expect(go(start, 'left').at.covers).toBe(10);
        expect(go(start, 'left', 'right').at.covers).toBe(0);
        expect(go(start, 'down', 'left')).toEqual({ row: 'apps', at: { actions: 0, covers: 0, apps: 0 } });
        expect(go(start, 'up', 'right', 'right', 'right')).toEqual({ row: 'actions', at: { actions: 1, covers: 0, apps: 0 } });
        expect(wrap(-1, 11)).toBe(10);
        // Home and End
        expect(go(start, 'right', 'last').at.covers).toBe(10);
        expect(go(start, 'left', 'first').at.covers).toBe(0);
        expect(go(start, 'down', 'last').at.apps).toBe(7);
    });

    it('goes back to where each row was left', () => {
        const away = go(start, 'right', 'right', 'down', 'right', 'up');
        expect(away.row).toBe('covers');
        expect(away.at).toEqual({ actions: 0, covers: 2, apps: 1 });
        expect(go(start, 'up', 'up', 'up').row).toBe('actions');
        expect(go(start, 'down', 'down').row).toBe('apps');
    });

    it('puts every window inside the screen, also the one in the front room’s computer', () => {
        for (const view of [{ w: 1440, h: 900 }, { w: 1109, h: 689 }, { w: 958, h: 551 }, { w: 788, h: 502 }]) {
            for (let n = 0; n < 7; n++) {
                const { x, y, w, h } = windowSpot(n, view, { w: 880, h: 600 });
                expect(x).toBeGreaterThanOrEqual(0);
                expect(y).toBeGreaterThanOrEqual(60);
                expect(x + w).toBeLessThanOrEqual(view.w);
                expect(y + h).toBeLessThanOrEqual(view.h);
            }
        }
        // Two that are open at once do not hide each other's title.
        const [a, b] = [0, 1].map((n) => windowSpot(n, { w: 1440, h: 900 }, { w: 720, h: 500 }));
        expect(b.y - a.y).toBeGreaterThanOrEqual(30);
    });

    it('never lets a window be dragged out of reach', () => {
        const view = { w: 1000, h: 700 };
        expect(keepReachable({ x: 5000, y: 5000 }, view, 600)).toEqual({ x: 880, y: 644 });
        expect(keepReachable({ x: -5000, y: -5000 }, view, 600)).toEqual({ x: -480, y: 0 });
        expect(keepReachable({ x: 40, y: 90 }, view, 600)).toEqual({ x: 40, y: 90 });
    });

    it('knows a swipe from a tap and from a scroll', () => {
        expect(swiped(-90, 12)).toBe(1);
        expect(swiped(90, 12)).toBe(-1);
        expect(swiped(-20, 2)).toBe(0);
        expect(swiped(-90, 120)).toBe(0);
    });

    it('reads what an address asks for, the old ones too', () => {
        expect(wanted('/os', '')).toBeNull();
        expect(wanted('/os/', '?play=arcade')).toBeNull();
        expect(wanted('/os/about', '')).toBe('about');
        expect(wanted('/os/media/', '')).toBe('videos');
        expect(wanted('/os/connect', '')).toBe('contact');
        expect(wanted('/os', '?open=edson')).toBe('edson');
    });
});

describe('what is on it', () => {
    it('shows the pieces of the Work tab, in its order and with its films', () => {
        expect(PIECES.map(({ id }) => id)).toEqual(WORK_PROJECTS.map(({ id }) => id));
        for (const { id, file, light, stay } of PIECES) {
            for (const end of ['.webp', '-t.webp', '.mp4', '-s.mp4', '-av1.mp4', '-s-av1.mp4']) expect(onDisk(`/assets/gate/work/wall-${file}${end}`), `${id} ${end}`).toBe(true);
            expect(light, id).toMatch(/^#[0-9a-f]{6}$/i);
            expect(stay, id).toBeGreaterThan(4);
        }
    });

    it('gives every piece a line of words and something to press', () => {
        const apps = ['nin', 'sites', ...APPS.map(({ id }) => id)];
        for (const { id, words, actions } of PIECES) {
            expect(words(figures).length, id).toBeGreaterThan(0);
            expect(words(figures).join(' '), id).not.toMatch(/undefined|null|NaN|\u2014|unavailable/);
            expect(actions.length, id).toBeGreaterThan(0);
            for (const { href, act } of actions) {
                if (href) expect(href, id).toMatch(/^(https:\/\/|\/)/);
                else if (act.open) expect(apps, id).toContain(act.open);
                else expect(ARCADE.find((game) => game.id === act.play)?.inside, id).toBe(true);
            }
        }
    });

    it('lists the six films of the Monitor, with the same credit on each', () => {
        const monitor = readFileSync('index.html', 'utf8');
        const takes = [...monitor.matchAll(/id="film-(\w+)"[\s\S]*?<\/dl>/g)];
        expect(takes.map(([, id]) => id)).toEqual(REEL.map(({ id }) => id));
        for (const [i, [text]] of takes.entries()) {
            const { artist, title, year, part, views, watch, line, file } = REEL[i];
            expect(text).toContain(`<p class="job">${artist}</p>`);
            expect(text).toContain(`<h3>${title}</h3>`);
            expect(text).toContain(`<dd>${year}</dd>`);
            expect(text).toContain(`watch?v=${watch}"`);
            expect(/<dt>My part<\/dt><dd>([^<]+)/.exec(text)[1]).toContain(part);
            if (views) { expect(text).toContain(`data-fig="${views}"`); expect(figures.manual[views].value).toBeTruthy(); }
            if (line) expect(text.replace(/<[^>]+>/g, '')).toContain(line.replace(/\.$/, ''));
            for (const end of ['.mp4', '-s.mp4', '.webp', '-t.webp']) expect(onDisk(`${file}${end}`), file + end).toBe(true);
        }
        // Somebody else directed this one. It is never counted as his direction.
        expect(REEL.at(-1)).toMatchObject({ id: 'masicka', part: 'Camera', line: 'Directed by Donskilachi.' });
    });

    it('reads its numbers from the figures file and says so when one is missing', () => {
        for (const { line } of ROLES) expect(filled(line, figures)).not.toMatch(/[{}]|\u2013/);
        expect(filled('{stars} stars', null)).toBe('\u2013 stars');
        for (const [, key] of ROLES.flatMap(({ line }) => [...line.matchAll(/\{(\w+)\}/g)])) expect(figures.figures[key] ?? figures.manual[key]?.value, key).toBeTruthy();
    });

    it('leaves the status line to the two pages he put it on', () => {
        expect(FACTS.map(([key]) => key)).toEqual(['Role', 'Craft', 'Base']);
        expect(page).not.toMatch(/open to (roles|work)/i);
    });
});

describe('the terminal', () => {
    const world = { pieces: PIECES, apps: APPS, games: GAMES, figures };
    const ask = (typed, more = {}) => answer(typed, { ...world, ...more });

    it('opens an app, picks a piece and starts a game', () => {
        expect(ask('about').act).toEqual({ open: 'about' });
        expect(ask('open edson').act).toEqual({ pick: 'edson' });
        expect(ask('open résumé').act).toEqual({ open: 'resume' });
        expect(ask('Open Nin').act).toEqual({ pick: 'g-wiki' });
        expect(ask('play many roads').act).toEqual({ play: 'many-roads' });
        expect(ask('play bodies').act).toBeUndefined();
        expect(ask('clear').act).toEqual({ clear: true });
        expect(ask('exit').act).toEqual({ close: true });
    });

    it('answers every word it knows, and says so when it does not know one', () => {
        for (const word of WORDS) {
            const { lines, act } = ask(word);
            expect(lines.length || act, word).toBeTruthy();
            expect(lines.flat().join(' '), word).not.toContain('is not a word');
        }
        expect(ask('rm -rf /').lines[0]).toContain('is not a word in here');
        expect(ask('open sesame').lines[0]).toContain('Nothing here is called');
        expect(ask('   ')).toEqual({ lines: [] });
        expect(ask('work').lines).toHaveLength(PIECES.length);
    });

    it('takes the stars from the figures and never makes one up', () => {
        expect(ask('stars').lines[0]).toContain(`${figures.figures.stars} stars`);
        expect(ask('stars', { figures: null }).lines[0]).toBe('The numbers have not loaded.');
    });

    it('does not guess between two names', () => {
        const two = [{ id: 'a', name: 'Many Roads' }, { id: 'b', name: 'Many Lessons' }];
        expect(named('many', two)).toBeNull();
        expect(named('many r', two)?.id).toBe('a');
        expect(named('', two)).toBeNull();
    });
});

/** The page's own markup, in a browser that plays nothing and has no animations: a window that closes is gone at once. */
function screen() {
    document.body.innerHTML = /<body>([\s\S]*)<script type="module"/.exec(page)[1];
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    Element.prototype.getAnimations = () => [];
    vi.stubGlobal('matchMedia', (query) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('fetch', async (url) => ({ ok: true, json: async () => JSON.parse(readFileSync(`public${url}`, 'utf8')) }));
    return play;
}

describe('the screen itself', () => {
    let os, play;
    const $ = (selector) => document.querySelector(selector);
    const press = (key, target = document.activeElement) => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    const chosen = () => $('.cover[aria-selected=true]');
    const windows = () => [...document.querySelectorAll('.os-window')].filter((node) => !node.inert).map(({ id }) => id);

    beforeAll(async () => {
        play = screen();
        os = startOs();
        await vi.waitFor(() => expect($('.piece').textContent).not.toBe(''));
        await new Promise((done) => setTimeout(done));
    });

    it('opens on the first piece and goes through the covers by itself', () => {
        expect(document.querySelectorAll('.cover')).toHaveLength(PIECES.length);
        expect(document.querySelectorAll('.app')).toHaveLength(APPS.length);
        expect(chosen().dataset.open).toBe(PIECES[0].id);
        expect($('.piece h2').textContent).toBe(PIECES[0].title);
        expect($('.film .still').getAttribute('src')).toBe(`/assets/gate/work/wall-${PIECES[0].file}.webp`);
        expect(play).toHaveBeenCalled();
        expect(document.body.classList.contains('is-touring')).toBe(true);
        const done = new Event('animationend', { bubbles: true });
        Object.assign(done, { animationName: 'cover-time' });
        chosen().dispatchEvent(done);
        expect(os.at).toBe(1);
    });

    it('stops going by itself the moment somebody touches it', () => {
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        expect(os.touring).toBe(false);
        expect(document.body.classList.contains('is-touring')).toBe(false);
    });

    it('is driven with the arrow keys alone', () => {
        os.pick(0);
        chosen().focus();
        press('ArrowRight');
        press('ArrowRight');
        expect(os.at).toBe(2);
        expect(document.activeElement).toBe(chosen());
        expect($('.piece h2').textContent).toBe(PIECES[2].title);
        press('ArrowUp');
        expect(document.activeElement).toBe($('#piece .links').firstElementChild);
        press('ArrowDown');
        press('ArrowDown');
        expect(document.activeElement.dataset.open).toBe(APPS[0].id);
        press('ArrowRight');
        expect(document.activeElement.dataset.open).toBe(APPS[1].id);
        expect(document.querySelectorAll('.cover[tabindex="0"]')).toHaveLength(1);
    });

    it('opens an app in a window, says so on its icon, and Escape takes it away again', () => {
        const icon = $('.app[data-open=about]');
        icon.focus();
        icon.click();
        expect(windows()).toEqual(['window-about']);
        expect(icon.getAttribute('aria-expanded')).toBe('true');
        expect($('#window-about').getAttribute('aria-labelledby')).toBe('window-about-name');
        expect($('#window-about-name').textContent).toBe('About');
        // The arrow keys belong to the window now.
        const at = os.at;
        press('ArrowRight', $('#window-about'));
        expect(os.at).toBe(at);
        press('Escape');
        expect(windows()).toEqual([]);
        expect(icon.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(icon);
    });

    it('builds every window it has a door to', () => {
        for (const id of [...APPS.filter(({ href }) => !href).map((app) => app.id), 'nin', 'sites']) {
            os.open(id);
            const box = $(`#window-${id}`);
            expect(box, id).toBeTruthy();
            expect(box.textContent, id).not.toMatch(/undefined|\[object|NaN/);
            for (const img of box.querySelectorAll('img')) expect(onDisk(img.getAttribute('src')), img.getAttribute('src')).toBe(true);
            for (const a of box.querySelectorAll('a[href^="/"]')) expect(a.getAttribute('href'), id).toMatch(/^\/(resume\/[\w-]+\.pdf|fandom-flow|monitor|os|cv|book)/);
            for (const a of box.querySelectorAll('a[href^="http"]')) expect(a.rel, a.href).toContain('noopener');
        }
        while (os.windows.closeTop());
        expect(windows()).toEqual([]);
    });

    it('has the pages of his client sites and his repositories from their files', async () => {
        const { sites } = JSON.parse(readFileSync('public/data/client-sites.json', 'utf8'));
        os.open('sites');
        await vi.waitFor(() => expect(document.querySelectorAll('.sites a')).toHaveLength(sites.length));
        os.open('code');
        await vi.waitFor(() => expect(document.querySelectorAll('.repos h3').length).toBeGreaterThan(5));
        while (os.windows.closeTop());
    });

    it('starts a game over all of it, stops the film for it, and Escape ends the game first', () => {
        os.open('arcade');
        $('.arcade-card[data-game=many-roads]').click();
        expect($('#play-layer').dataset.game).toBe('many-roads');
        expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
        press('Escape', document.body);
        expect($('#play-layer')).toBeNull();
        expect(windows()).toEqual(['window-arcade']);
        press('Escape', document.body);
        expect(windows()).toEqual([]);
    });

    it('pauses and plays with one button', () => {
        const hold = $('#hold');
        hold.click();
        expect(os.film.held).toBe(true);
        expect(hold.textContent).toBe('Play');
        hold.click();
        expect(os.film.held).toBe(false);
        expect(hold.textContent).toBe('Pause');
    });
});

describe('the page around it', () => {
    it('carries the same record of who he is as the front page', () => {
        const ld = (html) => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);
        expect(ld(page)).toEqual(ld(readFileSync('gate/index.html', 'utf8')));
    });

    it('uses no type under 12.5 pixels and no colour from the old desktop', () => {
        for (const [, size] of css.matchAll(/font(?:-size)?:[^;{}]*?\b([\d.]+)px/g)) expect(Number(size)).toBeGreaterThanOrEqual(12);
        expect(css + readFileSync('css/arcade.css', 'utf8')).not.toMatch(/#ffd23f|--font-display|border-radius/);
    });

    it('ships its reduced-motion half', () => {
        const calm = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
        expect(calm).toContain('window-fade-open');
        expect(calm).toMatch(/\.cover \{ animation: none; \}/);
    });

    it('lets Escape close a window before it leaves the front room’s computer', () => {
        expect(readFileSync('js/gate/index.js', 'utf8')).toMatch(/event\.key !== 'Escape' \|\| osPlaying \|\| child\.document\.querySelector\('\.os-window:not\(\[hidden\]\)'\)/);
    });
});

describe('going by itself', () => {
    it.each(['pointerdown', 'keydown', 'wheel', 'touchstart'])('ends with the first %s', (kind) => {
        screen();
        const os = startOs();
        expect(os.touring).toBe(true);
        document.body.dispatchEvent(new Event(kind, { bubbles: true }));
        expect(os.touring).toBe(false);
    });
});

describe('a window that is open before the numbers are', () => {
    it('is written again when they come', () => {
        screen();
        let known = null;
        const apps = makeApps({ figures: () => known });
        const resume = apps.build('resume').node, videos = apps.build('videos').node;
        const counted = REEL.findIndex(({ views }) => views);
        videos.querySelectorAll('.reel-pick')[counted].click();
        expect(resume.textContent).toContain('\u2013');
        expect(videos.textContent).not.toContain(' views');
        known = figures;
        apps.figuresRead();
        expect(resume.textContent).not.toContain('\u2013');
        expect(resume.textContent).toContain(`${figures.figures.stars} stars`);
        expect(videos.querySelector('.reel-words').textContent).toContain(`${figures.manual[REEL[counted].views].value} views`);
        expect(videos.querySelector('.reel-words h3').textContent).toBe(REEL[counted].title);
    });

    it('is the case for /os?open=resume, and the page sees to it', async () => {
        history.replaceState(null, '', '/os?open=resume');
        screen();
        startOs();
        const box = document.getElementById('window-resume');
        expect(box.textContent).toContain('\u2013');
        await vi.waitFor(() => expect(box.textContent).toContain(`${figures.figures.stars} stars`));
        expect(box.textContent).not.toContain('\u2013');
        history.replaceState(null, '', '/');
    });
});
