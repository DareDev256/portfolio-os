/* Hood and zip, by hand. Somebody pulls down on him and his own left hand does it: the hood goes back, the zip comes down,
 * the hood comes off. Pull up and it all goes the other way. Where he is on that line is one number, `at`: 0 hood up and dark
 * inside, 1 hood back, 2 zip down, 3 hood off. No room and no bones in here, so it can be looked at without either. */

export const STEPS = ['Hood back', 'Zip down', 'Hood off', 'Hood up'];
export const LAST = 3;
/** After this many seconds alone with his hood down he pulls it up again. */
export const ALONE = 40;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = (u) => u * u * (3 - 2 * u);
const mix = (a, b, t) => (Array.isArray(a) ? a.map((value, i) => value + (b[i] - value) * t) : a + (b - a) * t);
const blend = (a, b, t) => Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key], t)]));

/** The clothes at a place on the line. */
export function clothes(at) {
    const zip = clamp(at - 1, 0, 1);
    return { hood: at <= 1 ? Math.max(0, at) : at <= 2 ? 1 : Math.min(2, at - 1), zip };
}

// Where his hand is: beside him before it takes hold, on the edge of the hood on its way over his head, and on the zip.
const FREE = { at: [.255, 1.060, .335], elbow: [.92, -.30, -.10], palm: [-.05, .80, .55], thumb: [-.75, .10, .40], curl: .34, fan: 0, turn: 0, roll: 0, nod: .02, look: .04, dip: 0, lift: 0 };
const HOOD = [
    { ...FREE, at: [.142, 1.520, .225], elbow: [.88, .16, .42], palm: [-.22, .26, -.94], thumb: [.94, -.24, -.16], curl: .92, lift: .16, nod: .06 },
    { ...FREE, at: [.196, 1.555, .070], elbow: [.96, .10, .20], palm: [-.30, .42, -.86], thumb: [.90, -.20, -.30], curl: .92, lift: .24, nod: .02 },
    { ...FREE, at: [.222, 1.420, -.040], elbow: [.98, .20, -.06], palm: [-.42, .10, -.90], thumb: [.70, .60, -.30], curl: .80, lift: .22, nod: .05, roll: -.03 },
];
const ZIP = [
    { ...FREE, at: [.070, 1.235, .285], elbow: [.92, -.36, .18], palm: [-.80, .22, -.56], thumb: [-.10, .80, .50], curl: .98, nod: .02 },
    { ...FREE, at: [.066, .960, .262], elbow: [.94, -.20, .10], palm: [-.84, -.06, -.54], thumb: [-.10, .84, .46], curl: .98, nod: .13 },
];
/** What he has hold of at `at`, and where that is. */
export function grip(at, zipping = at > 1 && at < 2) {
    if (zipping) return blend(ZIP[0], ZIP[1], clamp(at - 1, 0, 1));
    const { hood } = clothes(at), from = Math.min(1, Math.floor(hood));
    return blend(HOOD[from], HOOD[from + 1], hood - from);
}

export function makeWardrobe() {
    let at = 0, want = 0, held = false, way = 1, strength = 0, rest = 0, alone = 0, zipping = false, hand = { ...FREE };
    const settle = () => { want = clamp(way > 0 ? Math.ceil(want - .22) : Math.floor(want + .22), 0, LAST); };
    return {
        get at() { return at; },
        get step() { return Math.round(want); },
        /** His hand is on his clothes, or on its way there. */
        get busy() { return held || at !== want || strength > .001; },
        /** Somebody has hold of him. `by` is how far they pulled since the last time, in steps. */
        pull(by) {
            held = true; alone = 0;
            if (Math.abs(by) > .0005) way = Math.sign(by);
            want = clamp(want + by, 0, LAST);
        },
        letGo() { if (held) { held = false; settle(); } },
        to(step) { held = false; alone = 0; way = Math.sign(step - want) || way; want = clamp(step, 0, LAST); },
        /** One moment further. `free`: his hand can do it. Without a hand, or for somebody who wants no motion, it is simply done.
         *  Gives what his left hand does, or null. */
        update(dt, { free = true, still = false } = {}) {
            alone = at > 0 && !held ? alone + dt : 0;
            if (alone > ALONE && at === want) { way = -1; want = 0; alone = 0; }
            if (still) { at = want; strength = 0; return null; }
            const moving = Math.abs(want - at) > .001;
            if (!moving) at = want;
            if (!free) {
                // He is busy with something else: the cloth finishes alone and his hand sinks.
                at += clamp(want - at, -dt * 2.6, dt * 2.6);
                strength = Math.max(0, strength - dt / .16);
            } else {
                rest = moving || held ? 0 : rest + dt;
                if (strength <= 0 && (moving || held)) hand = { ...FREE };
                strength = clamp(strength + (moving || held ? dt / .20 : rest > .22 ? -dt / .42 : 0), 0, 1);
                if (moving || held) {
                    // At a step the next thing to take hold of depends on the way he is going.
                    const up = want < at || (want === at && way < 0);
                    zipping = up ? at > 1.001 && at <= 2.001 : at >= .999 && at < 1.999;
                }
                const goal = rest > .10 ? blend(grip(at, zipping), FREE, smooth(clamp((rest - .10) / .4, 0, 1))) : grip(at, zipping);
                hand = blend(hand, goal, 1 - Math.exp(-dt * (rest > .10 ? 8 : 12)));
                const off = Math.hypot(...hand.at.map((value, i) => value - goal.at[i]));
                // The cloth waits for his hand, then goes with it. One step takes about half a second.
                const grasp = smooth(clamp(strength * 1.25 - .25, 0, 1)) * (1 - smooth(clamp((off - .035) / .07, 0, 1)));
                const edge = want > at ? Math.floor(at + 1.0001) : Math.ceil(at - 1.0001), next = want > at ? Math.min(want, edge) : Math.max(want, edge);
                const pace = held ? 7 : 2.3;
                at += clamp(next - at, -dt * pace * grasp, dt * pace * grasp);
                if (Math.abs(next - at) < .002) at = next;
            }
            return strength > 0 ? { ...hand, strength: smooth(strength), out: strength > .12 } : null;
        },
    };
}
