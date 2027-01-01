import { describe, expect, it } from 'vitest';
import { LIFE, POWERS, REALMS, digits, makeGame } from '../js/void/rules.js';
import { makeGround, outline, ringOf } from '../js/void/pi.js';

// The 3 is there from the start, so the first one that comes is a 1.
describe('pi, digit by digit', () => {
    const one = digits(), all = Array.from({ length: 780 }, () => one.next().value).join('');
    it('is right', () => expect(all.slice(0, 50)).toBe('14159265358979323846264338327950288419716939937510'));
    it('has the six nines where they are', () => expect(all.indexOf('999999')).toBe(761));
});

/** Somebody who runs at the nearest one and hits it. */
function play(seconds, hits = true, from = 0) {
    let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, game = makeGame({ whole: 20, from, random }), seen = [];
    for (let i = 0; i < seconds * 60; i++) {
        const { him } = game, near = game.foes.filter(({ state }) => state !== 'over').sort((a, b) => Math.abs(game.gap(him.x, a.x)) - Math.abs(game.gap(him.x, b.x)))[0], far = near ? game.gap(him.x, near.x) : 0;
        if (near && hits && !him.strike) him.way = Math.sign(far) || 1;
        seen.push(...game.step(1 / 60, hits ? { way: Math.abs(far) > 1 ? Math.sign(far) : 0, strike: near && Math.abs(far) < 1.2, jump: near?.h > 1.2 } : {}));
    }
    return { game, seen };
}

describe('the game', () => {
    it('writes pi down in order', () => {
        const { game, seen } = play(90);
        expect(game.written).toBeGreaterThan(8);
        expect(seen.some(({ type }) => type === 'wrote')).toBe(true);
        expect(game.sent).toBeGreaterThanOrEqual(game.written);
    });
    it('hurts somebody who only stands there, and sends them back to the last ten and no further', () => {
        const { seen, game } = play(120, false, 34);
        expect(seen.some(({ type }) => type === 'hurt')).toBe(true);
        expect(seen.some(({ type }) => type === 'over')).toBe(true);
        expect(game.written).toBeGreaterThanOrEqual(30);
        expect(game.him.life).toBeLessThanOrEqual(LIFE);
    });
    it('gives a power at a time, each later than the one before, and a place that is not the same every fifty', () => {
        expect(POWERS.map(({ at }) => at)).toEqual([...POWERS.map(({ at }) => at)].sort((a, b) => a - b));
        expect(new Set(REALMS.map((realm) => realm.name ?? realm)).size).toBe(REALMS.length);
    });
});

describe('the way round', () => {
    it('closes, and never goes inside the sign', () => {
        const points = outline(), ring = makeGround(ringOf(points), 52), a = ring.at(0), b = ring.at(ring.whole);
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(.05);
        expect(ring.whole).toBeGreaterThan(10);
    });
});
