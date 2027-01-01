import { describe, expect, it } from 'vitest';
import { TABS, HIS_SCENES, tabId, wrapIndex, swipeDirection, windowPose, inColumn, clearName, UNDER_HIM, spring, frameBudget, activityRows, relativeAge, reloadOnce } from '../js/gate/logic.js';
import { ACCENT, creditOf, CREW_LEAD, CREW_ROLES, INSPIRATION, ON_STAGE, PROJECTS, STUDIO, WORK_PROJECTS, ROGUE_LINES, rogueTour } from '../js/gate/content.js';
import { CLIPS, TALL, focusOf, lightAt, tallPhone, wallHit } from '../js/gate/wall.js';
import { GATES } from '../js/studio/slates.js';
import { SHIPS } from '../js/studio/ships.js';
import { existsSync, readFileSync } from 'node:fs';
import { RADIUS, headSurface, rowEnd } from '../js/gate/rogue-head.js';
import { makeFlight } from '../js/gate/flight.js';
import { beat } from '../js/gate/shrine.js';
import { nookFor } from '../js/gate/rooms.js';

describe('Shadow Gate navigation', () => {
    it('shows five tabs and resolves the hidden destinations from old links', () => {
        expect(TABS.map(([id]) => id)).toEqual([
            'home', 'work', 'crew', 'contact', 'build',
        ]);
        expect(HIS_SCENES.map(([id]) => id)).toEqual(['style', 'moves', 'photo', 'on-set', 'computer']);
        expect(['#photo', '#computer', '#passion', '#work', 'On Set', '#onset', '#style', '#/moves', 'BUILD', '#unknown'].map(tabId))
            .toEqual(['photo', 'computer', 'passion', 'work', 'on-set', 'on-set', 'style', 'moves', 'build', 'home']);
    });

    it('reloads once when a deploy has replaced its code, never in a loop', () => {
        const kept = new Map(), store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
        expect([1000, 4000, 59000, 62000].map((now) => reloadOnce(store, now))).toEqual([true, false, false, true]);
        expect(reloadOnce({ getItem() { throw new Error('blocked'); } }, 0)).toBe(false);
    });

    it('wraps in either direction and distinguishes horizontal swipes', () => {
        expect(wrapIndex(-1, 8)).toBe(7);
        expect(wrapIndex(8, 8)).toBe(0);
        expect(wrapIndex(2, 0)).toBe(0);
        expect([swipeDirection(-85, 20), swipeDirection(96, 26), swipeDirection(80, 71), swipeDirection(12, 0)])
            .toEqual([1, -1, 0, 0]);
    });

    it('opens Work on Nin Online, then Edson Legal, keeps every cleared gate and recent ship, and links each one', () => {
        // James, 26 December: "work should open on Nin then Edson legal my most valuable > least".
        expect(PROJECTS.map((project) => project.id)).toEqual([
            'g-wiki', 'edson', 'stier', 'g-fcp', 'films', 'cars', 'sites', 'onelesson', 'paystub', 'stagecheck', 'manyroads', 'g-bib', 'filters', 'gold',
        ]);
        // James, 25 December: these four on the front page, the games on Work only. 28 December: the studio's film opens the wall
        // again, he has not made a music video in a while. They are second, and the line with the views opens them.
        expect(ON_STAGE).toEqual(['stier', 'films', 'g-wiki', 'g-fcp', 'edson']);
        // "See the work" is the Work tab. It does not open whatever the wall happens to show.
        expect(readFileSync('js/gate/index.js', 'utf8')).not.toMatch(/target\.hash === '#work'/);
        for (const { id } of [...GATES, ...SHIPS]) expect(PROJECTS.some((project) => project.id === id), id).toBe(true);
        for (const { link } of PROJECTS) expect(link.href).toMatch(/^(https:\/\/|\/)/);
    });

    it('shows every public Snapchat filter with its own film and the way to try it, and calls each count what Snapchat calls it', () => {
        const filters = WORK_PROJECTS.at(-1);
        expect([filters.id, filters.title]).toEqual(['filters', 'Snapchat filters']);
        expect(filters.videos.map(({ title }) => title)).toEqual(['Christmas Glow', 'RATED R Squats', 'Countdown Glow', 'They Say I’m AI', 'Holla At Me']);
        for (const { id, href } of filters.videos) {
            for (const end of ['.mp4', '-s.mp4', '-av1.mp4', '-s-av1.mp4', '.webp', '-s.webp']) expect(existsSync(`public/assets/gate/work/wall-${CLIPS[`video-${id}`].file}${end}`), id + end).toBe(true);
            expect(Math.max(...[0, 1, 2, 3].map((second) => lightAt(`video-${id}`, second)[3])), id).toBeGreaterThan(.02);
            expect(href).toMatch(/^https:\/\/www\.snapchat\.com\/lens\/[0-9a-f]{32}$/);
        }
        // The row of the filter that is on the wall is marked by its name.
        for (const [, , what] of filters.films.slice(1)) expect(filters.videos.some(({ title }) => title === what), what).toBe(true);
        // Three different counts, each with its own name.
        const words = filters.detail(null).join(' ');
        expect(words).toContain('502,400 views, 312,400 plays and 14,250 shares');
    });

    it('says the same work in plain text for readers that do not run the room', () => {
        const plain = readFileSync('gate/index.html', 'utf8').split('<noscript>')[1].split('</noscript>')[0];
        for (const { title } of WORK_PROJECTS) expect(plain, title).toContain(title);
        const places = WORK_PROJECTS.map(({ title }) => plain.indexOf(title, plain.indexOf('<h2>Work</h2>')));
        expect(places).toEqual(places.toSorted((a, b) => a - b));
    });

    it('words the Nin role as he picked it: no dates, no announcement, nothing unreleased', () => {
        const nin = WORK_PROJECTS.find(({ id }) => id === 'g-wiki');
        expect([nin.title, nin.type, nin.role]).toEqual(['Creative Director, Nin Online', 'Hitspark', 'Creative direction and films for the ninja MMORPG.']);
        const pages = [JSON.stringify(nin), readFileSync('gate/index.html', 'utf8'), readFileSync('index.html', 'utf8')]
            .map((text) => text.toLowerCase());
        for (const text of pages) {
            for (const secret of ['samurai mask', 'cat summon', 'black hanzo', 'weapon skin', 'tessaiga', 'dreads', 'straw hat', 'full face mask']) expect(text).not.toContain(secret);
        }
        expect(pages[0]).not.toMatch(/\b(new|now|just|joined|since|20\d\d)\b/);
        for (const [item, artist] of nin.commissioned) expect(item && artist, item).toBeTruthy();
    });

    it('places the inspiration art at the throne outside the Work reel', () => {
        expect(WORK_PROJECTS.some(({ art }) => art === INSPIRATION.art)).toBe(false);
        expect(existsSync(`public${INSPIRATION.art}`)).toBe(true);
    });

    it('has a film, a still, a thumbnail and its light for every piece on the wall', () => {
        expect(Object.keys(CLIPS).filter((id) => !CLIPS[id].wide && !CLIPS[id].solo).sort()).toEqual(WORK_PROJECTS.map(({ id }) => id).sort());
        for (const { id, thumb, beside } of WORK_PROJECTS) {
            for (const end of ['.mp4', '-s.mp4', '-av1.mp4', '-s-av1.mp4', '.webp', '-s.webp', '-t.webp']) expect(existsSync(`public/assets/gate/work/wall-${CLIPS[id].file}${end}`), id + end).toBe(true);
            expect(existsSync(`public${thumb}`), thumb).toBe(true);
            expect(ACCENT[id], id).toMatch(/^#[0-9a-f]{6}$/);
            // The room is lit by the clip itself, so a clip nobody measured would leave him in the dark.
            expect(Math.max(...[0, 1, 2, 3].map((second) => lightAt(id, second)[3])), id).toBeGreaterThan(.02);
            if (beside?.figure) expect(existsSync(`public/assets/studio/ships/${beside.figure}.gltf`), beside.figure).toBe(true);
        }
    });

    it('can put each of the six videos on the wall by itself, lit by its own light', () => {
        const { videos } = WORK_PROJECTS.find(({ id }) => id === 'films');
        expect(videos).toHaveLength(6);
        expect(Object.keys(CLIPS).filter((id) => CLIPS[id].wide).sort()).toEqual(videos.map(({ id }) => `video-${id}`).sort());
        for (const { id, title, href } of videos) {
            for (const end of ['.mp4', '-s.mp4', '.webp']) expect(existsSync(`public/assets/system/reel/film-${CLIPS[`video-${id}`].file}${end}`), id + end).toBe(true);
            expect(Math.max(...[0, 1, 2, 3].map((second) => lightAt(`video-${id}`, second)[3])), id).toBeGreaterThan(.02);
            expect(href, title).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/);
        }
    });

    it('lists the same pieces on the first screen as the wall plays, and opens on the first of them', () => {
        const page = readFileSync('gate/index.html', 'utf8');
        const rows = [...page.matchAll(/data-project="([^"]+)"[^>]*><b>([^<]+)<\/b>/g)];
        expect(rows.map(([, id]) => id)).toEqual(ON_STAGE.filter((id) => id !== 'films'));
        expect(page).toMatch(/<a class="cf-count" href="#work" data-project="films">\{\{views\}\}\+ views directed or shot<\/a>/);
        for (const [, id, name] of rows) {
            const { short, title } = WORK_PROJECTS.find((project) => project.id === id);
            expect(name).toBe(short ?? title);
        }
    });

    it('plays the first film in the page while the room loads, and shows its first picture until then', () => {
        const page = readFileSync('gate/index.html', 'utf8'), clip = CLIPS[ON_STAGE[0]], file = `/assets/gate/work/wall-${clip.file}`;
        const video = page.match(/<div id="first"[\s\S]*?<\/div>/)[0];
        for (const word of ['autoplay', 'muted', 'loop', 'playsinline']) expect(video).toContain(word);
        // Its first picture is behind it, a wide one or one for a phone held upright, and only the one that fits is asked for early.
        const style = readFileSync('css/gate.css', 'utf8'), tall = '(max-aspect-ratio: 10/19)';
        expect(TALL).toBe(10 / 19);
        expect(style).toMatch(new RegExp(`#first video \\{[^}]*url\\(${file}\\.webp\\)`));
        expect(style).toMatch(new RegExp(`@media \\(max-aspect-ratio: 10/19\\) \\{ #first video \\{ background-image: url\\(${file}-s\\.webp\\)`));
        expect(page).toContain(`<link rel="preload" as="image" href="${file}-s.webp" media="${tall}"`);
        expect(page).toContain(`<link rel="preload" as="image" href="${file}.webp" media="not all and ${tall}"`);
        // The still stands in for the film's first frame, so the hand-over cannot be seen.
        expect(clip.still).toBe(0);
        const sources = [...video.matchAll(/<source media="([^"]+)" src="([^"]+)"/g)].map(([, media, src]) => [media, src]);
        expect(sources.map(([, src]) => src)).toEqual(['-s-av1.mp4', '-s.mp4', '-av1.mp4', '.mp4'].map((end) => file + end));
        for (const [media, src] of sources) {
            expect(media).toContain('prefers-reduced-motion: no-preference');
            expect(media.includes(tall), src).toBe(/-s(-av1)?\.mp4$/.test(src));
        }
    });

    it('gives a phone held upright the tall cut of a film, and every other window the wide one', () => {
        for (const [w, h] of [[390, 844], [430, 932], [360, 800], [412, 915]]) expect(tallPhone(w, h), `${w}x${h}`).toBe(true);
        for (const [w, h] of [[390, 664], [375, 667], [360, 640], [768, 1024], [1440, 900]]) expect(tallPhone(w, h), `${w}x${h}`).toBe(false);
    });

    it('shows the whole logo of the studio and its address in a low, wide window, with no words standing on them', () => {
        const { films } = WORK_PROJECTS.find(({ id }) => id === 'stier');
        expect(films.filter(([, , , said]) => said)).toEqual([films.at(-1)]);
        expect(readFileSync('js/gate/index.js', 'utf8')).toMatch(/onScreen\.classList\.toggle\('is-said', said\);\n[^\n]*\n {4}if \(!said && onScreen\.dataset\.says/);
        expect(readFileSync('css/gate.css', 'utf8')).toMatch(/#on-screen:is\(\.is-passed, \.is-said\) \{ opacity: 0; \}/);
        // In the film the logo starts 8.6 % from the top and the address ends 77 % down. The wall cuts around the focus, as `cover` does.
        const [, y] = focusOf('stier', 16 / 9);
        for (const wide of [1.1, 1.2, 1.3]) {
            const cut = 1 - 1 / wide;
            expect(.086 - (1 - y) * cut, `above the logo, ${wide}`).toBeGreaterThan(.05);
            expect(.23 - y * cut, `below the address, ${wide}`).toBeGreaterThan(.02);
        }
    });
    it('says whose film is on the wall and his part in it, before the room is up and after', () => {
        const page = readFileSync('gate/index.html', 'utf8'), first = WORK_PROJECTS.find(({ id }) => id === ON_STAGE[0]).films[0];
        expect(page.match(/<p id="on-screen"[^>]*>(.*?)<\/p>/)[1]).toBe(`<b>${first[1]}</b><span>${creditOf(first[1], first[2])}</span>`);
        for (const id of ON_STAGE) {
            const { films, title, short } = WORK_PROJECTS.find((project) => project.id === id);
            expect(films[0][0], id).toBe(0);
            // The words on it name the same thing as the row that is open. The studio's film shows its clients first and signs at
            // the end, and a music video is named after its artist.
            if (id !== 'films') expect(films.at(id === 'stier' ? -1 : 0)[1], id).toBe(short ?? title);
            for (const [, who, what] of films) expect(who && what, id).toBeTruthy();
        }
        // His film of the game is his. The game studio did not make it, and the fights in it were recorded by the players it names.
        expect(WORK_PROJECTS.find(({ id }) => id === 'g-wiki').films.slice(1).map((one) => one.slice(1))).toEqual([['Nin Online on Mac', 'players\u2019 clips, my edit'], ['Nin Online on Mac', 'a film I made']]);
    });

    it('stands a small figure on the empty floor under the words, never on the film it belongs to', () => {
        for (const id of ['onelesson', 'paystub', 'stagecheck']) expect(WORK_PROJECTS.find((one) => one.id === id).beside, id).toEqual({ figure: id });
        const hole = { left: 400, top: 80, width: 1000, height: 560, ledge: { y: 660 }, nook: { left: 32, width: 336, top: 420 } };
        const spot = nookFor(hole, 656);
        expect(spot.x + spot.tall / 2).toBeLessThan(hole.left);
        // Clear of the row of pictures, with air between them, also where the wall ends lower than the row begins.
        for (const foot of [600, 656, 700]) expect(hole.ledge.y - nookFor(hole, foot).foot, foot).toBeGreaterThan(20);
        expect(spot.foot - spot.tall * .82).toBeGreaterThan(hole.nook.top);
        // The words come first: a long text leaves no floor. A phone has none at all.
        expect(nookFor({ ...hole, nook: { ...hole.nook, top: 560 } }, 656)).toBeNull();
        expect(nookFor({ ...hole, nook: null }, 656)).toBeNull();
    });

    it('credits every film on the wall, and never counts the one he only shot as his direction', () => {
        const { films, videos, detail } = WORK_PROJECTS.find(({ id }) => id === 'films');
        expect(films[0][0]).toBe(0);
        expect(films.map(([from]) => from)).toEqual(films.map(([from]) => from).sort((a, b) => a - b));
        const [lead, count] = detail(null);
        for (const [, artist, title] of films) if (title) expect(videos.find((one) => one.title === title), title).toMatchObject({ artist, part: 'Director' });
        expect(videos.filter(({ part }) => part === 'Camera').map(({ artist }) => artist)).toEqual(['King Louie', 'Masicka']);
        expect(count).toMatch(/On two of these six I was behind the camera/);
        // The words call one film his direction, and that one is.
        expect(lead.match(/direct/gi)).toHaveLength(1);
        expect(videos.filter(({ title }) => lead.includes(title))).toMatchObject([{ title: 'Dope Boy', part: 'Director' }]);
        expect(count).not.toMatch(/direct/i);
    });

    it('offers a client site only while it answers, and never by a name nobody checked', () => {
        expect(new URL(STUDIO.href).hostname).toBe('stiersolutions.ca');
        expect(STUDIO.name).toBe('S-Tier Solutions');
        const plain = readFileSync('gate/index.html', 'utf8').split('<noscript>')[1].split('</noscript>')[0];
        expect(plain).toContain(STUDIO.href);
        const sites = WORK_PROJECTS.find(({ id }) => id === 'sites'), listed = JSON.parse(readFileSync(`public${sites.roster}`, 'utf8')).sites;
        // The list comes from the daily check, and on the film every site carries its own address. No name is typed here.
        expect(sites.films).toBeUndefined();
        for (const { name } of listed) if (name !== 'Edson Legal') expect(JSON.stringify(sites), name).not.toContain(name);
        for (const { url } of listed) expect(url).toMatch(/^https:\/\//);
        // The studio's own film shows three pieces it lists on stiersolutions.ca/work, and each is named while it is on the wall. Nowhere else.
        const unnamed = WORK_PROJECTS.map((piece) => piece.id === 'stier' ? { ...piece, films: [] } : piece);
        for (const text of [JSON.stringify(unnamed), plain]) expect(text).not.toMatch(/dimes|kenora/i);
        const edson = WORK_PROJECTS.find(({ id }) => id === 'edson');
        expect(edson.links.map(({ href }) => href)).toEqual(['https://edsonlegal.com', `${STUDIO.href}/work/edson/`]);
        // A law firm's page: what the site does, never who its clients are or what they won.
        expect(edson.detail().join(' ')).not.toMatch(/\$|won|settle|lead screener|dashboard/i);
        expect(INSPIRATION.line).toBe('One mind, many bodies.');
    });

    it('finds the panel a click lands on, and lets a miss go by', () => {
        const place = { x: 0, y: -1, z: -2, w: 5, h: 2.6, r: 7.5, foot: .1 };
        const from = { x: 0, y: 0, z: 5 }, at = (x, y) => {
            const length = Math.hypot(x, y, 7);
            return wallHit(from, { x: x / length, y: y / length, z: -7 / length }, place);
        };
        const middle = at(0, .2);
        expect(middle[0]).toBeCloseTo(.5, 2);
        expect(middle[1]).toBeGreaterThan(.3);
        expect(at(1, .2)[0]).toBeGreaterThan(middle[0]);
        expect(at(0, 6)).toBe(null);
        expect(at(9, .2)).toBe(null);
    });

    it('lists the Crew by role and matches each card to a stage character', () => {
        // One set of names: the card, the label under the figure and the tour say the role.
        expect(CREW_LEAD).toBe('Five of the AI agents James directs.');
        expect(CREW_ROLES).toEqual([
            { name: 'Orchestrator', job: 'Plans the work and coordinates hand-offs', actor: 3 },
            { name: 'Builder', job: 'Implements the changes and runs the checks', actor: 1 },
            { name: 'Second opinion', job: 'Reviews decisions and surfaces alternatives', actor: 2 },
            { name: 'Local runner', job: 'Runs tasks on the local machine', actor: 0 },
            { name: 'Rogue', job: 'Imagines the wild option and tries to break the work', actor: 4 },
        ]);
    });
});

describe('the names under the crew', () => {
    const at = (x, y) => ({ x, y, half: 40 });
    it('takes one name down under any it would stand on, and only then', () => {
        const names = [at(100, 500), null, at(110, 526), at(160, 490)];
        clearName(names, 3, 28);
        expect(names[3].y).toBe(554);
        expect([names[0].y, names[2].y]).toEqual([500, 526]);
        const apart = [at(100, 500), at(200, 498)];
        clearName(apart, 1, 28);
        expect(apart[1].y).toBe(498);
        // Whoever is off the screen has no place to clear.
        expect(() => clearName([at(100, 500), null], 1, 28)).not.toThrow();
    });
});

describe('Shadow Gate window', () => {
    it('gives Work and Computer large screens and clears the phone HUD', () => {
        const home = windowPose('home', 1584, 990);
        const work = windowPose('work', 1584, 990);
        // Work is the whole room: the words, the wall and the row of pieces, between the buttons and the tab bar.
        expect(work[2]).toBeGreaterThan(1500);
        const [, middle, wide, tall] = windowPose('work', 390, 844);
        expect(wide).toBe(390);
        expect(middle - tall / 2).toBeGreaterThanOrEqual(87);
        expect(middle + tall / 2).toBeLessThanOrEqual(844 - 72);
        expect(windowPose('computer', 1584, 990)[0]).toBeGreaterThan(792);
        expect(work[2]).toBeGreaterThan(home[2]);
        expect(work[3]).toBeGreaterThan(home[3]);
        for (const [tab] of [...TABS, ...HIS_SCENES].filter(([id]) => id !== 'work')) {
            const [x, y, w, h, turn] = windowPose(tab, 390, 844);
            expect(x).toBe(195);
            expect(turn).toBe(0);
            expect(x - w / 2).toBeGreaterThanOrEqual(10);
            expect(y - h / 2).toBeGreaterThanOrEqual(100);
            // The tab bar starts at 782.
            expect(y + h / 2).toBeLessThanOrEqual(772);
            // Where James is the picture his face stays clear: he stands in the upper half, the window under him.
            if (UNDER_HIM.includes(tab)) expect(y - h / 2, tab).toBeGreaterThan(380);
        }
    });

    const PANELS = ['crew', 'contact', 'build', 'style', 'moves', 'photo', 'on-set'];

    it('puts the words of every tab in the column under his name, so the room stays clear', () => {
        for (const [w, h] of [[1181, 700], [1280, 720], [1440, 900], [1920, 1080], [2560, 1300]]) {
            const spots = new Set(PANELS.map((tab) => windowPose(tab, w, h).join()));
            expect(spots.size, `${w}`).toBe(1);
            const [x, y, wide, tall] = windowPose('crew', w, h);
            expect(x - wide / 2).toBeCloseTo(32, 6);
            // It ends before the wall begins, under the line below his name, and over the tab bar.
            expect(x + wide / 2, `${w}`).toBeLessThan(w * .27);
            expect(y - tall / 2, `${w}`).toBeGreaterThanOrEqual(124);
            expect(y + tall / 2, `${w}`).toBeLessThan(h - 80);
        }
    });

    it('has the same window sizes for the column in the script and in the style sheet', () => {
        expect(readFileSync('css/gate.css', 'utf8')).toContain('@media (min-width: 1181px) and (min-height: 621px) and (min-aspect-ratio: 4/5) {');
        expect([[1181, 621], [1180, 621], [1181, 620], [1181, 1480]].map(([w, h]) => inColumn('crew', w, h))).toEqual([true, false, false, false]);
        expect(inColumn('computer', 1440, 900)).toBe(false);
    });

    it('docks every panel on one line at the right where a column would be too narrow', () => {
        for (const [w, h] of [[900, 640], [1024, 768], [1180, 820]]) {
            for (const tab of PANELS) {
                const [x, y, wide, tall] = windowPose(tab, w, h);
                expect(x + wide / 2, `${tab} ${w}`).toBeCloseTo(w - 34, 6);
                expect(y - tall / 2, `${tab} ${w}`).toBeGreaterThan(60);
                expect(y + tall / 2, `${tab} ${w}`).toBeLessThan(h - 80);
            }
        }
    });

    it('gives up pixels first and extras last, and takes them back when the machine has time again', () => {
        const budget = frameBudget(), seconds = (n, ms) => { for (let i = 0; i < n * Math.ceil(1000 / ms); i++) budget.sample(ms); };
        seconds(3, 16);
        // One stop, however long, is not a slow machine.
        budget.sample(900);
        seconds(1, 30);
        seconds(1, 16);
        expect([budget.lean, budget.low]).toEqual([false, false]);
        seconds(2, 30);
        expect(budget.average).toBe(30);
        expect([budget.lean, budget.low]).toEqual([true, false]);
        budget.reset();
        seconds(3, 30);
        expect([budget.lean, budget.low]).toEqual([true, true]);
        // Eight good seconds bring the extras back. After the second time they stay off.
        for (const back of [true, true, false]) {
            seconds(8, 16);
            expect(budget.low).toBe(!back);
            expect(budget.lean).toBe(true);
            seconds(3, 30);
            expect(budget.low).toBe(true);
        }
    });

    it('never stops a film because the machine is slow', () => {
        const scene = readFileSync('js/gate/scene.js', 'utf8'), wall = readFileSync('js/gate/wall.js', 'utf8');
        expect(scene).not.toMatch(/reel\.(freeze|rest)\([^)]*budget/);
        expect(wall).not.toMatch(/freeze/);
        // Loading does not count against it either.
        expect(scene).toMatch(/if \(opened && \(openFor \+= dt\) > 2\) budget\.sample/);
    });

    it('springs in either direction and can retarget in flight', () => {
        const channel = { value: 220, velocity: 0 };
        const opening = spring(channel, 600, 1 / 60);
        expect(opening).toBeGreaterThan(220);
        expect(opening).toBeLessThan(600);
        expect(channel.velocity).toBeGreaterThan(0);
        for (let i = 0; i < 100; i++) spring(channel, 220, 1 / 60);
        expect(channel).toEqual({ value: 220, velocity: 0 });
    });
});

describe('Shadow Gate latest activity', () => {
    const latest = { task: 'Recorded task', recordedAt: '2026-12-09T14:42:19Z' };
    const recent = { events: [
        { label: 'Older scheduled job', at: '2026-12-09T13:00:06Z' },
        { label: 'Newer scheduled job', at: '2026-12-09T14:15:28Z' },
        { label: 'Date unavailable' },
    ] };
    it('uses the singleton feed and time-stamped activity without making up rows', () => {
        expect(activityRows(latest, recent).map((row) => row.text)).toEqual([
            'Recorded task', 'Newer scheduled job', 'Older scheduled job',
        ]);
        expect(activityRows(null, null)).toEqual([]);
    });

    it('handles future feeds, retaining the newest occurrence of a task', () => {
        const older = { ...latest, recordedAt: '2026-12-08T11:00:00Z' };
        expect(activityRows({ events: [older, latest] }, null)).toEqual([{ at: latest.recordedAt, text: latest.task }]);
        expect(relativeAge(latest.recordedAt, Date.parse('2026-12-14T14:42:19Z'))).toBe('5d ago');
    });
});

// three.js comes from a CDN at run time, so the flight plan gets the few vector methods it uses.
class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
    set(x, y, z) { return Object.assign(this, { x, y, z }); }
    copy({ x, y, z }) { return this.set(x, y, z); }
    clone() { return new Vector3(this.x, this.y, this.z); }
}

describe('Rogue', () => {
    const stops = rogueTour(WORK_PROJECTS);
    it('tours only tabs that exist, on screen, and ends at Contact', () => {
        for (const { tab, line, spot, phone } of stops) {
            expect(tabId(tab)).toBe(tab);
            expect(line.length).toBeLessThan(80);
            for (const [x, y] of [spot, phone.spot]) {
                expect(Math.min(x, y)).toBeGreaterThan(.04);
                expect(Math.max(x, y)).toBeLessThan(.9);
            }
        }
        expect(stops.at(-1).tab).toBe('contact');
        expect(stops.filter(({ project }) => project !== undefined).every(({ project, line }) => line.includes(WORK_PROJECTS[project].short ?? WORK_PROJECTS[project].title))).toBe(true);
        expect(new Set(ROGUE_LINES.pokes).size).toBe(ROGUE_LINES.pokes.length);
    });

    it('points only at parts of the page that are there', () => {
        const page = ['gate/index.html', 'js/gate/index.js', 'js/gate/contact-card.js'].map((file) => readFileSync(file, 'utf8')).join('');
        for (const { point } of stops.filter((stop) => stop.point)) {
            for (const [, name] of point.matchAll(/[#.]([a-z-]+)/g)) expect(page, point).toContain(name);
        }
        for (const id of ['rogue-says', 'rogue-name', 'rogue-line', 'rogue-text', 'rogue-ghost', 'rogue-actions'])
            expect(page).toContain(`id="${id}"`);
    });

    it('raises two rows out of one head, leaving the face smooth', () => {
        const { position, base } = headSurface();
        const lift = { left: 0, right: 0, face: 0 };
        for (let i = 0; i < position.length; i += 3) {
            const up = Math.hypot(...position.slice(i, i + 3)) - RADIUS, [x, y, z] = base.slice(i, i + 3);
            if (z > 0 && y < .1) lift.face = Math.max(lift.face, up);
            else if (y > .3 && x < -.06) lift.left = Math.max(lift.left, up);
            else if (y > .3 && x > .06) lift.right = Math.max(lift.right, up);
        }
        expect(lift.face).toBeLessThan(.001);
        expect(Math.min(lift.left, lift.right)).toBeGreaterThan(.04);
    });

    it('hangs the loose ends from the back of the head, one each side', () => {
        const [left, right] = [rowEnd(-1), rowEnd(1)];
        expect(left[0]).toBeCloseTo(-right[0]);
        for (const [, y, z] of [left, right]) expect(Math.max(y, z)).toBeLessThan(0);
        expect(Math.hypot(...left)).toBeGreaterThan(RADIUS * .95);
    });

    it('flies to what you touch, then goes back to his place', () => {
        const flight = makeFlight({ Vector3 }), v = (x, y, z) => new Vector3(x, y, z);
        const places = { perch: v(-1, 1, 0), james: v(0, 1, 0), scale: 1 };
        const at = (time) => flight.update({ time, places, pointer: null, size: .5, calm: true, roam: false }).goal.clone();
        expect(at(0)).toEqual(places.perch);
        flight.want(v(2, .5, .5), { time: 1, hold: 2 });
        expect(at(1.5)).toEqual(v(2, .5, .5));
        expect(at(3.5)).toEqual(places.perch);
        flight.want(v(2, .5, .5), { time: 4, hold: 2 });
        flight.release();
        expect(at(4.1)).toEqual(places.perch);
    });
});

describe('The Nin corner', () => {
    it('keeps the plaque up until the smoke covers it, then brings the stone and the star up', () => {
        expect(beat('away', 0)).toEqual({ star: 0, log: 0, stone: 0, plaque: 1 });
        expect(beat('arrive', 0)).toMatchObject({ star: 0, plaque: 1 });
        expect(beat('arrive', .4)).toMatchObject({ stone: 1, plaque: 0 });
        expect(beat('arrive', 2)).toEqual({ star: 1, log: 0, stone: 1, plaque: 0 });
    });

    it('is the ninja on his button: Rogue is the name of the purple guide', () => {
        const button = readFileSync('gate/index.html', 'utf8').match(/<button id="rogue-swap"[^>]*>[^<]*/)[0];
        expect(button).toContain('>Tap the ninja');
        expect(button.replace('id="rogue-swap"', '')).not.toMatch(/rogue/i);
    });

    it('leaves a log where he stood, then nothing', () => {
        expect(beat('leave', .02)).toMatchObject({ log: 0, plaque: 0 });
        expect(beat('leave', .4)).toMatchObject({ log: 1, plaque: 0 });
        expect(beat('leave', 1.2)).toMatchObject({ star: 0, log: 0, stone: 0, plaque: 1 });
    });

    it('gives a picked piece half a second for its film, then its still is up', () => {
        const page = readFileSync('js/gate/index.js', 'utf8'), waits = [...page.matchAll(/reel\.show\((?:[^()]|\([^()]*\))*, (\d+)\)/g)].map(([, ms]) => Number(ms));
        expect(waits).toEqual([500, 500]);
        // Under a second its still is asked for together with the film.
        expect(readFileSync('js/gate/wall.js', 'utf8')).toMatch(/if \(patience < 1000\) picture\(id\)/);
    });

    it('takes the stone away before the next picture is hung', () => {
        for (let age = 0; age < 1.4; age += .01) {
            const { stone, plaque } = beat('leave', age);
            expect(stone * plaque, age).toBe(0);
        }
        expect(beat('leave', .5).stone).toBe(1);
    });
});

describe('James OS', () => {
    it('sharpens a block once it has been revealed', () => {
        const css = readFileSync('css/portfolio.css', 'utf8');
        const shown = css.match(/\.scroll-reveal\[data-reveal\]\.scroll-reveal--visible \{([^}]*)\}/)?.[1] ?? '';
        expect(shown).toContain('filter: none');
        expect(shown).toContain('opacity: 1');
    });
});
