/* The first screen: who made what is on the wall, for as long as it is there, and where the words stand. */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { CLOSER, creditOf, DID, ON_STAGE, REEL, WORK_PROJECTS } from '../js/gate/content.js';
import { CLIPS } from '../js/gate/wall.js';
import { windowPose } from '../js/gate/logic.js';

const page = readFileSync('js/gate/index.js', 'utf8');
const style = readFileSync('css/gate.css', 'utf8');
const onStage = ON_STAGE.map((id) => WORK_PROJECTS.find((piece) => piece.id === id));

/** The length of an mp4 in seconds, from its own header. */
function seconds(file) {
    const bytes = readFileSync(file), at = bytes.indexOf('mvhd') + 4, wide = bytes[at] === 1;
    return (wide ? Number(bytes.readBigUInt64BE(at + 24)) : bytes.readUInt32BE(at + 16)) / bytes.readUInt32BE(at + (wide ? 20 : 12));
}

describe('a turn on the first screen', () => {
    it.each(onStage.map((piece) => [piece.id, piece]))('%s is up for one time round its film', (id, { stay, first = stay }) => {
        for (const end of ['.mp4', '-av1.mp4', '-s.mp4', '-s-av1.mp4']) {
            const length = seconds(`public/assets/gate/work/wall-${CLIPS[id].file}${end}`);
            // It may be cut a little before its end, and it never starts again while the next one is due.
            expect(length, end).toBeGreaterThan(stay - .12);
            expect(length, end).toBeLessThan(stay + 1.7);
        }
        // The first time round is shorter, and long enough to read the credit.
        expect(first).toBeLessThanOrEqual(stay);
        expect(first).toBeGreaterThan(4.5);
    });

    it('opens on the music videos for a whole round, and shows all five pieces once in thirty-five seconds', () => {
        const upTo = (count) => onStage.slice(0, count).reduce((sum, { stay, first = stay }) => sum + first, 0);
        expect(onStage[0].id).toBe('films');
        expect(onStage[0].first ?? onStage[0].stay).toBe(onStage[0].stay);
        expect(upTo(1)).toBeLessThan(10);
        expect(upTo(5)).toBeLessThan(35);
    });

    it.each(onStage.map((piece) => [piece.id, piece]))('%s has a credit from its first second, and none after it ended', (id, { films, stay }) => {
        expect(films[0][0]).toBe(0);
        for (const [i, [from, who, what]] of films.entries()) {
            expect(from, who).toBeLessThan(stay - .5);
            if (i) expect(from - films[i - 1][0], who).toBeGreaterThan(1);
            expect(`${who} ${what}`.length, who).toBeLessThan(60);
        }
    });

    it('says who directed a music video, and never on the two he only filmed', () => {
        expect(creditOf('Street Bud', 'Run My Check Up')).toBe('Run My Check Up, directed by James');
        for (const { artist, title, part } of REEL) expect(creditOf(artist, title).includes('directed'), title).toBe(part === 'Director');
        expect(creditOf('Dimes Caribbean', 'order planner by my studio')).toBe('order planner by my studio');
    });

    it('names the music videos as the list beside them does', () => {
        const { films } = WORK_PROJECTS.find(({ id }) => id === 'films');
        for (const [, who, what] of films) expect(REEL.some(({ artist, title }) => artist === who && title === what), `${who}, ${what}`).toBe(true);
    });

    it('credits the same second on the Monitor as on Work', () => {
        const marks = readFileSync('index.html', 'utf8').match(/id="src-films"[^>]*data-marks="([^"]+)"/)[1].split('|').map((mark) => mark.split('='));
        const { films } = WORK_PROJECTS.find(({ id }) => id === 'films');
        expect(marks.map(([from, words]) => [Number(from), words])).toEqual(films.map(([from, who, what]) => [from, `${who}, ${what}`]));
    });
});

describe('the column of words', () => {
    const clamp = (low, value, high) => Math.min(high, Math.max(low, value));
    const read = (pattern) => style.match(pattern).slice(1).map(Number);
    const [low, vw, high, base] = read(/:root \{ --role: clamp\(([\d.]+)px, ([\d.]+)vw, ([\d.]+)px\); --words: calc\((\d+)px \+ 2\.72 \* var\(--role\)\)/);
    const [narrow, lowS, vwS, highS] = read(/max-width: (\d+)px\) \{ :root \{ --role: clamp\(([\d.]+)px, ([\d.]+)vw, ([\d.]+)px\)/);
    const [less, baseLess] = read(/@media \(max-height: (\d+)px\) \{ :root \{ --words: calc\((\d+)px \+ 2\.72/);
    const [flat, fixed] = read(/@media \(max-height: (\d+)px\) \{ :root \{ --words: (\d+)px; \} \}\n@media \(max-height: 500px\)/);
    const words = (w, h) => {
        const role = w <= narrow ? clamp(lowS, w * vwS / 100, highS) : clamp(low, w * vw / 100, high);
        return h <= flat ? fixed : (h <= less ? baseLess : base) + 2.72 * role;
    };

    it.each([[1181, 700], [1280, 720], [1300, 780], [1366, 768], [1440, 789], [1440, 900], [1920, 1080], [2560, 1300]])('starts where the other tabs put their panel, at %i by %i', (w, h) => {
        const [x, y, wide, tall] = windowPose('crew', w, h);
        expect(y - tall / 2).toBeCloseTo(words(w, h), 1);
        expect(wide).toBeCloseTo(clamp(264, .23 * w, 490), 6);
        expect(x - wide / 2).toBeCloseTo(32, 6);
    });

    it('keeps the credit readable in the gray theme, where its plate stays black', () => {
        const [, hex] = style.match(/\[data-theme=gray\] #on-screen \{ color: #([0-9a-f]{6}); \}/);
        const part = (at) => { const c = parseInt(hex.slice(at, at + 2), 16) / 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
        expect((.2126 * part(0) + .7152 * part(2) + .0722 * part(4) + .05) / .05).toBeGreaterThan(7);
    });

    it('keeps the pictures of the other pieces off a phone where none of them fits whole', () => {
        expect(style).toMatch(/@container [^{]*\(height < 70px\)|@container [^{]*\(max-height: (69|70)px\)/);
    });
});

describe('a phone held sideways', () => {
    it.each([[844, 390], [800, 450], [932, 430]])('has every way to reach him between the buttons and the tabs, at %i by %i', (w, h) => {
        const [x, y, wide, tall] = windowPose('contact', w, h);
        expect(y - tall / 2).toBeGreaterThanOrEqual(56);
        expect(y + tall / 2).toBeLessThanOrEqual(h - 56);
        // Two columns of it, right of the people.
        expect(wide).toBeGreaterThan(w * .6);
        expect(x + wide / 2).toBeLessThanOrEqual(w - 10);
        expect(x - wide / 2).toBeGreaterThan(w * .3);
        expect(style).toMatch(/\.comm-channel \{ display: grid; grid-template: repeat\(3, auto\) 1fr/);
    });
});

describe('what stays in the picture', () => {
    it('is the head and the foot of a film on a very wide window: the wall stops at two to one', () => {
        const [, most] = page.match(/Math\.min\(slot\.offsetWidth, slot\.offsetHeight \* ([\d.]+)\)/);
        // A 16 by 9 film loses an eighth of its height at the most.
        expect((16 / 9) / Number(most)).toBeGreaterThan(.85);
    });

    it('is every name of the crew: none of them goes behind the tabs', () => {
        expect(page).toMatch(/names\[i\]\.y = Math\.min\(names\[i\]\.y, dockTop - label\.offsetHeight/);
    });

    it('is Rogue, beside his own words, for somebody who asked for less motion', () => {
        const say = page.slice(page.indexOf('function say('), page.indexOf('function hush('));
        expect(say).toMatch(/schedule\(\);\n\}\s*$/);
        expect(readFileSync('js/gate/spirit.js', 'utf8')).toMatch(/\* \(reduce \? 1 : 1 - Math\.exp/);
    });
});

describe('the robots on the Monitor', () => {
    it('stand in the order of the pieces on Work, after the one with the numbers', () => {
        const robots = [...readFileSync('index.html', 'utf8').matchAll(/class="src"[^>]*data-src="([a-z]+)"/g)].map(([, id]) => id);
        const same = { fandom: 'g-wiki', bib: 'g-bib', fcp: 'g-fcp' }, work = WORK_PROJECTS.map(({ id }) => id);
        const [first, ...rest] = robots.map((id) => same[id] ?? id);
        expect(first).toBe('g-fcp');
        const places = rest.map((id) => work.indexOf(id)).filter((at) => at >= 0);
        expect(places.length).toBeGreaterThan(7);
        expect(places).toEqual(places.toSorted((a, b) => a - b));
    });
});

describe('the grid of every piece on a phone', () => {
    const figures = JSON.parse(readFileSync('public/data/figures.json', 'utf8')), says = (id, data) => (typeof DID[id] === 'function' ? DID[id](data) : DID[id]);

    it.each(WORK_PROJECTS.map(({ id }) => id))('%s says what he did, with and without the numbers', (id) => {
        for (const data of [figures, null]) {
            expect(says(id, data)).toBeTruthy();
            expect(says(id, data)).not.toMatch(/—|undefined|null/);
            if (id !== 'films') expect(says(id, data).length).toBeLessThan(32);
        }
    });

    it('names only videos he directed beside the word Director', () => {
        for (const { title, part } of REEL) if (part !== 'Director') expect(says('films', figures)).not.toContain(title);
    });

    it('has the closer picture of every piece that asks for one', () => {
        for (const id of CLOSER) expect(existsSync(`public/assets/gate/work/wall-${CLIPS[id].file}-g.webp`), id).toBe(true);
    });
});
