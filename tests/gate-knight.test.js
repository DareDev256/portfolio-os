/* PiKnight in the front room: one helmet, one shadow body, a sign that reads as pi, and hands that never cover it while he waits. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EYE, MOVES, PI, POSES, answer, lids, lines, typing } from '../js/gate/knight.js';

const read = (path) => readFileSync(path, 'utf8'), step = 1 / 120;
const numbers = (value) => typeof value === 'number' ? [value] : Array.isArray(value) ? value.flatMap(numbers) : Object.values(value ?? {}).flatMap(numbers);

describe('the sign on his chest', () => {
    const [hook, bar, left, right, foot] = PI.strokes;
    it('is a pi: a bar on top, two legs under it, the right one with its foot to the right', () => {
        // A bow is where it starts, where it leans to, and where it ends.
        const top = Math.max(...PI.strokes.flatMap(([a, , c]) => [a[1], c[1]]));
        expect(hook[2]).toEqual(bar[0]);
        for (const end of [bar[0], bar[2]]) expect(top - end[1]).toBeLessThan(.003);
        expect(hook[0][1]).toBeLessThan(bar[0][1]);
        // Both legs hang from the bar and stay under it.
        for (const leg of [left, right]) {
            expect(bar[0][1] - leg[0][1]).toBeLessThan(.006);
            expect(leg[0][0]).toBeGreaterThan(bar[0][0]);
            expect(leg[0][0]).toBeLessThan(bar[2][0]);
        }
        expect(left[0][0]).toBeLessThan(right[0][0]);
        // Read from the front, not from the back: the left leg swings out to the left, the right foot turns up to the right.
        expect(left[2][0]).toBeLessThan(left[0][0]);
        expect(foot[0]).toEqual(right[2]);
        expect(foot[2][0]).toBeGreaterThan(foot[0][0] + .02);
        expect(foot[2][1]).toBeGreaterThan(foot[1][1]);
    });
    it('is one pen line, without gaps between its pieces', () => {
        const pieces = lines(PI.strokes);
        expect(pieces).toHaveLength(PI.strokes.length * 4);
        for (const [a, b, thin, thick] of pieces) {
            expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0);
            for (const pen of [thin, thick]) { expect(pen).toBeGreaterThan(.003); expect(pen).toBeLessThan(.009); }
        }
        pieces.forEach((piece, i) => { if (i % 4) expect(piece[0]).toEqual(pieces[i - 1][1]); });
    });
    it('stays in full view while he waits: his fists are on his hips, beside it and under it', () => {
        const wide = Math.max(...PI.strokes.flat(2).filter((v) => typeof v === 'number').map(Math.abs)), low = PI.at[1] - .045;
        const [[x, y], [out]] = POSES.wait.both;
        expect(x).toBeGreaterThan(wide);
        expect(y).toBeLessThan(low);
        expect(out).toBeGreaterThan(.5);
    });
});

describe('his eyes', () => {
    it('sit in the dark of his face, slanted, and are mirrored', () => {
        expect(EYE.at[0] - EYE.half).toBeGreaterThan(.01);
        expect(EYE.at[1]).toBeGreaterThan(.49);
        expect(EYE.slant).toBeGreaterThan(.3);
        expect(read('js/gate/knight.js')).toMatch(/p\.x = abs\(p\.x\)/);
    });
    it('blink every few seconds and are never shut for long', () => {
        let shut = 0, longest = 0, blinks = 0, was = 1;
        for (let t = 0; t < 88; t += step) {
            const open = lids(t);
            expect(open).toBeGreaterThanOrEqual(0);
            expect(open).toBeLessThanOrEqual(1);
            shut = open < .5 ? shut + step : 0;
            longest = Math.max(longest, shut);
            if (open < .5 && was >= .5) blinks++;
            was = open;
        }
        expect(longest).toBeLessThan(.2);
        expect(blinks).toBeGreaterThanOrEqual(20);
        expect(blinks).toBeLessThan(36);
    });
});

describe('what he does', () => {
    it('types in bursts and looks up in between', () => {
        let busy = 0, resting = 0, before = typing(0);
        for (let t = step; t < 46; t += step) {
            const now = typing(t);
            for (const value of numbers(now)) { expect(value).toBeGreaterThanOrEqual(0); expect(value).toBeLessThanOrEqual(1); }
            busy += Number(now.left > .5); resting += Number(now.rest > .9);
            // His head goes up and down softly, only his fingers are quick.
            expect(Math.abs(now.rest - before.rest)).toBeLessThan(.08);
            before = now;
        }
        expect(busy * step).toBeGreaterThan(4);
        expect(resting * step).toBeGreaterThan(4);
    });
    it.each(Object.entries(MOVES))('begins and ends his %s the way he stands', (name, { ends, at }) => {
        for (const t of [0, ends]) {
            const now = at(t), { open, ...rest } = now;
            expect(open, `${name} eyes at ${t}`).toBeCloseTo(1, 2);
            for (const value of numbers(rest)) expect(Math.abs(value), `${name} at ${t}`).toBeLessThan(.012);
        }
        for (const pose of Object.keys(at(ends / 2).poses)) expect(POSES[pose], `${name} asks for ${pose}`).toBeTruthy();
    });
    it.each(Object.entries(MOVES))('never jumps in his %s', (name, { ends, at }) => {
        for (let t = step; t <= ends; t += step) {
            const a = at(t - step), b = at(t);
            for (const key of ['spine', 'look']) b[key].forEach((value, i) => expect(Math.abs(value - a[key][i]), `${key} at ${t.toFixed(3)}`).toBeLessThan(.06));
            expect(Math.abs(b.drop - a.drop)).toBeLessThan(.012);
            for (const pose of Object.keys(b.poses)) expect(Math.abs(b.poses[pose] - a.poses[pose]), `${pose} at ${t.toFixed(3)}`).toBeLessThan(.26);
        }
    });
    it('is startled by the first cut in the wall and gets used to it', () => {
        const all = Array.from({ length: 12 }, (_, i) => answer(i));
        expect(all[0]).toBe('guard');
        expect(all).toContain('cheer');
        expect(all.filter(Boolean).length).toBeLessThanOrEqual(6);
        for (const one of all) if (one) expect(MOVES[one]).toBeTruthy();
    });
});

describe('in the room', () => {
    const scene = read('js/gate/scene.js');
    it('comes from the repository, in one small file', () => {
        const [, path] = scene.match(/'(\/assets\/gate\/piknight\.glb)'/), file = `public${path}`;
        expect(existsSync(file)).toBe(true);
        expect(statSync(file).size).toBeLessThan(260_000);
        expect(scene).not.toMatch(/james-mock\/piknight/);
        expect(read('js/gate/bots.js')).not.toMatch(/makeKnight/);
    });
    it('hears the wall being cut, and salutes when somebody clicks him', () => {
        expect(scene).toMatch(/if \(time >= act\.cut\) \{ act\.cut = Infinity; knight\.startle\(\); \}/);
        expect(scene).toMatch(/knight\.ask\('salute'\)/);
        expect(read('js/gate/index.js')).toMatch(/company/);
    });
    it('holds still for visitors who want less motion', () => {
        const knight = read('js/gate/knight.js');
        expect(knight).toMatch(/const act = !reduce && move/);
        expect(scene).toMatch(/if \(who && !reduce\)/);
    });
});
