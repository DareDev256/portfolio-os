import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STEP, across, footfalls, rip } from '../js/gate/tear.js';

const read = (path) => readFileSync(path, 'utf8');

describe('he tears the room open when he walks', () => {
    it('counts a foot for every half stride and none while he stands', () => {
        const stride = 1.12;
        expect(STEP * 2).toBeCloseTo(stride);
        let feet = 0, at = 0;
        for (let i = 0; i < 400; i++) { feet += footfalls(at, at + stride / 100); at += stride / 100; }
        expect(feet).toBe(8);
        expect(footfalls(at, at)).toBe(0);
    });
    it('opens a slit at once, holds it, and closes it to nothing', () => {
        const life = .98;
        expect(rip(-.01, life)).toEqual({ run: 0, gape: 0 });
        expect(rip(0, life).gape).toBeLessThan(.01);
        expect(rip(.24, life).gape).toBeGreaterThan(.95);
        expect(rip(.24, life).run).toBeCloseTo(1, 2);
        expect(rip(life - .001, life).gape).toBeLessThan(.01);
        expect(rip(life, life)).toEqual({ run: 0, gape: 0 });
        let before = 1;
        for (let age = life * .4; age < life; age += .01) {
            const { gape } = rip(age, life);
            expect(gape).toBeLessThanOrEqual(before + 1e-9);
            before = gape;
        }
    });
    it('shows the colour across from the light of the film', () => {
        const [r, g, b] = across([1.2, .07, .02]);
        expect(r).toBeLessThan(.3);
        expect(Math.min(g, b)).toBeGreaterThan(.9);
        const blue = across([1.3, 1.2, .1]);
        expect(blue[2]).toBeGreaterThan(blue[0] + .6);
        expect(across([.8, .8, .8])).toEqual([1.1, 1.1, 1.1]);
    });
    it('is wired to his feet, and to nobody who asked for less motion', () => {
        const scene = read('js/gate/scene.js');
        expect(scene).toMatch(/const canWalk = \(\) => .*!reduce/);
        expect(scene).toMatch(/hero\.lands = .*footfalls\(stepped, hero\.step\)/);
        expect(scene).toMatch(/if \(hero\.lands && !budget\.low\) \{\s*tear\.step\(/);
        expect(scene).toMatch(/if \(walkingAt === time\) tear\.door\(/);
        expect(scene).toMatch(/tear\.setWall\(room\.wall\)/);
    });
    it('makes no sound before the visitor has touched the page', () => {
        expect(read('js/gate/chime.js')).toMatch(/rip\(event\) \{[\s\S]{0,160}if \(muted \|\| !Audio \|\| !audio && !event\?\.isTrusted\) return;/);
        expect(read('js/gate/index.js')).toMatch(/if \(scene\.stepped\) chime\.rip\(\);/);
    });
});
