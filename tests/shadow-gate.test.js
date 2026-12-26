import { describe, expect, it } from 'vitest';
import { TABS, SETTINGS_SCENES, tabId, wrapIndex, swipeDirection, windowPose, spring, frameBudget, activityRows, relativeAge, reloadOnce } from '../js/gate/logic.js';
import { CREW_CAST, CREW_ROLES, INSPIRATION, PROJECTS, WORK_PROJECTS, ROGUE_LINES, rogueTour } from '../js/gate/content.js';
import { GATES } from '../js/studio/slates.js';
import { SHIPS } from '../js/studio/ships.js';
import { existsSync, readFileSync } from 'node:fs';
import { RADIUS, headSurface, rowEnd } from '../js/gate/rogue-head.js';
import { makeFlight } from '../js/gate/flight.js';
import { beat } from '../js/gate/shrine.js';

describe('Shadow Gate navigation', () => {
    it('shows five tabs and resolves the hidden destinations from old links', () => {
        expect(TABS.map(([id]) => id)).toEqual([
            'home', 'work', 'crew', 'contact', 'build',
        ]);
        expect(SETTINGS_SCENES.map(([id]) => id)).toEqual(['style', 'moves', 'photo', 'on-set', 'computer']);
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

    it('leads with the films, keeps every cleared gate and recent ship, and links each one', () => {
        expect(PROJECTS.map((project) => project.id)).toEqual([
            'films', 'g-fcp', 'g-wiki', 'g-bib', 'manyroads', 'sites', 'onelesson', 'paystub', 'stagecheck', 'gold',
        ]);
        for (const { id } of [...GATES, ...SHIPS]) expect(PROJECTS.some((project) => project.id === id), id).toBe(true);
        for (const { link, art } of PROJECTS) {
            expect(link.href).toMatch(/^(https:\/\/|\/)/);
            expect(existsSync(`public${art}`), art).toBe(true);
            // The files in ships/ are wrapped round 3D boxes. Shown flat they read as a broken picture.
            expect(art).not.toContain('/ships/');
        }
    });

    it('says the same work in plain text for readers that do not run the room', () => {
        const plain = readFileSync('gate/index.html', 'utf8').split('<noscript>')[1].split('</noscript>')[0];
        for (const { title } of WORK_PROJECTS) expect(plain, title).toContain(title);
    });

    it('words the Nin role as he picked it: no dates, no announcement, nothing unreleased', () => {
        const nin = WORK_PROJECTS.find(({ id }) => id === 'g-wiki');
        expect([nin.title, nin.type, nin.role]).toEqual(['Creative, Nin Online', 'Hitspark', 'Creative direction and films for the ninja MMORPG.']);
        const pages = [JSON.stringify(nin), readFileSync('gate/index.html', 'utf8'), readFileSync('index.html', 'utf8')]
            .map((text) => text.toLowerCase());
        for (const text of pages) {
            for (const secret of ['samurai mask', 'cat summon', 'black hanzo', 'weapon skin', 'dreads', 'tengu', 'full face mask']) expect(text).not.toContain(secret);
        }
        expect(pages[0]).not.toMatch(/\b(new|now|just|joined|since|20\d\d)\b/);
        for (const [item, artist] of nin.commissioned) expect(item && artist, item).toBeTruthy();
    });

    it('places the inspiration art at the throne outside the Work reel', () => {
        expect(WORK_PROJECTS.some(({ art }) => art === INSPIRATION.art)).toBe(false);
        expect(existsSync(`public${INSPIRATION.art}`)).toBe(true);
    });

    it('has a picture for every piece, and hangs only files that exist', () => {
        for (const { id, thumb, wall } of WORK_PROJECTS) {
            expect(existsSync(`public${thumb}`), thumb).toBe(true);
            if (wall?.poster) expect(existsSync(`public${wall.poster}`), wall.poster).toBe(true);
            if (wall?.figure) expect(existsSync(`public/assets/studio/ships/${wall.figure}.gltf`), wall.figure).toBe(true);
            // Nin brings Rogue; every other piece says what belongs beside it.
            expect(!!wall, id).toBe(id !== 'g-wiki');
        }
        const page = readFileSync('gate/index.html', 'utf8');
        const first = [...page.matchAll(/data-project="([^"]+)"><i class="shot"><img src="([^"]+)"/g)];
        expect(first.map(([, id]) => id)).toEqual(['films', 'g-fcp', 'g-wiki', 'manyroads']);
        for (const [, id, src] of first) expect(src).toBe(WORK_PROJECTS.find((project) => project.id === id).thumb);
        expect(existsSync(`public${page.match(/data-loop="([^"]+)"/)[1]}`)).toBe(true);
    });

    it('links the four client pictures to real client sites, and counts the ones that answered', () => {
        const list = JSON.parse(readFileSync('data/client-sites.json', 'utf8'));
        const known = (Array.isArray(list) ? list : list.sites).map(({ url }) => url);
        const { sites, detail } = WORK_PROJECTS.find(({ id }) => id === 'sites');
        expect(sites).toHaveLength(4);
        for (const { href, art } of sites) {
            expect(known).toContain(href);
            expect(existsSync(`public${art}`), art).toBe(true);
        }
        expect(detail({ figures: { clientSites: 16, clientSitesUp: 15 } })[0]).toMatch(/^15 sites live/);
        expect(INSPIRATION.line).toBe('One mind, many bodies.');
    });

    it('lists the Crew by role and matches each card to a stage character', () => {
        expect(CREW_CAST).toEqual(['pi.exe', 'Shadowbot I', 'Shadowbot II', 'Shadowbot III', 'Rogue'].map((name) => ({ name })));
        expect(CREW_ROLES).toEqual([
            { name: 'Orchestrator', job: 'Plans the work and coordinates hand-offs', actor: 3 },
            { name: 'Builder', job: 'Implements the changes and runs the checks', actor: 1 },
            { name: 'Second opinion', job: 'Reviews decisions and surfaces alternatives', actor: 2 },
            { name: 'Local runner', job: 'Runs tasks on the local machine', actor: 0 },
            { name: 'Rogue', job: 'Imagines the wild option and tries to break the work', actor: 4 },
        ]);
    });
});

describe('Shadow Gate window', () => {
    it('gives Work and Computer large screens and clears the phone HUD', () => {
        const home = windowPose('home', 1584, 990);
        const work = windowPose('work', 1584, 990);
        // With Rogue standing on a phone the Work window steps down for him, and it still ends above the buttons.
        const [, y, , height] = windowPose('work', 390, 844), [, down, , shorter] = windowPose('work', 390, 844, 0, true);
        expect(down - shorter / 2).toBeGreaterThan(y - height / 2);
        for (const [middle, tall] of [[y, height], [down, shorter]]) expect(middle + tall / 2).toBeLessThanOrEqual(844 - 90);
        expect(work[0]).toBeGreaterThan(792);
        expect(windowPose('computer', 1584, 990)[0]).toBeGreaterThan(792);
        expect(work[2]).toBeGreaterThan(home[2]);
        expect(work[3]).toBeGreaterThan(home[3]);
        for (const [tab] of [...TABS, ...SETTINGS_SCENES]) {
            const [x, y, w, h, turn] = windowPose(tab, 390, 844);
            expect(x).toBe(195);
            expect(turn).toBe(0);
            expect(x - w / 2).toBeGreaterThanOrEqual(10);
            expect(y - h / 2).toBeGreaterThan(112);
            expect(y + h / 2).toBeLessThan(750);
        }
    });

    it('drops effects after a sustained slow second, and keeps the downgrade after a pause', () => {
        const budget = frameBudget();
        for (let i = 0; i < 80; i++) budget.sample(16);
        budget.sample(90);
        expect(budget.low).toBe(false);
        budget.reset();
        for (let i = 0; i < 39; i++) budget.sample(25);
        expect(budget.low).toBe(false);
        budget.sample(25);
        expect(budget.average).toBe(25);
        expect(budget.low).toBe(true);
        budget.reset();
        expect(budget.low).toBe(true);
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
        expect(stops.filter(({ project }) => project !== undefined).every(({ project, line }) => line.includes(WORK_PROJECTS[project].title))).toBe(true);
        expect(new Set(ROGUE_LINES.pokes).size).toBe(ROGUE_LINES.pokes.length);
    });

    it('points only at parts of the page that are there', () => {
        const page = readFileSync('gate/index.html', 'utf8') + readFileSync('js/gate/index.js', 'utf8');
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
    it('keeps the plaque up until the smoke covers it, then stands Rogue in front of the star', () => {
        expect(beat('away', 0)).toEqual({ rogue: 0, star: 0, log: 0, stone: 0, plaque: 1, drop: 0 });
        expect(beat('arrive', 0)).toMatchObject({ rogue: 0, plaque: 1 });
        expect(beat('arrive', .4)).toMatchObject({ rogue: 1, plaque: 0 });
        expect(beat('arrive', 2)).toEqual({ rogue: 1, star: 1, log: 0, stone: 1, plaque: 0, drop: 0 });
    });

    it('leaves a log where he stood, and never shows both at once', () => {
        for (let age = 0; age < 1.4; age += .01) {
            const { rogue, log } = beat('leave', age);
            expect(rogue && log, age).toBe(0);
        }
        expect(beat('leave', .4)).toMatchObject({ rogue: 0, log: 1, plaque: 0 });
        expect(beat('leave', 1.2)).toMatchObject({ rogue: 0, star: 0, log: 0, plaque: 1 });
        expect(beat('swap', .4)).toMatchObject({ rogue: 0, star: 1, log: 1, plaque: 0 });
    });

    it('takes the stone away before the next picture is hung', () => {
        for (let age = 0; age < 1.4; age += .01) {
            const { stone, plaque } = beat('leave', age);
            expect(stone * plaque, age).toBe(0);
        }
        expect(beat('leave', .5).stone).toBe(1);
        expect(beat('swap', .4).stone).toBe(1);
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
