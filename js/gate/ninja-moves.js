// What the ninja does when he has his stone to himself: signs with both hands, a flip, and a round of blows that ends in one.
// Between those he sits on his heels and keeps watch, or turns round to see what is on the wall.
// A move is a row of marks. A mark says when it starts, how long he takes to get there, the pose, and how he gets there. What
// is left until the next mark he holds, because a pose nobody has time to see is not a pose.
//
// Numbers only: ninja.js puts them on him. Hands are measured from the shoulder, everything else from the floor under him, +z
// is where he faces and +x is his left. He is about one unit tall.

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const mix = (a, b, u) => a + (b - a) * u;

/** How he stands when nothing is going on: his weight on one leg, that hip out, the shoulder over it down, and his head the other
 *  way, so he looks up at you from under his hood. His elbows stay close to him, or they come through his mantle. */
export const REST = {
    hip: [.024, -.020, .002], bend: [.025, .17, .062], spine: [.002, -.060, -.042], neck: [.02, -.01, .03], head: [.020, 0, .050],
    footL: [.090, .052, .092], footR: [-.120, .052, .148], toeL: [.10, -.47, .88], toeR: [-.42, -.47, .77], kneeL: [.14, 0, 1], kneeR: [-.36, 0, 1],
    handL: [.088, -.258, .030], handR: [-.090, -.254, .044], elbowL: [.8, .1, -.6], elbowR: [-.8, .1, -.6],
};
/** Down after a jump, one hand on the ground. */
export const LOW = {
    hip: [0, -.112, -.024], bend: [.34, .10, .02], spine: [.13, .03, 0], neck: [-.22, 0, 0], head: [-.34, -.04, 0],
    footL: [.124, .052, .194], footR: [-.130, .078, .038], toeL: [.16, -.47, .88], toeR: [-.12, -.86, .50], kneeL: [.42, .45, 1], kneeR: [-.75, .10, 1],
    handL: [.150, -.095, -.180], handR: [.030, -.230, .040], elbowL: [.8, .3, .1], elbowR: [-1, .1, .2],
};
/** In the air on the run, both arms thrown back. */
export const AIR = {
    hip: [0, .010, 0], bend: [.30, -.16, 0], spine: [.10, .06, 0], neck: [-.20, 0, 0], head: [-.26, 0, 0],
    footL: [.078, .174, .206], footR: [-.080, .136, -.092], toeL: [0, -.62, .78], toeR: [0, -.80, -.60], kneeL: [.10, .3, 1], kneeR: [-.10, 0, 1],
    handL: [.170, .035, -.188], handR: [-.170, .035, -.188], elbowL: [.7, -.5, 0], elbowR: [-.7, -.5, 0],
};
/** Rolled up as small as he gets, halfway round a flip. */
export const TUCK = {
    hip: [0, -.010, -.020], bend: [.52, 0, 0], spine: [.27, 0, 0], neck: [.10, 0, 0], head: [.10, 0, 0],
    footL: [.074, .214, .196], footR: [-.074, .196, .178], toeL: [.05, -.80, .55], toeR: [-.05, -.84, .50], kneeL: [.25, .9, .8], kneeR: [-.25, .9, .8],
    handL: [.020, -.170, .160], handR: [-.020, -.170, .160], elbowL: [1, -.2, -.1], elbowR: [-1, -.2, -.1],
};
const but = (pose, change) => ({ ...pose, ...change });

// Feet wide, knees bent: where every trick starts.
const BRACE = but(REST, {
    hip: [0, -.046, 0], bend: [.07, 0, 0], spine: [.05, 0, 0], neck: [-.05, 0, 0], head: [-.05, 0, 0],
    footL: [.138, .052, .158], footR: [-.140, .052, .088], toeL: [.26, -.47, .86], toeR: [-.42, -.47, .78], kneeL: [.50, 0, 1], kneeR: [-.62, 0, 1],
});
/** Both arms thrown wide: the mantle flies open. */
const THROW = but(BRACE, { hip: [0, -.020, -.012], bend: [-.06, 0, 0], spine: [-.10, 0, 0], neck: [.04, 0, 0], head: [-.02, 0, 0], handL: [.205, -.040, -.060], handR: [-.205, -.040, -.060], elbowL: [.6, -.7, -.3], elbowR: [-.6, -.7, -.3] });
// The signs. His hands meet in front of him, and every sign holds them another way.
const TIGER = but(BRACE, { handL: [-.082, -.010, .186], handR: [.082, -.034, .184], elbowL: [1, -.55, 0], elbowR: [-1, -.55, 0] });
const SNAKE = but(BRACE, { hip: [0, -.056, 0], bend: [.10, .07, 0], head: [-.03, .05, 0], handL: [-.074, -.126, .182], handR: [.090, -.108, .176], elbowL: [1, .05, 0], elbowR: [-1, .05, 0] });
const BIRD = but(BRACE, { hip: [0, -.040, 0], bend: [.05, -.08, 0], head: [-.08, -.05, .04], handL: [-.094, .040, .168], handR: [.060, -.092, .196], elbowL: [1, -.7, 0], elbowR: [-1, 0, 0] });
const BOAR = but(BRACE, { hip: [0, -.056, 0], bend: [.09, .08, 0], head: [-.03, .05, -.04], handL: [-.060, -.092, .196], handR: [.094, .034, .168], elbowL: [1, 0, 0], elbowR: [-1, -.7, 0] });
/** The last one, with one hand in front of his face and the other arm swept back. It is held. */
const KAI = but(BRACE, {
    hip: [.010, -.070, .012], bend: [.13, -.34, 0], spine: [.06, -.05, 0], neck: [-.06, .20, 0], head: [-.10, .22, 0],
    footL: [.112, .052, .226], footR: [-.150, .056, .010], toeR: [-.62, -.52, .58], kneeL: [.32, .1, 1], kneeR: [-.80, .1, .7],
    handL: [.185, -.080, -.130], handR: [.104, -.020, .262], elbowL: [.7, -.3, -.5], elbowR: [-1, -.75, .1],
});
// Blows. His left side is in front.
const GUARD = but(BRACE, {
    hip: [0, -.058, -.006], bend: [.11, -.42, 0], spine: [.07, -.06, 0], neck: [-.06, .24, 0], head: [-.08, .24, 0],
    footL: [.092, .052, .220], footR: [-.128, .058, .010], toeR: [-.62, -.52, .58], kneeL: [.28, .1, 1], kneeR: [-.80, .1, .7],
    handL: [-.012, -.036, .196], handR: [.058, -.076, .140], elbowL: [.75, -.8, 0], elbowR: [-.8, -.8, -.1],
});
const JAB = but(GUARD, { hip: [.006, -.060, .026], bend: [.15, -.74, 0], spine: [.07, -.12, 0], neck: [-.06, .40, 0], head: [-.08, .44, 0], handL: [-.024, -.002, .250], handR: [.030, -.110, .100] });
const CROSS = but(GUARD, { hip: [0, -.064, .040], bend: [.18, .44, 0], spine: [.09, .14, 0], neck: [-.08, -.24, 0], head: [-.10, -.30, 0], toeR: [-.10, -.76, .64], footR: [-.116, .080, .030], handR: [.030, .006, .250], handL: [.040, -.120, .060] });
// The kick: his weight goes onto the left foot, the right knee comes up, and his whole body turns into it.
const WIND = but(GUARD, { hip: [.040, -.030, -.004], bend: [.08, -.62, .06], spine: [.10, -.12, 0], head: [-.06, .40, 0], footR: [-.090, .180, .060], toeR: [-.20, -.90, .30], kneeR: [-.60, .6, .8], handL: [-.030, -.030, .190], handR: [-.110, -.080, -.120] });
const KICK = but(GUARD, {
    hip: [.050, .004, -.050], bend: [-.34, .40, .16], spine: [-.05, .08, .05], neck: [.06, -.20, -.06], head: [.10, -.24, -.08], footL: [.092, .058, .150], toeL: [.50, -.70, .50],
    footR: [-.040, .350, .340], toeR: [.10, .55, .83], kneeR: [-.40, .5, .8], kneeL: [.35, 0, 1], handL: [.110, -.060, .090], handR: [-.200, -.050, -.090], elbowL: [1, -.3, 0], elbowR: [-.8, -.3, -.3],
});
// Down before a jump, both arms behind him, and long as he leaves the ground.
const COIL = but(BRACE, { hip: [0, -.100, -.018], bend: [.36, 0, 0], spine: [.12, 0, 0], neck: [-.16, 0, 0], head: [-.26, 0, 0], footL: [.110, .052, .150], footR: [-.112, .052, .120], toeL: [.16, -.47, .87], toeR: [-.18, -.47, .87], handL: [.130, -.060, -.196], handR: [-.130, -.060, -.196], elbowL: [.7, .3, 0], elbowR: [-.7, .3, 0] });
const SPRING = but(BRACE, { hip: [0, .034, .006], bend: [-.12, 0, 0], spine: [-.08, 0, 0], neck: [-.06, 0, 0], head: [-.20, 0, 0], footL: [.076, .046, .090], footR: [-.078, .046, .070], toeL: [.06, -.92, .38], toeR: [-.06, -.92, .38], kneeL: [.2, 0, 1], kneeR: [-.2, 0, 1], handL: [.110, .170, .110], handR: [-.110, .170, .110], elbowL: [1, 0, .3], elbowR: [-1, 0, .3] });
/** Opening up before he comes down: he looks for the ground. */
const REACH = but(LOW, { hip: [0, .004, -.010], bend: [.20, 0, 0], spine: [.05, 0, 0], neck: [-.04, 0, 0], head: [.06, 0, 0], footL: [.108, .066, .166], footR: [-.112, .078, .084], toeL: [.16, -.70, .70], toeR: [-.14, -.80, .58], handL: [.196, .010, -.020], handR: [-.196, .010, -.020], elbowL: [.6, -.6, -.2], elbowR: [-.6, -.6, -.2] });
/** Down on his heels and all but gone in his mantle, with both hands inside it. */
const PERCH = but(BRACE, {
    hip: [0, -.128, -.012], bend: [.24, 0, 0], spine: [.10, 0, 0], neck: [-.14, 0, 0], head: [-.30, 0, 0],
    footL: [.112, .052, .146], footR: [-.114, .052, .124], toeL: [.34, -.47, .81], toeR: [-.42, -.47, .77], kneeL: [.80, .3, .9], kneeR: [-.86, .3, .9],
    handL: [-.020, -.176, .058], handR: [.026, -.180, .050], elbowL: [.45, .1, -.9], elbowR: [-.45, .1, -.9],
});
const LEFT = but(PERCH, { bend: [.22, .18, .03], neck: [-.12, .18, 0], head: [-.27, .26, .05] }), RIGHT = but(PERCH, { bend: [.22, -.18, -.03], neck: [-.12, -.20, 0], head: [-.27, -.30, -.05] });
/** His back to you and his head up: something is on. */
const WATCH = but(REST, { hip: [-.020, -.018, 0], bend: [-.02, 0, -.055], spine: [-.02, .02, .038], neck: [-.08, .04, -.02], head: [-.20, .06, -.06] });
const NODS = but(WATCH, { hip: [.018, -.018, 0], bend: [-.02, -.04, .050], spine: [-.02, -.02, -.034], head: [-.15, -.10, .07] });

const EASE = {
    // At once, and then it settles.
    snap: (u) => 1 - (1 - u) ** 4,
    ease: (u) => u * u * (3 - 2 * u),
    // Slow to start, as heavy things are.
    heave: (u) => u * u * (2.2 - 1.2 * u),
    // A little past it and back.
    over: (u) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2,
};
// What is far from his middle follows a moment later.
const LATE = { spine: .012, neck: .030, head: .042, handL: .022, handR: .030 };
const PARTS = Object.keys(REST);

/** The pose at `t` seconds along a row of [when, how long, pose, how]. Feet that go somewhere else step there, and hands swing
 *  round his body instead of through it. */
export function poseAt(marks, t, start = REST) {
    const out = {};
    for (const part of PARTS) {
        const when = t - (LATE[part] ?? 0);
        let i = 0;
        while (i < marks.length - 1 && when >= marks[i + 1][0]) i++;
        const [at, take, pose, how = 'ease'] = marks[i], was = i ? marks[i - 1][2] : start, u = EASE[how](clamp01((when - at) / take)), a = was[part], b = pose[part];
        const v = [0, 1, 2].map((k) => mix(a[k], b[k], u)), arc = Math.sin(Math.PI * clamp01(u));
        if (part.startsWith('foot') && a[1] < .09 && b[1] < .09) v[1] += Math.min(.045, Math.hypot(a[0] - b[0], a[2] - b[2]) * .55) * arc;
        if (part.startsWith('hand')) v[0] += (part === 'handL' ? 1 : -1) * Math.min(.05, Math.hypot(...a.map((n, k) => n - b[k])) * .16) * arc;
        out[part] = v;
    }
    return out;
}
/** A number that goes from mark to mark in the same way: [when, how long, to, how]. */
const along = (marks, t, start = 0) => marks.reduce((v, [at, take, to, how = 'ease']) => t <= at ? v : mix(v, to, EASE[how](clamp01((t - at) / take))), start);

// A flip in place: up, once round, and down again. He falls as he falls everywhere else on the page (see `course` in ninja.js).
export const FALLS = 12.5, FLIGHT = .60;
const flip = (at, way = 1) => ({ at, way });
/** How far round he is, `u` of the way through a jump: slowly at first, fast while he is small, and no further once his feet
 *  have to find the ground. */
export const round = (u) => { const w = clamp01((u - .05) / .85); return w - Math.sin(w * Math.PI * 2) / (Math.PI * 2) * .82; };
/** How high he is and how far he has turned over backwards, `t` seconds into a move. */
function flying(flips, t) {
    for (const { at, way } of flips) {
        const since = t - at;
        if (since > 0 && since < FLIGHT) return { lift: FALLS * since * (FLIGHT - since) / 2, pitch: way * Math.PI * 2 * round(since / FLIGHT) };
    }
    return { lift: 0, pitch: 0 };
}

const signs = (at) => [[at, .06, TIGER, 'snap'], [at + .15, .05, SNAKE, 'snap'], [at + .27, .05, BIRD, 'snap'], [at + .38, .05, BOAR, 'snap'], [at + .48, .05, TIGER, 'snap']];
/** Every move by its name. `ends` is how long it takes; `open` is while his mantle is thrown back; `keeps` is while he stands still
 *  in the middle of it and has his mantle in order; `wind` is when the air round him rises; `beats` are the moments the stone
 *  answers, and how hard. */
export const MOVES = {
    signs: {
        marks: [[0, .13, THROW, 'snap'], ...signs(.20), [.86, .10, KAI, 'over'], [1.72, .42, REST]],
        open: [0, 1.62], wind: [.90, 1.60], flips: [], beats: [[.90, 1]], ends: 2.2,
    },
    flip: {
        marks: [[0, .22, COIL, 'ease'], [.26, .09, SPRING, 'ease'], [.37, .13, TUCK, 'snap'], [.72, .13, REACH, 'ease'], [.90, .06, LOW, 'snap'], [1.12, .46, REST]],
        // Side on, or nobody sees him go round.
        open: [.05, 1.20], wind: null, flips: [flip(.30)], turn: [[.02, .24, -1.05], [.98, .44, 0]], beats: [[.30, .5], [.90, .9]], ends: 1.6,
    },
    blows: {
        marks: [
            [0, .20, GUARD, 'over'], [.40, .06, JAB, 'snap'], [.54, .07, GUARD, 'ease'], [.63, .07, CROSS, 'snap'], [.80, .13, WIND, 'heave'], [.95, .08, KICK, 'snap'],
            [1.17, .15, COIL, 'ease'], [1.37, .09, SPRING, 'ease'], [1.48, .13, TUCK, 'snap'], [1.83, .13, REACH, 'ease'], [2.01, .06, LOW, 'snap'], [2.24, .20, KAI, 'over'], [2.94, .42, REST],
        ],
        open: [0, 2.86], wind: [2.34, 2.84], flips: [flip(1.41)],
        // Side on, so the blows are seen, and once round with the kick.
        turn: [[0, .20, -.95], [.80, .13, -1.25, 'heave'], [.93, .30, Math.PI * 2 - 1.30, 'snap'], [2.10, .30, Math.PI * 2]], beats: [[.97, .6], [1.41, .5], [2.01, .9], [2.36, .7]], ends: 3.4,
    },
    perch: {
        marks: [[0, .22, PERCH, 'over'], [.62, .20, LEFT, 'snap'], [1.40, .24, RIGHT, 'snap'], [2.24, .20, PERCH], [2.56, .44, REST]],
        open: [0, 0], wind: null, flips: [], beats: [[.15, .3]], ends: 3.1,
    },
    watch: {
        // Round on the ball of one foot, and the mantle flies out round him. He goes on round when he has seen enough.
        marks: [[0, .10, BRACE], [.12, .44, WATCH, 'over'], [1.70, .46, NODS], [3.00, .10, BRACE], [3.14, .48, REST]],
        open: [0, 0], wind: null, flips: [], turn: [[.08, .50, Math.PI + .34], [3.04, .54, Math.PI * 2]], keeps: [.60, 3.02], beats: [[.14, .15], [3.14, .15]], ends: 3.8,
    },
};

/** Everything about him `t` seconds into a move: his pose, how high he is, how far he has turned over (`pitch`, backwards) and
 *  round (`yaw`), whether his mantle is thrown back or in order (`neat`), and how hard the air rises round him, 0 to 1. */
export function moveAt(name, t) {
    const { marks, open, wind, flips, turn = [], keeps = [0, 0], ends } = MOVES[name];
    const gust = wind && t > wind[0] && t < wind[1] ? Math.sin(Math.PI * clamp01((t - wind[0]) / (wind[1] - wind[0]))) ** .6 : 0;
    return { pose: poseAt(marks, t), ...flying(flips, t), yaw: along(turn, t), open: t >= open[0] && t < open[1], neat: t > marks.at(-1)[0] + .10 || (t > keeps[0] && t < keeps[1]), wind: gust, over: t >= ends };
}
/** What he does, one after the other: never the same thing twice in a row. */
export const NEXT = ['signs', 'flip', 'perch', 'blows', 'watch'];
/** How long he stands there before he does something, and how long between two of those. */
export const STANDS = 1.1, PAUSE = 4.2;

/** What he does while he is left alone, and when. */
export function makeTraining() {
    let name = null, began = 0, beats = 0, quiet = null, count = 0;
    return {
        /** What he is in the middle of, and for how long. */
        now: (time) => name && { name, t: time - began },
        /** He is wanted for something else. After that he stands there again before he goes on. */
        stop() { name = quiet = null; },
        /** From the beginning, for somebody who has not seen any of it. */
        reset() { name = quiet = null; count = 0; },
        /** Call it while he stands on his stone. It says which beats fell since the last time, by how hard they are. `calm` is for a
         *  computer that has enough to do: he ends what he began and starts nothing new. */
        tick(time, calm = false) {
            quiet ??= time;
            if (name && time - began >= MOVES[name].ends) { name = null; quiet = time; }
            if (!name && !calm && time - quiet > (count ? PAUSE : STANDS)) { name = NEXT[count++ % NEXT.length]; began = time; beats = 0; }
            if (!name) return [];
            const { beats: all } = MOVES[name], from = beats;
            while (beats < all.length && time - began >= all[beats][0]) beats++;
            return all.slice(from, beats).map(([, hard]) => hard);
        },
    };
}
