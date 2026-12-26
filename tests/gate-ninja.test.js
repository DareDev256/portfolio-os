import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeCloth, smoothCloth } from '../js/gate/cloth.js';
import { CYCLE, LEAP, RISE, RUN, blend, dash, stride } from '../js/gate/ninja.js';
import { BACK, fallenLog } from '../js/gate/shrine.js';

const FROM = [-3.6, 0, .23], STONE = [-.27, .116, .12], ALL = LEAP + RISE + 3;
const film = (step = 1 / 120) => Array.from({ length: Math.ceil(ALL / step) }, (_, i) => dash(i * step, FROM, STONE));

describe('Rogue runs to his stone', () => {
    it('sets off where the smoke is and ends exactly on his mark, standing', () => {
        const first = dash(0, FROM, STONE), last = dash(ALL, FROM, STONE);
        expect([first.x, first.y, first.z]).toEqual(FROM);
        [last.x, last.y, last.z].forEach((v, i) => expect(v).toBeCloseTo(STONE[i], 6));
        expect(last).toMatchObject({ run: 0, leap: 0, crouch: 0, turn: 1, landed: true, done: true });
    });

    it('never jumps from one place or pose to another', () => {
        const frames = film();
        for (let i = 1; i < frames.length; i++) {
            const [a, b] = [frames[i - 1], frames[i]];
            expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), i).toBeLessThan(.035);
            for (const key of ['run', 'turn']) expect(Math.abs(b[key] - a[key]), `${key} ${i}`).toBeLessThan(.15);
        }
    });

    it('stays on the floor while he runs, and is over the edge of the stone before he reaches it', () => {
        for (const { x, y, hop } of film()) {
            if (!hop) expect(y).toBe(0);
            expect(y).toBeGreaterThanOrEqual(0);
            // The stone is .37 wide to each side of the middle, in the statue's units.
            if (x > -.37 / .86) expect(y, `at ${x}`).toBeGreaterThanOrEqual(STONE[1] - 1e-9);
        }
    });

    it('lands low and takes his time to stand up', () => {
        const down = film().find(({ landed }) => landed);
        expect(down.crouch).toBe(1);
        expect(down.run + down.leap).toBe(0);
    });

    it('does not skate: the foot that carries him goes back as fast as he goes forward', () => {
        for (const side of ['footL', 'footR']) {
            const at = side === 'footL' ? 0 : .5, a = stride(at + .01), b = stride(at + .15), pace = (a[side][2] - b[side][2]) / (.14 * CYCLE);
            expect(Math.abs(pace / RUN - 1), side).toBeLessThan(.03);
            expect(a[side][1]).toBeCloseTo(b[side][1], 6);
        }
    });

    it('mixes two poses in proportion', () => {
        const a = stride(0), b = stride(.25), half = blend([[a, .5], [b, .5]]);
        expect(half.hip[1]).toBeCloseTo((a.hip[1] + b.hip[1]) / 2, 9);
    });
});

describe('The log he leaves behind', () => {
    it('tumbles once and stands', () => {
        for (let age = .42; age < 2.3; age += .1) {
            expect(fallenLog(age).y).toBeCloseTo(.31, 6);
            expect(fallenLog(age).turn).toBeCloseTo(.06, 6);
        }
        expect(fallenLog(.05, null, .5).y).toBeCloseTo(.81, 2);
    });
    it('flies off to the far side when he kicks it, and is gone', () => {
        const hit = fallenLog(1.6, .2);
        expect(hit.x).toBeGreaterThan(.4);
        expect(hit.y).toBeGreaterThan(.4);
        expect(fallenLog(1.6, .2).gone).toBe(false);
        expect(fallenLog(1.8, .4).gone).toBe(true);
    });
    it('does not wait for ever', () => { expect(fallenLog(BACK + 2.5).gone).toBe(true); });
});

describe('His mantle', () => {
    const COLS = 9, ROWS = 7, cut = (c, r) => [(c / (COLS - 1) - .5) * .5, .6 - r * .06, r < 2 ? 0 : .02 * r];
    const pins = (dx = 0) => { const at = new Float32Array(COLS * 2 * 3); for (let r = 0; r < 2; r++) for (let c = 0; c < COLS; c++) { const p = cut(c, r); at.set([p[0] + dx, p[1], p[2]], (r * COLS + c) * 3); } return at; };
    const make = () => makeCloth({ cols: COLS, rows: ROWS, cut });

    it('hangs at its own length', () => {
        const cloth = make();
        for (let i = 0; i < 240; i++) cloth.step(1 / 90, { pins: pins() });
        expect(cloth.stretch).toBeLessThan(1.06);
        expect(Math.min(...cloth.now.filter((_, i) => i % 3 === 1))).toBeGreaterThan(.2);
    });

    it('comes through a jump across the room and a stalled frame without flying apart', () => {
        const cloth = make();
        cloth.step(1 / 60, { pins: pins() });
        cloth.step(.05, { pins: pins(4), pinsWas: pins(0) });
        for (let i = 0; i < 120; i++) cloth.step(1 / 60, { pins: pins(4) });
        expect(cloth.now.every(Number.isFinite)).toBe(true);
        expect(cloth.stretch).toBeLessThan(1.1);
    });

    it('lies on him, never inside him', () => {
        const cloth = make(), round = [-.3, .35, .02, .3, .35, .02, .08, .08];
        for (let i = 0; i < 200; i++) cloth.step(1 / 90, { pins: pins(), round });
        for (let i = COLS * 2 * 3; i < cloth.now.length; i += 3) expect(Math.hypot(cloth.now[i + 1] - .35, cloth.now[i + 2] - .02)).toBeGreaterThan(.078);
    });

    it('is drawn with every point in place and every side facing one way', () => {
        const cloth = make(), W = COLS * 2 - 1, H = ROWS * 2 - 1, out = new Float32Array(W * H * 3), normal = new Float32Array(W * H * 3);
        expect(smoothCloth(cloth, out, normal)).toEqual({ W, H });
        for (let i = 0; i < W * H * 3; i += 3) expect(Math.hypot(normal[i], normal[i + 1], normal[i + 2])).toBeCloseTo(1, 4);
        expect([...out.slice(0, 3)]).toEqual([...cloth.now.slice(0, 3)]);
    });
});

describe('What the page fetches for him', () => {
    it('is one small model, only when Nin is opened, and the old one is gone', () => {
        const shrine = readFileSync('js/gate/shrine.js', 'utf8'), ninja = readFileSync('js/gate/ninja.js', 'utf8'), scene = readFileSync('js/gate/scene.js', 'utf8');
        expect(ninja).toContain('/assets/gate/rogue-war.glb');
        expect(`${shrine}${ninja}`).not.toMatch(/gate\/rogue\.glb/);
        expect(existsSync('public/assets/gate/rogue.glb')).toBe(false);
        expect(statSync('public/assets/gate/rogue-war.glb').size).toBeLessThan(330_000);
        expect(scene).toMatch(/await import\('\.\/shrine\.js'\)/);
        expect(scene).not.toMatch(/^import .*shrine/m);
    });
    it('is built before he is called, so his first run does not stop the page', () => {
        const scene = readFileSync('js/gate/scene.js', 'utf8');
        expect(scene).toMatch(/await warm\(shrine\.root\);\s+stage\.work\.setShrine\(shrine\)/);
        expect(scene).toMatch(/renderer\.compileAsync\(root, camera, world\)/);
    });
});
