// @vitest-environment jsdom
/* The front page since 5.0.0: a world with three ways to reach him in it, and nothing else to read. */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { distance, makeGround, outline } from '../js/void/pi.js';

const read = (file) => readFileSync(file, 'utf8');
const html = read('void/index.html'), page = new DOMParser().parseFromString(html, 'text/html'), scene = read('js/void/scene.js');

describe('what the page says', () => {
    it('links to three ways to reach him, and of his work only to Nin Online', () => {
        const links = [...page.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]);
        expect(links).toEqual([['Nin Online', 'https://www.ninonline.com'], ['Email', 'mailto:dev@jamesdare.com'], ['WhatsApp', 'https://wa.me/@JamesOD6'], ['GitHub', 'https://github.com/DareDev256']]);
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

describe('who is out there', () => {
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
