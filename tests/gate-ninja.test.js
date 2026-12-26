import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeCloth, smoothCloth } from '../js/gate/cloth.js';
import { comesBy } from '../js/gate/logic.js';
import { CYCLE, RISE, RUN, TALL, blend, course, straight, stride } from '../js/gate/ninja.js';
import { ledgeRun } from '../js/gate/rooms.js';
import { BACK, fallenLog } from '../js/gate/shrine.js';
import { COLOURS, RATE, grid, held } from '../js/gate/sprite.js';

const FROM = [-3.6, 0, .23], STONE = [-.27, .116, .12], SIZE = .98;
const film = (way, step = 1 / 120) => Array.from({ length: Math.ceil((way.lasts + .4) / step) }, (_, i) => way.at(i * step));
/** Nowhere from one picture to the next does he jump to another place or another pose. */
function flows(frames, most = .045) {
    for (let i = 1; i < frames.length; i++) {
        const [a, b] = [frames[i - 1], frames[i]];
        expect(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), i).toBeLessThan(most);
        for (const key of ['run', 'leap', 'crouch', 'turn']) expect(Math.abs(b[key] - a[key]), `${key} ${i}`).toBeLessThan(b.landed && !a.landed ? 1.01 : .15);
        expect(b.gone, i).toBeGreaterThanOrEqual(a.gone);
    }
}

describe('The ninja runs to his stone', () => {
    const way = straight(FROM, STONE), frames = film(way);

    it('sets off where the smoke is and ends exactly on his mark, standing', () => {
        const first = way.at(0), last = way.at(way.lasts + 1);
        expect([first.x, first.y, first.z]).toEqual(FROM);
        [last.x, last.y, last.z].forEach((v, i) => expect(v).toBeCloseTo(STONE[i], 6));
        expect(last).toMatchObject({ run: 0, leap: 0, crouch: 0, turn: 1, landed: true, done: true });
    });

    it('never jumps from one place or pose to another', () => flows(frames));

    it('stays on the floor while he runs, and is over the edge of the stone before he reaches it', () => {
        for (const { x, y, hop } of frames) {
            if (!hop) expect(y).toBe(0);
            expect(y).toBeGreaterThanOrEqual(0);
            // The stone is .37 wide to each side of the middle, in the statue's units.
            if (x > -.37 / SIZE) expect(y, `at ${x}`).toBeGreaterThanOrEqual(STONE[1] - 1e-9);
        }
    });

    it('lands low and takes his time to stand up', () => {
        const down = frames.find(({ landed }) => landed);
        expect(down.crouch).toBeCloseTo(1, 6);
        expect(down.run + down.leap).toBe(0);
        expect(way.lasts - way.lands).toBeCloseTo(RISE, 9);
    });

    it('does not skate: the foot that carries him goes back as fast as he goes forward', () => {
        for (const side of ['footL', 'footR']) {
            const at = side === 'footL' ? 0 : .5, a = stride(at + .01), b = stride(at + .09), pace = (a[side][2] - b[side][2]) / (.08 * CYCLE);
            expect(Math.abs(pace / RUN - 1), side).toBeLessThan(.03);
            expect(a[side][1]).toBeCloseTo(b[side][1], 6);
        }
    });

    it('mixes two poses in proportion', () => {
        const a = stride(0), b = stride(.25), half = blend([[a, .5], [b, .5]]);
        expect(half.hip[1]).toBeCloseTo((a.hip[1] + b.hip[1]) / 2, 9);
    });
});

describe('The way he takes over the page', () => {
    // Up over the first tab, along the tabs, and into the picture on the wall, far behind them.
    const over = course([-.62, -1.5, 0], [[.40, 0, 0, 'hop', .34], [1.2, 0, 0, 'run'], [2.8, 0, 0, 'hop'], [3.9, 0, 0, 'run'], [5, 1.4, -3, 'dive', .42]]), frames = film(over);

    it('is one movement from the first puff of smoke to the last', () => {
        // He comes up from under the page, so his first leap is a fast one.
        flows(frames.slice(0, frames.findIndex(({ over: gone }) => gone)), .065);
        expect(frames.at(-1)).toMatchObject({ over: true });
        expect(frames.filter(({ over: done }) => done)[0].z).toBeCloseTo(-3, 6);
    });

    it('keeps his pace through a jump between two runs', () => {
        const hop = over.legs[2];
        expect(hop.how).toBe('hop');
        expect(hop.far / hop.span / RUN).toBeCloseTo(1, 2);
    });

    it('comes down on the foot whose turn it is', () => {
        for (const leg of over.legs.filter(({ how }) => how === 'hop')) expect(((leg.gone + leg.adds) / (RUN * CYCLE / 2)) % 1).toBeCloseTo(0, 6);
    });

    it('clears what he jumps over by as much as it says', () => {
        const first = frames.filter((_, i) => i / 120 < over.legs[1].t);
        expect(Math.max(...first.map(({ y }) => y))).toBeCloseTo(.34, 1);
    });
});

describe('The way along the row of pictures', () => {
    // Work at 1440 x 900: the picture that was picked, the row's upper edge, the stone, and his size on the page, in pixels.
    const run = (x) => ledgeRun({ x, y: 716, step: 126 }, 1275, 706, 190, [-.23, .10, .10]);

    it('starts on the picture that was picked, stays on their tops and ends on the stone', () => {
        const [from, stops] = run(420), tops = -(716 - 706) / 190;
        expect(from[0] * 190 + 1275).toBeCloseTo(420, 6);
        expect(stops.at(-1)).toEqual([-.23, .10, .10, 'land']);
        let last = from[0];
        for (const [x, y, , how] of stops.slice(0, -1)) {
            expect(x).toBeGreaterThan(last);
            expect(y).toBeCloseTo(tops, 6);
            expect(['hop', 'run']).toContain(how);
            last = x;
        }
        flows(film(course(from, stops)));
    });

    it('leaps as much as it runs, and is over before anybody waits for it', () => {
        for (const x of [180, 300, 420, 546]) {
            const [from, stops] = run(x), hops = stops.filter(([, , , how]) => how === 'hop').length;
            expect(course(from, stops).lands, x).toBeLessThan(3.2);
            expect(hops, x).toBeGreaterThan(0);
            expect(stops.length - 1 - hops, x).toBeLessThanOrEqual(hops + 1);
        }
        expect(run(420)[1].map(([, , , how]) => how)).toEqual(['hop', 'run', 'hop', 'land']);
    });

    it('is left alone when the stone is right there', () => expect(run(1100)).toBe(null));
});

describe('When he comes by on the first screen', () => {
    const now = { piece: 'g-wiki', tab: 'home', up: 1, since: 90, narrow: false, busy: false };

    it('is while Nin is on the wall', () => expect(comesBy(now)).toBe(true));
    it('is before he says hello, never in the middle of it', () => {
        const page = readFileSync('js/gate/index.js', 'utf8');
        for (const speaks of ['offerTour', 'welcomeBack']) expect(page).toMatch(new RegExp(`function ${speaks}\\(\\) \\{\\s+if \\(onHisWay\\(\\)\\) \\{ setTimeout\\(${speaks}, 700\\); return; \\}`));
        // Whether he came or could not come, the wait for him is over.
        expect(page).toMatch(/cameBy === -Infinity && auto && !over && !laps/);
        expect(page).toMatch(/\)\) cameBy = time;[\s\S]{0,120}else if \(time - shownAt > 2\.6\) cameBy = time - 40;/);
    });
    it.each([['another film is up', { piece: 'stier' }], ['another tab is open', { tab: 'crew' }], ['it is a phone', { narrow: true }], ['somebody is talking or a card is open', { busy: true }],
        ['he was here less than a minute ago', { since: 59 }], ['Nin has only just come up', { up: .2 }], ['Nin is about to go', { up: 3.4 }]])('is not when %s', (_, but) => expect(comesBy({ ...now, ...but })).toBe(false));
});

describe('The ninja, dot by dot', () => {
    const sprite = readFileSync('js/gate/sprite.js', 'utf8'), rogue = readFileSync('js/gate/rogue.js', 'utf8'), ninja = readFileSync('js/gate/ninja.js', 'utf8');

    it.each([[1440, 900, 3], [2880, 1800, 7], [1169, 2532, 5]])('covers a canvas of %i x %i with whole dots', (w, h, cell) => {
        const { across, up, wide, high, over } = grid(w, h, cell);
        expect([wide / cell, high / cell]).toEqual([across, up]);
        expect(wide).toBeGreaterThanOrEqual(w);
        expect(wide - w).toBeLessThan(cell);
        // Whatever is left over hangs over the top edge, so the dots stand on the page's own pixels from the bottom up.
        expect(over).toBe(h - high);
        expect(over).toBeLessThanOrEqual(0);
        expect(over).toBeGreaterThan(-cell);
    });

    it('holds each of his pictures as long as the game does', () => {
        expect(RATE * CYCLE).toBeCloseTo(6, 9);
        expect(held(.0999)).toBeCloseTo(1 / 15, 9);
        expect(new Set(Array.from({ length: 60 }, (_, i) => held(i / 60))).size).toBe(15);
    });

    it('has a handful of colours, and no violet among them', () => {
        expect(COLOURS.length).toBeLessThanOrEqual(24);
        for (const hex of COLOURS) {
            const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
            expect(Math.min(r, b) - g, hex).toBeLessThan(8);
        }
    });

    it('puts the room’s own lamps back the moment his picture is taken', () => {
        expect(sprite).toMatch(/const back = light\(\);\s+renderer\.render\(world, camera\);\s+back\(\);/);
        expect(sprite).toMatch(/camera\.layers\.mask = layers;/);
        // His small picture is kept in the colours of the screen. In linear light his hood came out light grey.
        expect(sprite).toMatch(/colorSpace: T\.SRGBColorSpace \}\)[\s\S]{0,420}fine\.isXRRenderTarget = true;/);
        expect(rogue).toMatch(/const back = inDots \? sprite\.settle\([^)]*\) : null;\s+sprite\.draw\(camera\);\s+back\?\.\(\);/);
    });

    it('is one body, borrowed by whichever room he is in, and in the round once he has landed', () => {
        expect(readFileSync('js/gate/shrine.js', 'utf8')).toMatch(/ninja\.dots = !reduce && !run\.landed;/);
        expect(rogue.match(/makeNinja\(/g)).toHaveLength(1);
        expect(readFileSync('js/gate/shrine.js', 'utf8')).not.toContain('makeNinja');
        expect(TALL).toBeCloseTo(1.034, 3);
        expect(ninja).not.toMatch(/hair-|locs|braid/i);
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

    it('comes back in front of his arm after a flip has thrown it behind', () => {
        // His arm hangs just inside it, and the cloth has ended up on the far side of that arm.
        const arm = [-.3, .35, .02, .3, .35, .02, .08, .08], middle = (4 * COLS + 4) * 3 + 2;
        const after = (how) => {
            const cloth = make();
            cloth.put((x, y, z) => [x, y, y > .53 ? z : -.16]);
            for (let i = 0; i < 240; i++) cloth.step(.01, { pins: pins(), round: arm, ...how(cloth) });
            return cloth;
        };
        // Left to itself it stays there, and so it does when he pulls at it without letting it slip past his arm.
        expect(after(() => ({})).now[middle]).toBeLessThan(-.04);
        expect(after(({ pattern }) => ({ home: pattern, keep: .05 })).now[middle]).toBeLessThan(-.04);
        const drawn = after(({ pattern }) => ({ home: pattern, keep: .05, loose: 0 }));
        expect(drawn.now[middle]).toBeGreaterThan(.09);
        expect(drawn.stretch).toBeLessThan(1.1);
    });

    it('is drawn to where it hangs, and is not set swinging by that', () => {
        const cloth = make(), middle = (4 * COLS + 4) * 3 + 2, off = () => cloth.pattern[middle] - cloth.now[middle];
        cloth.put((x, y, z) => [x, y, y > .53 ? z : z - .16]);
        expect(off()).toBeCloseTo(.16, 5);
        for (let i = 0; i < 80; i++) {
            cloth.step(.01, { pins: pins(), gravity: 0, home: cloth.pattern, keep: .05 });
            // Its own threads carry it a hair past the place. A push would send it a good way past.
            expect(off()).toBeGreaterThan(-.015);
        }
        expect(Math.abs(off())).toBeLessThan(.002);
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
        expect(ninja).toContain('/assets/gate/rogue-hooded.glb');
        expect(statSync('public/assets/gate/rogue-hooded.glb').size).toBeLessThan(300_000);
        for (const old of ['rogue', 'rogue-war']) {
            expect(`${shrine}${ninja}`).not.toContain(`gate/${old}.glb`);
            expect(existsSync(`public/assets/gate/${old}.glb`), old).toBe(false);
        }
        expect(scene).toMatch(/await import\('\.\/rogue\.js'\)/);
        expect(scene).not.toMatch(/^import .*rogue\.js/m);
        expect(scene).toMatch(/await import\('\.\/shrine\.js'\)/);
        expect(scene).not.toMatch(/^import .*shrine/m);
    });
    it('is built before he is called, so his first run does not stop the page', () => {
        const scene = readFileSync('js/gate/scene.js', 'utf8');
        expect(scene).toMatch(/await warm\(shrine\.root\);\s+stage\.work\.setShrine\(shrine\)/);
        expect(scene).toMatch(/await warm\(made\.root\);\s+await made\.warm\(camera\);\s+runner = made;/);
        expect(scene).toMatch(/renderer\.compileAsync\(root, camera, world\)/);
    });
});
