// @vitest-environment jsdom
/* The front page since 5.0.0: a world with three ways to reach him in it, and nothing else to read. */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { distance, makeGround, outline } from '../js/void/pi.js';

const read = (file) => readFileSync(file, 'utf8');
const html = read('void/index.html'), page = new DOMParser().parseFromString(html, 'text/html'), scene = read('js/void/scene.js');

describe('what the page says', () => {
    it('links to three ways to reach him, and of his work only to Nin Online and his studio', () => {
        const links = [...page.querySelectorAll('a')].map((a) => [a.textContent || a.getAttribute('aria-label'), a.getAttribute('href')]);
        expect(links).toEqual([['Nin Online', 'https://www.ninonline.com'], ['TdotsSolutionsz', 'https://tdotssolutionsz.com'], ['Email', 'mailto:dev@jamesdare.com'], ['WhatsApp', 'https://wa.me/@JamesOD6'], ['GitHub', 'https://github.com/DareDev256']]);
    });

    it('looks for no job and never shows a surname', () => {
        const who = JSON.parse(page.querySelector('script[type="application/ld+json"]').textContent);
        expect(who.seeks).toBeUndefined();
        expect(who.name).toBe('James');
        expect(page.querySelector('title').textContent + page.body.textContent).not.toMatch(/Olusoga|\bDare\b|hire|résumé|portfolio/i);
    });

    it('can be read and used without a script, with a picture where the void would be', () => {
        for (const file of [page.querySelector('#still').getAttribute('src'), page.querySelector('source').getAttribute('srcset'), page.querySelector('link[rel=icon]').getAttribute('href'), new URL(page.querySelector('meta[property="og:image"]').content).pathname]) expect(existsSync(`public${file}`), file).toBe(true);
        expect(page.querySelector('#void').getAttribute('aria-hidden')).toBe('true');
    });
});

describe('the ground of the pi', () => {
    const points = outline(), ground = makeGround(points, 52);

    it('goes once round, on the edge all the way, and out is out', () => {
        expect(points.length).toBeGreaterThan(300);
        for (const [x, y, a, b] of points) {
            expect(Math.abs(distance(x, y))).toBeLessThan(5e-4);
            expect(distance(x + a * .001, y + b * .001)).toBeGreaterThan(.0003);
        }
        const [first] = points, last = points.at(-1);
        expect(Math.hypot(first[0] - last[0], first[1] - last[1])).toBeLessThan(.002);
    });

    it('has up on top, and down underneath', () => {
        const top = ground.at(ground.find(.01 * 52, .06 * 52)), under = ground.at(ground.find(0, .02 * 52));
        expect(Math.abs(Math.sin(top.turn / 2))).toBeLessThan(.15);
        expect(Math.abs(Math.cos(under.turn / 2))).toBeLessThan(.2);
        expect(ground.at(ground.whole + 1).x).toBeCloseTo(ground.at(1).x, 6);
    });
});

describe('how it opens', () => {
    const index = read('js/void/index.js'), css = read('css/void.css');

    it('is never a frozen picture: something turns from the first moment, and the picture is only for who cannot have the rest', () => {
        expect(page.querySelector('#seed img').getAttribute('src')).toBe('/assets/void/pi.svg');
        expect(css).toMatch(/#seed img \{[^}]*animation: seed-turn[^}]*infinite/);
        expect(css).toMatch(/#still \{[^}]*display: none/);
        expect(css).toMatch(/@media \(scripting: none\) \{ #still \{ display: block; \}[^}]*\}[^}]*\.who, \.reach, \.tdots \{ opacity: 1; \}/);
        expect(index.match(/dataset\.void = 'still'/g).length).toBe(2);
    });

    it('is opened by him: the sign, a breath, and then his arms', async () => {
        const { OPENING, ORDER } = await import('../js/gate/powers/moves.js');
        expect(OPENING.sign).toBeLessThan(OPENING.burst);
        expect(OPENING.burst).toBeLessThan(OPENING.ends);
        OPENING.marks.reduce((end, [when, long]) => { expect(when).toBeGreaterThanOrEqual(end - 1e-9); return when + long; }, 0);
        expect(OPENING.marks.at(-1)[0] + OPENING.marks.at(-1)[1]).toBeLessThanOrEqual(OPENING.ends);
        expect(ORDER).not.toContain('opening');
    });

    it('can be skipped, and is over by itself', () => {
        expect(index).toMatch(/if \(space\.stage\(\)\) \{ space\.skip\(\); return; \}/);
        expect(scene).toMatch(/if \(t >= DONE\) shut\(\);/);
    });
});

describe('his system', () => {
    it('opens windows, three at once if it must, and every one is thrown away by his hand', async () => {
        const { makeSystem } = await import('../js/void/system.js'), { DEALS } = await import('../js/gate/powers/moves.js');
        const holder = document.createElement('div'), system = makeSystem(holder);
        for (let n = 0; n < system.says.length; n++) {
            const does = system.next(), count = system.open;
            expect(DEALS[does].hits.filter(([, , what]) => what === 'flick').length).toBe(count);
            for (let i = 0; i < count; i++) system.flick();
            expect(system.open).toBe(0);
        }
    });

    it('does what somebody answers for him, and asks only for moves he has', async () => {
        const { makeSystem } = await import('../js/void/system.js'), asked = [], holder = document.createElement('div'), system = makeSystem(holder, { ask: (name) => asked.push(name) });
        for (let n = 0; n < system.says.length; n++) { system.next(); [...holder.querySelectorAll('.window:not(.is-gone) button')].at(0)?.click(); system.clear(); }
        expect(asked.length).toBe(system.says.filter(({ asks }) => asks).length);
        for (const name of asked) expect(scene.match(/export const MOVES = \{([^}]*)\}/)[1]).toContain(`${name}:`);
        expect(JSON.stringify(system.says)).not.toMatch(/—|streak|job|hire/i);
    });
});

describe('who is out there', () => {
    it('gives Rogue a pi of his own, in another stone than the big one', () => {
        expect(scene).toMatch(/pale = makeStone\(T, '#a99bcb'/);
        expect(scene).toMatch(/own\.localToWorld\(spot/);
    });

    it('has his hood all the way up, and the first shadow bots', () => {
        expect(scene).toMatch(/him\.wear\(0, 0\)/);
        expect(scene).toContain("'/assets/void/shadowbot.glb'");
        expect(existsSync('public/assets/void/shadowbot.glb')).toBe(true);
        expect(readFileSync('public/assets/void/shadowbot.glb').equals(readFileSync('public/assets/gate/shadowbot-rig.glb'))).toBe(false);
    });

    it('knows moves that exist, and holds still for people who ask for less motion', async () => {
        const { MOVES } = await import('../js/gate/powers/moves.js');
        const names = [...scene.match(/export const MOVES = \{([^}]*)\}/)[1].matchAll(/(\w+):/g)].map(([, name]) => name);
        expect(names.length).toBe(5);
        for (const name of names) expect(MOVES[name], name).toBeDefined();
        expect(read('js/void/index.js')).toMatch(/prefers-reduced-motion/);
    });
});
