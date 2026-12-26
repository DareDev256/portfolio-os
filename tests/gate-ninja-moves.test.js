import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLIGHT, MOVES, NEXT, PAUSE, REST, STANDS, makeTraining, moveAt, poseAt } from '../js/gate/ninja-moves.js';
import { OUTFITS, TALL, WAIST, course } from '../js/gate/ninja.js';
import { ledgeRun, wallRun } from '../js/gate/rooms.js';
import { BACK, fallenLog } from '../js/gate/shrine.js';
import { COLOURS, RAW } from '../js/gate/sprite.js';

const TURN = Math.PI * 2, STEP = 1 / 120;
const film = (name) => Array.from({ length: Math.ceil((MOVES[name].ends + .1) / STEP) }, (_, i) => ({ t: i * STEP, ...moveAt(name, i * STEP) }));
/** The way from one angle to another, however many turns lie between them. */
const apart = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
const REACH = Object.keys(REST).filter((part) => /^(hip|foot|hand)/.test(part));

describe.each(NEXT)('%s', (name) => {
    const frames = film(name), last = frames.at(-1);

    it('begins and ends in the way he stands, facing you', () => {
        for (const { pose } of [frames[0], last]) for (const part of Object.keys(REST)) pose[part].forEach((v, k) => expect(v, `${part} ${k}`).toBeCloseTo(REST[part][k], 3));
        expect([last.lift, last.pitch, last.wind, last.open]).toEqual([0, 0, 0, false]);
        expect(apart(last.yaw, 0)).toBeLessThan(.001);
        expect(last.over).toBe(true);
    });

    it('is quick, and never jumps from one place to another', () => {
        for (let i = 1; i < frames.length; i++) {
            const [a, b] = [frames[i - 1], frames[i]];
            // A blow takes two pictures of the screen, not one. His middle is never that fast.
            for (const part of REACH) expect(Math.hypot(...a.pose[part].map((v, k) => v - b.pose[part][k])), `${part} at ${b.t.toFixed(2)}`).toBeLessThan(part === 'hip' ? .055 : .165);
            expect(Math.abs(b.lift - a.lift), `lift at ${b.t.toFixed(2)}`).toBeLessThan(.04);
            expect(apart(a.pitch, b.pitch), `pitch at ${b.t.toFixed(2)}`).toBeLessThan(.22);
            expect(apart(a.yaw, b.yaw), `yaw at ${b.t.toFixed(2)}`).toBeLessThan(.80);
        }
    });

    it('keeps every foot on the stone or over it, and his head out of it', () => {
        for (const { t, pose, lift, pitch } of frames) {
            for (const foot of ['footL', 'footR']) if (!lift) expect(pose[foot][1], `${foot} at ${t.toFixed(2)}`).toBeGreaterThan(.044);
            // Upside down his hood is what comes nearest to it.
            if (lift) expect(lift + WAIST + Math.cos(pitch) * (TALL - WAIST), `at ${t.toFixed(2)}`).toBeGreaterThan(.1);
        }
    });

    it('holds a pose long enough to be seen', () => {
        const { marks, ends } = MOVES[name];
        expect(marks[0][0]).toBe(0);
        marks.forEach(([at, take], i) => expect(at + take, `mark ${i}`).toBeLessThanOrEqual((marks[i + 1]?.[0] ?? ends) + 1e-9));
        // One of them is held for a good half second.
        expect(Math.max(...marks.slice(0, -1).map(([at, take], i) => marks[i + 1][0] - at - take))).toBeGreaterThan(.15);
    });

    it('has its beats in order and inside it', () => {
        const { beats, ends, flips } = MOVES[name], times = beats.map(([at]) => at);
        expect(times).toEqual([...times].sort((a, b) => a - b));
        expect(times.every((time) => time < ends)).toBe(true);
        // The stone answers when he leaves it and when he lands on it.
        for (const { at } of flips) for (const hit of [at, at + FLIGHT]) expect(times.some((time) => Math.abs(time - hit) < .02), `${hit}`).toBe(true);
    });
});

describe('The way he stands', () => {
    it('has his weight on one leg, and no two sides alike', () => {
        const [hip, head] = [REST.bend[2], REST.bend[2] + 3 * REST.spine[2] + REST.neck[2] + REST.head[2]];
        expect(Math.abs(hip)).toBeGreaterThan(.04);
        expect(REST.hip[0]).toBeGreaterThan(.015);
        for (const part of ['foot', 'toe', 'hand']) expect(REST[`${part}L`].map(Math.abs)).not.toEqual(REST[`${part}R`].map(Math.abs));
        // Three joints in his back take most of it away again: his head is nearly upright, or he looks as if he falls over.
        expect(Math.abs(head)).toBeLessThan(.08);
        // Looking down he had no eyes under that hood.
        expect(REST.bend[0] + 3 * REST.spine[0] + REST.neck[0] + REST.head[0]).toBeLessThan(.09);
    });
    it('has both feet on the stone and his elbows behind him, inside his mantle', () => {
        for (const side of ['L', 'R']) {
            const [x, , z] = REST[`foot${side}`], [tx, , tz] = REST[`toe${side}`];
            expect(Math.hypot(x + tx * .1, z + tz * .1)).toBeLessThan(.29);
            expect(REST[`elbow${side}`][2]).toBeLessThan(-.5);
        }
    });
});

describe('His mantle in a move', () => {
    it('is in order again by the end of every one, and never while it is thrown open or the air takes it', () => {
        for (const name of NEXT) {
            const frames = film(name);
            expect(frames.at(-1).neat, name).toBe(true);
            for (const { t, open, wind, neat } of frames) if (open || wind) expect(neat, `${name} at ${t.toFixed(2)}`).toBe(false);
        }
    });
    it('hangs still while he has his back to you', () => {
        for (const { t, neat, yaw, lift } of film('watch')) {
            expect(lift).toBe(0);
            if (t > .7 && t < 2.9) { expect(neat).toBe(true); expect(apart(yaw, Math.PI)).toBeLessThan(.5); }
        }
        expect(MOVES.watch.open).toEqual([0, 0]);
    });
    it('stays clean while he sits down or turns round: he does both without a sound, so no smoke comes up through it', () => {
        expect([MOVES.perch.beats, MOVES.watch.beats]).toEqual([[], []]);
    });
    it('covers him down to the stone while he sits on his heels', () => {
        for (const { t, pose, open, lift } of film('perch')) {
            expect([open, lift]).toEqual([false, 0]);
            if (t > .3 && t < 2.5) expect(pose.hip[1]).toBeLessThan(-.115);
        }
    });
});

describe('What he does with nobody asking', () => {
    const run = (training, from, to, calm = false) => { const seen = []; for (let t = from; t < to; t += STEP) { const beats = training.tick(t, calm); seen.push({ t, what: training.now(t)?.name ?? null, beats }); } return seen; };
    const names = (seen) => seen.map(({ what }) => what).filter((what, i, all) => what && what !== all[i - 1]);

    it('starts with the signs soon after he stands, and goes on to the next thing after a pause', () => {
        const seen = run(makeTraining(), 10, 50), first = seen.find(({ what }) => what).t, flip = seen.find(({ what }) => what === 'flip').t;
        expect(first - 10).toBeCloseTo(STANDS, 1);
        expect(flip - first).toBeCloseTo(MOVES.signs.ends + PAUSE, 1);
        expect(names(seen).slice(0, 6)).toEqual(['signs', 'flip', 'perch', 'blows', 'watch', 'signs']);
        expect(new Set(NEXT)).toEqual(new Set(Object.keys(MOVES)));
    });

    it('says every beat once, also when the page stalled in the middle of it', () => {
        const smooth = run(makeTraining(), 0, STANDS + MOVES.signs.ends + PAUSE).flatMap(({ beats }) => beats);
        expect(smooth).toEqual(MOVES.signs.beats.map(([, hard]) => hard));
        const training = makeTraining(), all = [];
        for (const t of [0, STANDS + .01, STANDS + MOVES.signs.ends + PAUSE + .02, STANDS + MOVES.signs.ends + PAUSE + .04]) all.push(...training.tick(t));
        expect(all.length).toBeLessThanOrEqual(1);
    });

    it('stops at once when he is wanted, and stands there again before the next thing', () => {
        const training = makeTraining();
        run(training, 0, STANDS + .5);
        expect(training.now(STANDS + .5)?.name).toBe('signs');
        training.stop();
        expect(training.now(STANDS + .5)).toBe(null);
        const seen = run(training, 20, 30);
        expect(names(seen)[0]).toBe('flip');
        expect(seen.find(({ what }) => what).t - 20).toBeCloseTo(PAUSE, 1);
        training.reset();
        expect(names(run(training, 40, 44))).toEqual(['signs']);
    });

    it('starts nothing on a computer that is busy, and ends what it began', () => {
        const training = makeTraining();
        expect(names(run(training, 0, 20, true))).toEqual([]);
        run(training, 20, 20 + .1);
        expect(training.now(20.1)?.name).toBe('signs');
        const seen = run(training, 20.1, 40, true);
        expect(names(seen)).toEqual(['signs']);
        expect(seen.filter(({ what }) => what).at(-1).t).toBeCloseTo(20 + MOVES.signs.ends, 1);
    });
});

describe('The long way to his stone', () => {
    // Work at 1440 x 900, in pixels: the picked picture, the row, the stone, his size, and where the window ends.
    const UNIT = 190, STONE = 1275, [from, stops] = ledgeRun({ x: 100, y: 716, step: 126 }, STONE, 706, UNIT, [-.23, .10, .10]), edge = (1440 - STONE) / UNIT;
    const show = wallRun(stops, edge), way = course(from, show), frames = Array.from({ length: Math.ceil((way.lasts + .2) / STEP) }, (_, i) => way.at(i * STEP));

    it('goes over his stone, up the side of the window, and back onto his mark', () => {
        expect(show.slice(-3).map(([, , , how]) => how)).toEqual(['hop', 'wall', 'land']);
        expect(show.at(-1).slice(0, 3)).toEqual([-.23, .10, .10]);
        expect(show.slice(0, -3)).toEqual(stops.slice(0, -1));
        const last = frames.at(-1);
        expect([last.x, last.y, last.z].map((v) => +v.toFixed(6))).toEqual([-.23, .10, .10]);
        expect(last).toMatchObject({ pitch: 0, tuck: 0, run: 0, done: true });
        expect(way.lands).toBeLessThan(4.6);
    });

    it('stays inside the window: his feet never pass its edge, and his head never comes near it', () => {
        for (const { x, pitch, landed } of frames.filter(({ landed }) => !landed)) {
            expect(landed).toBe(false);
            expect(x).toBeLessThanOrEqual(edge + 1e-9);
            // Bent into his run his hood is this far in front of his feet, and the further he leans back the less.
            if (pitch < 2) expect(x + .44 * Math.cos(pitch) - .80 * Math.sin(pitch), `at ${x.toFixed(2)}`).toBeLessThan(edge);
        }
    });

    it('is one movement: no jump in place, and he turns over once', () => {
        let turned = 0;
        for (let i = 1; i < frames.length; i++) {
            const [a, b] = [frames[i - 1], frames[i]], middle = ({ x, y, pitch }) => [x - Math.sin(pitch) * WAIST, y + Math.cos(pitch) * WAIST];
            const [p, q] = [middle(a), middle(b)];
            expect(Math.hypot(q[0] - p[0], q[1] - p[1]), `at ${(i * STEP).toFixed(2)}`).toBeLessThan(.06);
            expect(apart(a.pitch, b.pitch), `turn at ${(i * STEP).toFixed(2)}`).toBeLessThan(.25);
            turned += Math.atan2(Math.sin(b.pitch - a.pitch), Math.cos(b.pitch - a.pitch));
        }
        expect(turned).toBeCloseTo(TURN, 1);
    });

    it('is not taken where there is no room for it', () => {
        expect(wallRun(stops, .60)).toBe(null);
        expect(wallRun(stops, 2.4)).toBe(null);
        expect(readFileSync('js/gate/rooms.js', 'utf8')).toMatch(/show = along && wallRun\(along\[1\], \(hole\.edge - 22 - stone\) \/ \(tall \* size\)\)/);
        expect(readFileSync('js/gate/index.js', 'utf8')).toMatch(/ledge, nook, edge: innerWidth \}\)/);
    });

    it('turns him over forwards on the tabs, and he is on his feet again when he lands', () => {
        const over = course([-.62, -1.5, 0], [[.30, 0, 0, 'hop', .42, -1], [1.2, 0, 0, 'run']]), leg = over.legs[0], at = (u) => over.at(leg.t + leg.span * u);
        expect(at(.5).pitch).toBeLessThan(-1.5);
        expect(apart(at(.999).pitch, 0)).toBeLessThan(.05);
        expect(at(.5).tuck).toBeGreaterThan(.9);
        expect(over.at(leg.span + .01).pitch).toBe(0);
    });
});

describe('His outfits', () => {
    const shrine = readFileSync('js/gate/shrine.js', 'utf8'), scene = readFileSync('js/gate/scene.js', 'utf8'), page = readFileSync('gate/index.html', 'utf8');

    it('are two small files, and the second is asked for only once the first one is running', () => {
        expect(Object.keys(OUTFITS)).toEqual(['ninja', 'raw']);
        for (const { model } of Object.values(OUTFITS)) expect(statSync(`public${model}`).size, model).toBeLessThan(300_000);
        expect(shrine).toMatch(/if \(!reduce\) rogue\.expect\('raw'\);/);
        expect(shrine).toMatch(/if \(!reduce\) \{ rogue\.bring\('raw'\);/);
        expect(scene).not.toContain('raw-hooded');
    });

    it('have their own eyes and their own few colours, and Raw has no pupils', () => {
        expect(OUTFITS.ninja.colours).toBe(COLOURS);
        expect(OUTFITS.raw.colours).toBe(RAW);
        expect(RAW.length).toBeLessThanOrEqual(24);
        for (const hex of RAW) {
            const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
            expect(Math.min(r, b) - g, `${hex} is violet`).toBeLessThan(8);
        }
        expect(OUTFITS.raw.eyes.pupil).toBe(0);
        expect(Math.min(...OUTFITS.raw.eyes.iris)).toBeGreaterThan(.9);
        expect(OUTFITS.ninja.eyes.pupil).toBe(1);
    });

    it('change only where nobody sees him do it: in the smoke of his signs, or on his way back after a tap', () => {
        expect(shrine.match(/rogue\.wear\(/g)).toHaveLength(1);
        expect(shrine.match(/\bchange\(\)/g)).toHaveLength(2);
        expect(shrine).toMatch(/if \(first\) change\(\);/);
        expect(shrine).toMatch(/if \(changes && training\.now\(now\)\?\.t >= CHANGES\) change\(\);/);
        // The smoke comes first.
        expect(+shrine.match(/const CHANGES = ([\d.]+)/)[1]).toBeGreaterThan(MOVES.signs.beats[0][0] + .05);
    });

    it('are what a tap is said to do', () => expect(page).toContain('aria-label="Tap the ninja: he swaps places with a log and comes back in his other outfit"'));
});

describe('The log, when he has far to run', () => {
    it('is still there when he comes back to kick it', () => {
        expect(fallenLog(BACK + 2.5, null, 0, 3.6).gone).toBe(false);
        expect(fallenLog(3.7, null, 0, 3.6).gone).toBe(true);
        expect(readFileSync('js/gate/shrine.js', 'utf8')).toMatch(/waits = Math\.max\(WAITS, lands \+ \.3\);/);
    });
});

describe('How a pose becomes the next one', () => {
    it('lets what is far from his middle follow a moment later', () => {
        const far = { ...REST, hip: [0, -.2, 0], head: [-.5, 0, 0] }, marks = [[0, .1, far, 'ease']], half = (part, k) => { for (let t = 0; t < .3; t += .001) if (Math.abs(poseAt(marks, t)[part][k] - REST[part][k]) >= Math.abs(far[part][k] - REST[part][k]) / 2) return t; return 9; };
        expect(half('head', 0)).toBeGreaterThan(half('hip', 1) + .03);
    });
    it('steps with a foot that goes somewhere, and does not slide it', () => {
        const wide = { ...REST, footL: [.20, .052, .20] }, mid = poseAt([[0, .1, wide, 'ease']], .05).footL[1];
        expect(mid).toBeGreaterThan(.07);
    });
});
