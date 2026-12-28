import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { darkness, shapes } from '../js/gate/outfit.js';
import { ALONE, LAST, STEPS, clothes, grip, makeWardrobe } from '../js/gate/wardrobe.js';

/* His jacket: hood up and black inside, hood back, zip down, hood off (James, 27 Dec 2026). He asked that it starts dark,
 * that people can pull it, and that it still works with every move his figure had. */

const run = (wardrobe, seconds, options) => { let hand = null; for (let t = 0; t < seconds; t += 1 / 60) hand = wardrobe.update(1 / 60, options); return hand; };

describe('the four steps', () => {
    it('starts with the hood up, the zip closed and nothing but dark in it', () => {
        const wardrobe = makeWardrobe();
        expect(wardrobe.at).toBe(0);
        expect(clothes(0)).toEqual({ hood: 0, zip: 0 });
        expect(darkness(0)).toBe(1);
        expect(shapes(0, 0)).toEqual([0, 0, 0, 0, 0, 0]);
    });

    it('goes hood back, zip down, hood off', () => {
        expect(clothes(1)).toEqual({ hood: 1, zip: 0 });
        expect(clothes(2)).toEqual({ hood: 1, zip: 1 });
        expect(clothes(3)).toEqual({ hood: 2, zip: 1 });
        expect(darkness(1)).toBe(0);
        expect(shapes(1, 0)).toEqual([0, 1, 0, 0, 0, 0]);
        expect(shapes(2, 1)).toEqual([0, 0, 0, 0, 1, 1]);
        expect(STEPS).toHaveLength(LAST + 1);
    });

    it('never leaves a gap between two shapes of the hood', () => {
        for (let hood = .5; hood <= 2; hood += .05) expect(shapes(hood, 0).slice(0, 5).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    });
});

describe('pulling on him', () => {
    it('his own hand takes hold before the cloth moves', () => {
        const wardrobe = makeWardrobe();
        wardrobe.pull(.9);
        const first = wardrobe.update(1 / 60);
        expect(first.strength).toBeGreaterThan(0);
        expect(wardrobe.at).toBe(0);
        run(wardrobe, 1);
        expect(wardrobe.at).toBeCloseTo(.9, 2);
        expect(wardrobe.busy).toBe(true);
    });

    it('settles on a step when it is let go, the way it was going', () => {
        const wardrobe = makeWardrobe();
        wardrobe.pull(.6);
        run(wardrobe, 1);
        wardrobe.letGo();
        run(wardrobe, 3);
        expect(wardrobe.at).toBe(1);
        wardrobe.pull(-.6);
        run(wardrobe, 1);
        wardrobe.letGo();
        run(wardrobe, 3);
        expect(wardrobe.at).toBe(0);
        expect(wardrobe.busy).toBe(false);
    });

    it('a small slip is not a step', () => {
        const wardrobe = makeWardrobe();
        wardrobe.pull(.1);
        run(wardrobe, .5);
        wardrobe.letGo();
        run(wardrobe, 2);
        expect(wardrobe.at).toBe(0);
    });

    it('goes all the way down and all the way up again, and his hand goes home', () => {
        const wardrobe = makeWardrobe();
        for (const goal of [LAST, 0]) {
            wardrobe.to(goal);
            expect(run(wardrobe, 6)).toBe(null);
            expect(wardrobe.at).toBe(goal);
        }
    });

    it('pulls his hood up himself when nobody has touched it for a while', () => {
        const wardrobe = makeWardrobe();
        wardrobe.to(LAST);
        run(wardrobe, ALONE - 1);
        expect(wardrobe.at).toBe(LAST);
        run(wardrobe, 9);
        expect(wardrobe.at).toBe(0);
    });

    it('is simply done for somebody who wants no motion, and when his hand is busy', () => {
        const still = makeWardrobe();
        still.to(2);
        expect(still.update(1 / 60, { still: true })).toBe(null);
        expect(still.at).toBe(2);
        const walking = makeWardrobe();
        walking.to(3);
        expect(run(walking, 2, { free: false })).toBe(null);
        expect(walking.at).toBe(3);
    });

    it('his hand never jumps', () => {
        const wardrobe = makeWardrobe();
        wardrobe.to(LAST);
        let last = null;
        for (let t = 0; t < 6; t += 1 / 60) {
            const hand = wardrobe.update(1 / 60);
            if (hand && last) expect(Math.hypot(...hand.at.map((value, i) => value - last.at[i]))).toBeLessThan(.12);
            last = hand;
        }
        for (let at = 0; at <= 3; at += .1) expect(grip(at).at.every(Number.isFinite)).toBe(true);
    });
});

describe('how it is worn', () => {
    const models = readFileSync('js/gate/models.js', 'utf8'), scene = readFileSync('js/gate/scene.js', 'utf8'), page = readFileSync('js/gate/index.js', 'utf8');

    it('is the same figure in every room, on the bones his moves are written for', () => {
        const calls = scene.match(/models\.james\('([\w-]+)'/g);
        expect(calls).toHaveLength(3);
        expect(calls.every((call) => call.includes("'james-j5'"))).toBe(true);
        expect(models).toMatch(/dress\(T, \{ parts, B, reveal, energy/);
    });

    it('a tap is a power, his card is on his name, and a pull is neither', () => {
        expect(page).toMatch(/computerMode \|\| \(dragged && !free\)\) return;/);
        expect(page).toMatch(/hitJames\(event\.clientX, event\.clientY\)\) strike\(event\)/);
        expect(page).toMatch(/hint\.addEventListener\('click', tapJames\)/);
        // Where less motion is asked for, a tap opens the card as it always did.
        expect(page).toMatch(/if \(reduce\) \{ tapJames\(event\); return; \}/);
        expect(page).toMatch(/scene\?\.pullHood\(by\)/);
    });

    it('can be done without a pointer', () => {
        expect(page).toMatch(/const hoodKey = button\(STEPS\[0\]/);
        expect(page).toMatch(/menu\.append\(hoodKey\)/);
    });
});
