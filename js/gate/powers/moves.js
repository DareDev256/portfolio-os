// What he can do, as numbers. Nothing here knows about three.js: motion.js puts it on him, powers.js adds what the world does.
//
// Metres and seconds. He is 1.62 m, faces +z, his left is +x. A move is a row of marks: [when, how long, pose, how he gets there].
// A mark must be over before the next one starts. What is left between two marks he holds, because a pose nobody has time to see is
// not a pose.
//   hip            from where his hips are when he stands          bend, spine, neck, head   turns [forward, left, over], radians
//   gL gR          a foot on the ground: [x, z, turned out, heel up], and it stays exactly there
//   aL aR          a foot in the air, measured from his hips       tL tR   where its toes point
//   kL kR eL eR    which way knees and elbows point                hL hR   hands, from the shoulder       cL cR   0 open, 1.3 a fist
//   pL pR          which way the fingers point (left out: straight on from the arm)
//
// `air` is the time he is off the ground. Nobody draws that path: his weight leaves with what the push gave it and falls at 9.8, and he
// turns as fast as his own shape lets him (tight is quick, long is slow). See motion.js.
const PI = Math.PI, but = (pose, change) => ({ ...pose, ...change });

export const STAND = {
    hip: [0, 0, 0], bend: [0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
    gL: [.116, .02, .12, 0], gR: [-.116, .02, -.12, 0], kL: [.12, 0, 1], kR: [-.12, 0, 1],
    hL: [-.050, -.430, .040], hR: [.050, -.430, .040], eL: [.93, .06, -.57], eR: [-.93, .06, -.57], cL: .4, cR: .4,
};
export const READY = but(STAND, {
    hip: [0, -.075, -.01], bend: [.12, 0, 0], spine: [.10, 0, 0], neck: [-.08, 0, 0], head: [-.10, 0, 0],
    gL: [.165, .05, .22, 0], gR: [-.165, .05, -.22, 0], kL: [.35, 0, 1], kR: [-.35, 0, 1],
    hL: [.10, -.33, .13], hR: [-.10, -.33, .13], eL: [.9, -.1, -.6], eR: [-.9, -.1, -.6], cL: .8, cR: .8,
});
// Down before a jump, both arms thrown back.
export const COIL = but(READY, {
    hip: [0, -.27, -.09], bend: [.62, 0, 0], spine: [.30, 0, 0], neck: [-.28, 0, 0], head: [-.34, 0, 0],
    kL: [.40, .1, 1], kR: [-.40, .1, 1], hL: [.13, -.22, -.33], hR: [-.13, -.22, -.33], eL: [.6, .5, -.4], eR: [-.6, .5, -.4], cL: 1, cR: 1,
});
// Long, on his toes, arms up in front: the last moment the ground can push him.
const PUSH = but(READY, {
    hip: [0, .025, .05], bend: [.10, 0, 0], spine: [-.04, 0, 0], neck: [-.05, 0, 0], head: [-.10, 0, 0],
    gL: [.165, .05, .22, .80], gR: [-.165, .05, -.22, .80], hL: [.06, .30, .26], hR: [-.06, .30, .26], eL: [.7, .1, .7], eR: [-.7, .1, .7], cL: .6, cR: .6,
});
const PUSH_BACK = but(PUSH, { hip: [0, -.005, -.01], bend: [-.14, 0, 0], spine: [-.22, 0, 0], neck: [-.12, 0, 0], head: [-.26, 0, 0], hL: [.07, .40, .06], hR: [-.07, .40, .06] });
// As small as he gets, hands on his shins.
const TUCK = {
    ...STAND, hip: [0, 0, 0], bend: [.62, 0, 0], spine: [.62, 0, 0], neck: [.30, 0, 0], head: [.26, 0, 0],
    gL: null, gR: null, aL: [.115, -.27, .21], aR: [-.115, -.25, .19], tL: [.05, -.75, .60], tR: [-.05, -.80, .55], kL: [.30, .85, .8], kR: [-.30, .85, .8],
    hL: [.035, -.33, .10], hR: [-.035, -.33, .10], eL: [1, -.1, .1], eR: [-1, -.1, .1], cL: .9, cR: .9,
};
const TUCK_BACK = but(TUCK, { bend: [.40, 0, 0], spine: [.50, 0, 0], neck: [.05, 0, 0], head: [-.05, 0, 0], aL: [.115, -.21, .28], aR: [-.115, -.19, .26], hL: [.030, -.31, .18], hR: [-.030, -.31, .18] });
// He opens, looks for the ground and reaches for it with his feet.
const SPOT = {
    ...TUCK, bend: [.28, 0, 0], spine: [.16, 0, 0], neck: [.10, 0, 0], head: [.22, 0, 0], aL: [.150, -.60, .13], aR: [-.150, -.60, .10], tL: [.18, -.62, .8], tR: [-.18, -.62, .8],
    kL: [.3, .1, 1], kR: [-.3, .1, 1], hL: [.33, -.05, .16], hR: [-.33, -.05, .16], eL: [.3, -.4, -1], eR: [-.3, -.4, -1], cL: .3, cR: .3,
};
const SPOT_BACK = but(SPOT, { bend: [.36, 0, 0], spine: [.10, 0, 0], neck: [-.08, 0, 0], head: [-.12, 0, 0] });
/** On the ground at [x, z], `wide` apart: the same pose somewhere else. */
const on = (pose, z, x = 0, wide = .175) => but(pose, { gL: [x + wide, z + .05, .24, 0], gR: [x - wide, z + .03, -.24, 0] });
/** The same, and his hips go there too: for moves whose place on the ground is written into the poses. */
const over = (pose, z) => { const p = on(pose, z); return but(p, { hip: [p.hip[0], p.hip[1], p.hip[2] + z] }); };
/** The same ball of the foot, turned: he pivots on it. */
const pivot = ([x, z, out, up], to, heel = up) => [x + .12 * (Math.sin(out) - Math.sin(to)), z + .12 * (Math.cos(out) - Math.cos(to)), to, heel];
const TOUCH = but(READY, { hip: [0, -.075, -.06], bend: [.34, 0, 0], spine: [.14, 0, 0], neck: [-.02, 0, 0], head: [.08, 0, 0], hL: [.32, -.10, .18], hR: [-.32, -.10, .18], eL: [.3, -.4, -1], eR: [-.3, -.4, -1], cL: .3, cR: .3 });
// The landing goes into his knees.
const SINK = but(READY, { hip: [0, -.31, -.12], bend: [.72, 0, 0], spine: [.24, 0, 0], neck: [-.26, 0, 0], head: [-.36, 0, 0], kL: [.50, .1, 1], kR: [-.50, .1, 1], hL: [.24, -.32, .15], hR: [-.24, -.32, .15], eL: [.8, .1, -.7], eR: [-.8, .1, -.7], cL: .4, cR: .4 });
const HERO = but(SINK, {   // one hand on the ground
    hip: [0, -.42, -.10], bend: [.86, .12, 0], spine: [.42, .06, 0], neck: [-.40, 0, 0], head: [-.52, -.08, 0],
    hL: [.36, .02, -.24], eL: [.4, -.4, -.6], hR: [.03, -.455, .13], eR: [-1, .1, -.2], kL: [.75, .1, .9], kR: [-.70, .1, .9], cL: 1.2, cR: 1.1,
});
const SETTLE = but(STAND, { hip: [0, .012, .006], bend: [-.03, 0, 0], spine: [-.03, 0, 0], head: [-.05, 0, 0], hL: [.10, -.42, .02], hR: [-.10, -.42, .02], eL: [.5, 0, -1], eR: [-.5, 0, -1] });

// How every trick in place begins and ends. T is when he leaves the ground, L when he is back.
const start = (T, push) => [[0, .30, COIL, 'ease'], [T - .15, .15, push, 'accel']];
const end = (L, z, x = 0, sink = SINK) => [[L, .15, on(sink, z, x), 'decel'], [L + .26, .40, on(SETTLE, z, x), 'ease'], [L + .72, .40, home(z, x), 'ease']];
const home = (z, x = 0, carry = 0) => but(STAND, { hip: [0, 0, carry], gL: [x + .116, z + .02, .12, 0], gR: [x - .116, z + .02, -.12, 0] });
const T = .52;

// Blows. His left side is in front and he moves forward through them.
const GUARD = but(READY, {
    hip: [0, -.105, .0], bend: [.14, -.55, 0], spine: [.12, -.10, 0], neck: [-.05, .28, 0], head: [-.10, .32, 0],
    gL: [.12, .24, .10, 0], gR: [-.17, -.12, -.85, .15], kL: [.25, .1, 1], kR: [-.8, .1, .7],
    hL: [-.05, -.03, .27], hR: [.10, -.09, .22], eL: [.7, -.8, 0], eR: [-.7, -.8, 0], cL: 1.3, cR: 1.3,
});
const LOAD = but(GUARD, { hip: [0, -.12, -.06], bend: [.12, -.80, 0], spine: [.08, -.24, 0], head: [-.10, .55, 0], hR: [-.06, -.12, -.06], eR: [-.6, -.1, -1] });
const JAB = but(GUARD, { hip: [.01, -.12, .10], bend: [.18, -.95, 0], spine: [.10, -.22, 0], neck: [-.05, .42, 0], head: [-.10, .58, 0], gL: [.12, .42, .06, 0], hL: [-.10, .02, .455], hR: [.10, -.10, .17], eL: [1, -.3, 0] });
const CROSS = but(JAB, { hip: [.02, -.13, .22], bend: [.24, .62, 0], spine: [.14, .24, 0], neck: [-.08, -.28, 0], head: [-.12, -.42, 0], gR: [-.17, -.08, -.10, .75], hR: [.09, .03, .455], hL: [.02, -.10, .18], eR: [-1, -.3, 0], eL: [.8, -.7, -.1], kR: [-.3, 0, 1] });
// The kick: weight onto the left foot, the knee comes up, then the whole body turns through it.
const CHAMBER = but(GUARD, {
    hip: [.10, -.05, .34], bend: [-.04, .55, .18], spine: [.10, .10, .06], neck: [0, -.18, -.08], head: [-.04, -.28, -.06], gL: pivot([.12, .42, .06, 0], .70, .30), gR: null,
    aR: [-.16, -.05, .20], tR: [-.1, -.8, .3], kR: [-.55, .55, .8], hL: [.02, -.04, .24], hR: [-.08, -.16, .16], kL: [.3, 0, 1],
});
const KICK = but(CHAMBER, {
    hip: [.13, .01, .30], bend: [-.36, 1.25, .34], spine: [-.02, .22, .10], neck: [.10, -.42, -.12], head: [.04, -.62, -.14], gL: pivot([.12, .42, .06, 0], 1.45, .45),
    aR: [-.02, .20, .63], tR: [.25, .15, .95], kR: [-.6, .6, .5], hL: [.20, -.06, .16], hR: [-.22, -.22, -.20], eR: [-.6, -.1, -.8],
});
const PLANT = but(GUARD, { hip: [.02, -.10, .52], bend: [.16, .30, 0], spine: [.14, .06, 0], neck: [-.05, -.12, 0], head: [-.10, -.18, 0], gL: pivot([.12, .42, .06, 0], .30, .10), gR: [-.10, .72, -.20, 0], aR: null, kR: [-.3, .1, 1] });
const AXE_COIL = but(COIL, { hip: [0, -.26, .50], gL: [.15, .62, .16, 0], gR: [-.12, .72, -.18, 0] }), AXE_PUSH = but(PUSH, { hip: [0, .025, .74], gL: [.15, .62, .16, .85], gR: [-.12, .72, -.18, .85] });
// Coming out of the flip with one leg straight out in front: it lands like an axe.
const AXE = but(SPOT, { bend: [.30, 0, 0], spine: [.20, 0, 0], head: [.02, 0, 0], aL: [.10, -.42, .02], tL: [.1, -.8, .3], aR: [-.09, .02, .68], tR: [-.05, .55, .8], kR: [-.1, 1, .3], hL: [.28, .10, -.12], hR: [-.30, .06, -.10] });
const AXE_TOUCH = but(TOUCH, { hip: [0, -.13, 1.44], bend: [.44, 0, 0], gL: [.13, 1.28, .30, .40], gR: [-.09, 1.76, -.06, 0], kL: [.4, 0, 1] });
const AXE_LOW = but(HERO, { hip: [0, -.40, 1.44], bend: [.90, .10, 0], gL: [.13, 1.28, .30, .70], gR: [-.09, 1.76, -.06, 0], hR: [-.10, -.36, .28], hL: [.26, -.02, -.32], eL: [.4, -.4, -.4] });

// His own sign, for the domain: the left hand lies flat, that is the ground. The right stands up out of it, one finger raised, that is the tower.
const GROUND = but(READY, { hip: [0, -.05, 0], bend: [.02, 0, 0], spine: [.03, 0, 0], head: [.05, 0, 0], hL: [-.115, -.205, .285], eL: [1, -.35, .1], pL: [-1, 0, .12], cL: -.25, hR: [-.10, -.30, .22], eR: [-1, -.4, -.1], cR: .7 });
const TOWER = but(GROUND, { hR: [.150, -.125, .300], eR: [-1, -.75, .05], pR: [.02, 1, .02], cR: 1.35, point: 1, head: [.12, 0, 0] });
const SPREAD = but(READY, { hip: [0, -.02, 0], bend: [-.05, 0, 0], spine: [-.10, 0, 0], neck: [.02, 0, 0], head: [-.10, 0, 0], hL: [.36, -.20, .12], hR: [-.36, -.20, .12], eL: [.4, -.8, -.6], eR: [-.4, -.8, -.6], cL: .1, cR: .1, gL: [.19, .05, .30, 0], gR: [-.19, .05, -.30, 0] });
const RAISE = but(SPREAD, { bend: [-.02, .20, 0], hR: [-.10, .36, .22], eR: [-1, 0, .3], pR: [0, 1, .1], cR: 1.35, point: 1, hL: [.12, -.40, .0], eL: [.7, 0, -.8], cL: .4, head: [-.02, -.16, 0] });
const CUT = but(SPREAD, { bend: [.16, -.42, 0], spine: [.10, -.16, 0], hR: [.20, -.30, .24], eR: [-1, 0, .2], pR: null, cR: -.2, point: 0, hL: [.16, -.36, -.12], eL: [.7, .1, -.8], head: [.02, .34, 0] });

// He keeps the sign while the shell shuts: lower, wider, looking at his own hands. Nothing opens but the ground.
const PLANTED = but(TOWER, { hip: [0, -.10, 0], bend: [.10, 0, 0], spine: [.10, 0, 0], neck: [.06, 0, 0], head: [.20, 0, 0], gL: [.21, .05, .32, 0], gR: [-.21, .05, -.32, 0], kL: [.45, 0, 1], kR: [-.45, 0, 1] });
// The raised finger goes up and the tower comes up with it.
const LIFT = but(RAISE, { hip: [0, -.04, 0], gL: PLANTED.gL, gR: PLANTED.gR, hL: [.10, -.42, .03], eL: [.8, 0, -.7], cL: .8 });
const CUT_WIDE = but(CUT, { gL: PLANTED.gL, gR: PLANTED.gR });
/** The same pose with all of him turned `a` to his left. */
const spun = (pose, a) => { const r = ([x, y, z]) => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)], g = ([x, z, out, up]) => { const q = r([x, 0, z]); return [q[0], q[2], out + a, up]; }, q = { ...pose, bend: [pose.bend[0], pose.bend[1] + a, pose.bend[2]] }; for (const k of ['hip', 'kL', 'kR', 'hL', 'hR', 'eL', 'eR', 'pL', 'pR']) if (q[k]) q[k] = r(q[k]); for (const k of ['gL', 'gR']) if (q[k]) q[k] = g(q[k]); return q; };
// He turns his back in two steps: the left foot goes round, then the right one closes.
const CALM = but(STAND, { hip: [0, -.02, 0], hL: [.03, -.44, .03], hR: [-.03, -.44, .03], gL: [.15, .04, .20, 0], gR: [-.15, .04, -.20, 0] });
const TURN1 = but(spun(CALM, 1.45), { gL: spun(CALM, 2.3).gL, gR: pivot(PLANTED.gR, .95, .25), neck: [0, .25, 0], head: [0, .35, 0] });
const TURN2 = but(spun(CALM, PI), { gL: pivot(TURN1.gL, PI + .20, 0), head: [-.10, 0, 0] });

// One cut. His hand is the blade: it waits at his hip, and then it has already happened.
const SHEATH = but(GUARD, { hip: [.02, -.21, -.03], bend: [.36, .60, 0], spine: [.14, .20, 0], neck: [-.10, -.26, 0], head: [-.16, -.44, 0], gL: [.15, .20, .30, 0], gR: [-.17, .02, -.60, .10], hR: [.27, -.33, .17], eR: [-.8, .2, .5], cR: -.1, hL: [.02, -.40, .10], eL: [.9, .1, -.5], cL: 1.1 });
const DRAWN = but(SHEATH, { hip: [-.02, -.13, .07], bend: [.10, -.62, -.04], spine: [.02, -.22, 0], neck: [-.04, .28, 0], head: [-.04, .48, 0], hR: [-.47, .10, .05], eR: [-.2, -1, -.3], pR: [-1, .16, .05], hL: [.12, -.36, -.14], eL: [.8, .1, -.7] });
// The call: palm to the ground, then it turns over and comes up, and so do they.
const CALL = but(CALM, { bend: [.06, .10, 0], spine: [.08, 0, 0], neck: [.08, 0, 0], head: [.22, 0, 0], hR: [-.09, -.27, .30], eR: [-.9, -.2, -.4], pR: [0, -.15, 1], cR: -.1 });
const ARISE = but(CALM, { bend: [-.03, .06, 0], spine: [-.05, 0, 0], head: [-.08, 0, 0], hR: [-.12, .02, .37], eR: [-.9, -.6, -.2], pR: [0, .55, .8], cR: .30 });
// What he holds in his palm.
const HOLD = but(READY, { bend: [.02, -.22, 0], spine: [.02, -.08, 0], neck: [0, -.06, 0], head: [.02, -.22, 0], hR: [-.30, .04, .30], eR: [-.4, -1, -.2], pR: [-.45, .75, .45], cR: .10, hL: [.05, -.42, .02], eL: [.8, 0, -.7], cL: .6 });
const CRUSH = but(HOLD, { bend: [.10, -.14, 0], hR: [-.24, -.02, .28], pR: [-.35, .35, .85], cR: 1.3 });
// Here, there, up there, and then in your face with his head on one side.
const LOUNGE = but(STAND, { bend: [0, .35, .06], spine: [-.04, 0, .04], head: [0, -.30, .12], hL: [-.08, -.30, .16], hR: [.08, -.30, .16], eL: [.9, .1, -.3], eR: [-.9, .1, -.3] });
const SQUAT = but(SINK, { hip: [0, -.46, -.06], bend: [.42, -.25, 0], neck: [-.10, 0, 0], head: [-.22, .20, -.10], hL: [.10, -.24, .30], hR: [-.10, -.24, .30], kL: [.8, .1, .9], kR: [-.8, .1, .9] });
const PEEK = but(STAND, { hip: [0, -.06, -.10], bend: [.46, 0, 0], spine: [.10, 0, .06], neck: [-.10, 0, .10], head: [-.34, 0, .26], hR: [-.13, .20, .16], eR: [-.8, -.9, 0], pR: [-.12, 1, .05], cR: -.15, hL: [-.03, -.28, -.22], eL: [.9, 0, -.4], cL: .8 });

const PUNCH_LOAD = but(GUARD, { hip: [0, -.13, -.10], bend: [.06, -.95, 0], spine: [.04, -.30, 0], neck: [-.04, .40, 0], head: [-.05, .70, 0], hR: [-.16, -.05, -.20], eR: [-.7, .1, -.9], hL: [-.02, .02, .34] });
const PUNCH = but(GUARD, { hip: [.02, -.12, .20], bend: [.20, .70, 0], spine: [.10, .30, 0], neck: [-.06, -.32, 0], head: [-.10, -.52, 0], gL: [.12, .44, .06, 0], gR: [-.17, -.08, -.10, .80], kR: [-.3, 0, 1], hR: [.08, .06, .46], eR: [-1, -.2, 0], hL: [.10, -.22, -.04], eL: [.7, 0, -1] });

const RUSH = but(READY, { hip: [0, -.20, .16], bend: [.80, .30, 0], spine: [.20, .10, 0], neck: [-.35, -.1, 0], head: [-.42, -.20, 0], gL: [.13, .40, .05, 0], gR: [-.13, -.30, -.10, 1.0], hR: [.16, -.25, .16], eR: [-1, 0, .2], hL: [.18, -.05, -.38], eL: [.5, .4, -.3], cR: -.1, cL: -.1 });
const RUSHED = but(RUSH, { bend: [.62, -.50, 0], spine: [.20, -.20, 0], neck: [-.30, .2, 0], head: [-.40, .30, 0], hip: [0, -.26, 3.16], gL: [.16, 3.40, .20, 0], gR: [-.17, 2.78, -.60, .5], hR: [-.38, .02, -.16], eR: [-.4, .5, -.6] });

const HANG = but(SPOT, { bend: [.05, 0, 0], spine: [.05, 0, 0], neck: [.10, 0, 0], head: [.25, 0, 0], aL: [.14, -.34, .24], aR: [-.12, -.62, -.10], tL: [.1, -.7, .6], tR: [-.1, -.95, .1], kL: [.3, .5, 1], hL: [.30, .16, .02], hR: [-.22, .30, .06] });
const SNAP_UP = but(STAND, { bend: [0, .10, 0], hL: [.10, .06, .28], eL: [.7, -.9, -.1], pL: [-.1, 1, .2], cL: .75, head: [.03, .05, 0], hR: STAND.hR });

/** `ends` how long · `air` [leaves, lands, turns, round which axis, twists] · `lean` tips him about his feet (`stands`: how far along they are, before and after) · `turn` which way he faces ·
 *  `hits` [when, how hard, what]: feet landing, blows, a power going off · `side` how far round the camera likes to stand. */
export const MOVES = {
    frontFlip: { say: 'Front flip', ends: T + 1.96, side: 1.25,
        marks: [...start(T, PUSH), [T, .20, TUCK, 'decel'], [T + .50, .20, SPOT, 'ease'], [T + .72, .02, on(TOUCH, .85)], ...end(T + .76, .85)],
        air: [{ at: T, to: T + .76, turns: 1, axis: 'x' }], lean: [[T - .15, .15, .20, 'accel'], [T + .02, .3, -.10], [T + .76, .22, 0, 'decel']],
        go: [[T, .76, [0, .85]]], hits: [[T, .4, 'jump'], [T + .76, 1, 'land']] },
    backFlip: { say: 'Back flip', ends: T + 1.94, side: 1.15,
        marks: [...start(T, PUSH_BACK), [T, .22, TUCK_BACK, 'decel'], [T + .48, .20, SPOT_BACK, 'ease'], [T + .70, .02, on(TOUCH, -.42)], ...end(T + .74, -.42)],
        air: [{ at: T, to: T + .74, turns: -1, axis: 'x' }], lean: [[T - .15, .15, -.16, 'accel'], [T + .02, .3, .12], [T + .74, .22, 0, 'decel']],
        go: [[T, .74, [0, -.42]]], hits: [[T, .4, 'jump'], [T + .74, 1, 'land']] },
    doubleFlip: { say: 'Double front flip', ends: T + 2.46, side: 1.25,
        marks: [...start(T, PUSH), [T, .20, TUCK, 'decel'], [T + .94, .22, SPOT, 'ease'], [T + 1.18, .02, on(TOUCH, 1.35)], ...end(T + 1.22, 1.35, 0, HERO)],
        air: [{ at: T, to: T + 1.22, turns: 2, axis: 'x', slow: .80 }], lean: [[T - .15, .15, .22, 'accel'], [T + .02, .3, -.12], [T + 1.22, .22, 0, 'decel']],
        go: [[T, 1.22, [0, 1.35]]], hits: [[T, .8, 'jump'], [T + 1.22, 1.6, 'land']] },
    sideFlip: { say: 'Side flip', ends: T + 1.96, side: .15,
        marks: [...start(T, but(PUSH, { spine: [-.04, 0, .16], hR: [-.02, .40, .06], hL: [.16, .30, .10] })), [T, .20, but(TUCK, { bend: [.55, 0, .10] }), 'decel'], [T + .50, .20, SPOT, 'ease'], [T + .72, .02, on(TOUCH, 0, -.80)], ...end(T + .76, 0, -.80)],
        air: [{ at: T, to: T + .76, turns: 1, axis: 'z' }], lean: [[T - .15, .15, .16, 'accel'], [T + .02, .3, -.08], [T + .76, .22, 0, 'decel']],
        go: [[T, .76, [-.80, 0]]], hits: [[T, .4, 'jump'], [T + .76, 1, 'land']] },
    corkscrew: { say: 'Corkscrew', ends: T + 2.14, side: 1.0,
        marks: [...start(T, but(PUSH_BACK, { spine: [-.18, .25, 0], hL: [-.02, .40, .10], hR: [-.16, .34, .06] })), [T, .20, but(SPOT, { bend: [-.10, 0, 0], spine: [-.16, 0, 0], neck: [-.05, .2, 0], head: [-.10, .3, 0], aL: [.06, -.66, -.06], aR: [-.06, -.655, -.09], tL: [0, -1, .15], tR: [0, -1, .15], hL: [-.16, -.12, .16], hR: [.16, -.17, .18], eL: [1, -.4, .3], eR: [-1, -.4, .3], cL: 1.2, cR: 1.2 }), 'decel'], [T + .66, .22, SPOT_BACK, 'ease'], [T + .90, .02, on(TOUCH, -.75)], ...end(T + .94, -.75)],
        air: [{ at: T, to: T + .94, turns: -1, axis: 'x', twists: 1 }], lean: [[T - .15, .15, -.18, 'accel'], [T + .02, .3, .12], [T + .94, .22, 0, 'decel']],
        go: [[T, .94, [0, -.75]]], hits: [[T, .6, 'jump'], [T + .94, 1.2, 'land']] },
    combo: { say: 'Combo', ends: 3.86, side: 1.2,
        marks: [[0, .22, GUARD, 'ease'], [.30, .08, but(JAB, { hip: [0, -.12, -.03], gL: GUARD.gL, bend: GUARD.bend, hL: [-.02, -.06, .18] }), 'ease'], [.38, .07, JAB, 'snap'], [.56, .09, LOADED(), 'ease'], [.65, .07, CROSS, 'snap'],
            [.86, .16, CHAMBER, 'ease'], [1.02, .11, KICK, 'snap'], [1.27, .22, PLANT, 'ease'], [1.53, .22, AXE_COIL, 'ease'], [1.77, .15, AXE_PUSH, 'accel'], [1.92, .18, TUCK, 'decel'], [2.36, .16, AXE, 'snap'], [2.62, .02, AXE_TOUCH],
            [2.66, .10, AXE_LOW, 'snap'], [3.06, .36, over(SETTLE, 1.44), 'ease'], [3.46, .38, home(1.44, 0, 1.44), 'ease']],
        air: [{ at: 1.92, to: 2.66, turns: 1, axis: 'x', stands: [.70, 1.52] }], lean: [[1.77, .15, .16, 'accel'], [1.94, .3, -.14], [2.66, .14, 0, 'decel']],
        go: [], hits: [[.45, .5, 'hit', 'LeftHand'], [.71, .7, 'hit', 'RightHand'], [1.11, 1, 'hit', 'RightFoot'], [1.92, .4, 'jump'], [2.66, 1.8, 'slam', 'RightFoot']], trails: [['LeftHand', .39, .50], ['RightHand', .66, .76], ['RightFoot', 1.03, 1.22], ['RightFoot', 2.34, 2.70]] },
    phaseRush: { say: 'Phase rush', ends: 2.5, side: 1.1,
        marks: [[0, .26, COIL, 'ease'], [.34, .10, RUSH, 'accel'], [.46, .16, RUSHED, 'snap'], [1.34, .44, over(SETTLE, 3.1), 'ease'], [1.86, .40, home(3.1, 0, 3.1), 'ease']], air: [], go: [], hits: [[.44, .6, 'jump'], [1.02, 1.2, 'cut']] },
    screenPunch: { say: 'Breaks the screen', ends: 3.2, side: .12,
        marks: [[0, .22, GUARD, 'ease'], [.30, .26, PUNCH_LOAD, 'ease'], [.66, .08, PUNCH, 'snap'], [1.60, .40, over(SETTLE, .2), 'ease'], [2.12, .44, home(.2, 0, .2), 'ease']], air: [], go: [], hits: [[.72, 1.2, 'crack', 'RightHand']] },
    echoes: { say: 'Three of him', ends: 3.7, side: .35,
        marks: [[0, .20, READY, 'ease'], [.26, .12, but(SPREAD, { hL: [-.16, -.10, .24], hR: [.16, -.16, .26] }), 'ease'], [.44, .12, SPREAD, 'snap'], [2.7, .50, STAND, 'ease']], air: [], go: [], hits: [[.50, .6, 'split']] },
    dropIn: { say: 'Drops in from above', ends: 3.1, side: .55,
        marks: [[0, .22, but(READY, { hip: [0, -.15, 0], bend: [.3, 0, 0] }), 'ease'], [.56, .01, HANG], [.90, .13, SPOT, 'ease'], [1.05, .01, on(TOUCH, 0)], [1.08, .09, on(HERO, 0), 'snap'], [1.94, .44, on(SETTLE, 0), 'ease'], [2.44, .42, STAND, 'ease']],
        air: [{ at: .58, to: 1.08, turns: 0, axis: 'x', drop: 2.1 }], go: [], hits: [[.20, .5, 'gone'], [1.08, 2, 'slam', 'RightHand']] },
    stoppedMoment: { say: 'Stops the moment', ends: 4.4, side: .5,
        marks: [[0, .34, SNAP_UP, 'ease'], [.50, .06, but(SNAP_UP, { cL: 1.25, hL: [.12, .01, .30] }), 'snap'], [1.0, .4, STAND, 'ease'], [3.10, .30, SNAP_UP, 'ease'], [3.46, .06, but(SNAP_UP, { cL: 1.25, hL: [.12, .01, .30] }), 'snap'], [3.84, .4, STAND, 'ease']], air: [], go: [], hits: [[.54, .5, 'stop'], [3.50, .5, 'start']] },
    oneCut: { say: 'One cut', ends: 4.1, side: .18,
        marks: [[0, .36, SHEATH, 'ease'], [1.02, .07, DRAWN, 'snap'], [2.62, .30, SHEATH, 'ease'], [3.24, .44, STAND, 'ease']], air: [], go: [], hits: [[1.06, .5, 'draw'], [1.62, 1, 'split'], [2.94, .9, 'shut']] },
    shadows: { say: 'His shadow stands up', ends: 5.6, side: .02,
        marks: [[0, .45, CALL, 'ease'], [1.05, .75, ARISE, 'ease'], [4.05, .45, but(CALL, { head: [.05, 0, 0] }), 'ease'], [4.80, .50, STAND, 'ease']], air: [], go: [], hits: [[1.2, .5, 'rise'], [4.35, .4, 'sink']] },
    blackPull: { say: 'Black pull', ends: 4.5, side: .10,
        marks: [[0, .40, HOLD, 'ease'], [2.72, .09, CRUSH, 'snap'], [3.40, .50, STAND, 'ease']], air: [], go: [], hits: [[2.78, 1.3, 'crush']] },
    everywhere: { say: 'Everywhere at once', ends: 3.7, side: .42,
        marks: [[0, .16, but(READY, { head: [0, 0, .12] }), 'ease'], [.42, .01, LOUNGE], [.80, .01, SQUAT], [1.16, .01, HANG], [1.52, .01, PEEK], [2.90, .01, but(READY, { hip: [0, -.12, 0] })], [2.96, .45, STAND, 'ease']], air: [], go: [], hits: [] },
    domain: { say: 'Domain: Toronto', ends: 13.3, side: 0,
        marks: [[0, .30, GROUND, 'ease'], [.46, .16, TOWER, 'snap'], [1.10, .34, PLANTED, 'ease'], [3.75, 1.75, LIFT, 'ease'], [7.75, .12, CUT_WIDE, 'snap'], [9.05, .44, TURN1, 'ease'], [9.53, .46, TURN2, 'ease'], [11.62, .01, STAND]], air: [], go: [],
        hits: [[.60, .5, 'sign'], [2.68, 1.2, 'closed'], [7.81, 1.5, 'cuts'], [11.6, 1, 'close']] },
};
function LOADED() { return but(LOAD, { hip: [0, -.12, .06], gL: JAB.gL, hL: [-.02, -.05, .26] }); }

// --- Bending space (space.js does the world's half).
const DRAW_IT = but(STAND, { hip: [.02, -.02, 0], bend: [0, .16, 0], head: [-.06, -.18, 0], hR: [-.16, .30, .24], eR: [-.9, -.5, .2], pR: [-.2, 1, .2], cR: 1.35, point: 1 });
const DRAW_END = but(DRAW_IT, { bend: [.02, -.10, 0], hR: [-.28, .12, .32] });
const TWO = but(READY, { hip: [0, -.09, 0], head: [-.04, 0, 0], hL: [.24, .06, .28], hR: [-.24, .06, .28], eL: [.8, -.8, 0], eR: [-.8, -.8, 0], pL: [.25, .95, .2], pR: [-.25, .95, .2], cL: -.05, cR: -.05 });
const LIFT_UP = but(READY, { hip: [0, -.10, 0], bend: [.12, 0, 0], head: [.10, 0, 0], hR: [-.10, -.30, .30], eR: [-.9, -.1, -.4], pR: [0, .1, 1], cR: .1, hL: [.06, -.42, .02], cL: .7 });
const LIFTED = but(LIFT_UP, { hip: [0, -.02, 0], bend: [-.05, 0, 0], spine: [-.06, 0, 0], head: [-.22, 0, 0], hR: [-.14, .34, .22], eR: [-.9, -.3, .1], pR: [-.1, .9, .3] });
const PRESS = but(READY, { hip: [0, -.12, 0], bend: [.16, 0, 0], head: [.14, 0, 0], hL: [.18, -.26, .24], hR: [-.18, -.26, .24], eL: [.9, .2, -.4], eR: [-.9, .2, -.4], pL: [.1, .05, 1], pR: [-.1, .05, 1], cL: -.15, cR: -.15 });
const CLAP_OPEN = but(READY, { head: [.02, 0, 0], hL: [.10, -.10, .34], hR: [-.10, -.10, .34], eL: [1, -.3, 0], eR: [-1, -.3, 0], pL: [0, .8, .6], pR: [0, .8, .6], cL: -.1, cR: -.1 }), CLAP = but(CLAP_OPEN, { hL: [-.115, -.10, .35], hR: [.115, -.10, .35] });
const PALM = but(STAND, { hip: [0, -.02, 0], bend: [0, .24, 0], head: [-.02, -.22, 0], hR: [-.04, .02, .42], eR: [-.8, -.7, 0], pR: [0, 1, .15], cR: -.05 });
const FLICK = but(PALM, { bend: [0, .10, 0], hR: [-.22, .02, .36], pR: [-.8, .5, .3] });
const FLOATS = but(HANG, { hip: [0, .02, 0], bend: [-.08, .10, .05], spine: [-.10, 0, 0], head: [-.12, 0, .06], hL: [.34, -.12, .06], hR: [-.32, -.06, .10] });
// A walk, at one speed: he is always over the foot he stands on.
const WALK = (() => { const L = 1.75, n = 5, step = L / n, rows = [], swing = (k) => ({ hL: [.03, -.42, .04 + .15 * k], hR: [-.03, -.42, .04 - .15 * k], bend: [.03, .08 * k, 0] }); let l = .02, r = .02; for (let i = 0; i < n; i++) { const left = i % 2 === 0; if (left) l = Math.min(L + .02, .02 + (i + 1.5) * step); else r = Math.min(L + .02, .02 + (i + 1.5) * step); rows.push([.35 + i * .44, .435, but(STAND, { hip: [0, -.022, (i + 1) * step], gL: [.10, l, .10, left ? 0 : .30], gR: [-.10, r, -.10, left ? .30 : 0], ...swing(left ? -1 : 1) }), 'flow']); } rows.push([2.62, .34, home(L, 0, L), 'ease']); return rows; })();
const J = (p, z) => but(p, { hip: [p.hip[0], p.hip[1], p.hip[2] + z] });
Object.assign(MOVES, {
    golden: { say: 'Golden ratio', ends: 6.6, side: .06, marks: [[0, .36, DRAW_IT, 'ease'], [.50, 1.2, DRAW_END, 'ease'], [5.8, .5, STAND, 'ease']], air: [], go: [], hits: [] },
    madeOfPi: { say: 'Made of pi', ends: 4.6, side: .12, marks: [[0, .30, SNAP_UP, 'ease'], [.50, .06, but(SNAP_UP, { cL: 1.25, hL: [.12, .01, .30] }), 'snap'], [1.2, .5, STAND, 'ease']], air: [], go: [], hits: [[.54, .5, 'stop']] },
    threeOneFour: { say: '3 . 1 . 4', ends: 4.1, side: .95,
        marks: [[0, .24, GUARD, 'ease'], [.32, .07, JAB, 'snap'], [.50, .06, LOADED(), 'ease'], [.58, .07, CROSS, 'snap'], [.78, .07, but(JAB, { gR: CROSS.gR, hip: [.02, -.12, .24] }), 'snap'], [1.12, .14, CHAMBER, 'ease'], [1.40, .10, KICK, 'snap'], [1.86, .24, PLANT, 'ease'],
            [2.16, .20, but(SHEATH, { hip: [.02, -.18, .46], gL: PLANT.gL, gR: PLANT.gR }), 'ease'], [2.44, .07, but(DRAWN, { hip: [-.02, -.15, .54], gL: PLANT.gL, gR: PLANT.gR }), 'snap'], [3.26, .36, over(SETTLE, .52), 'ease'], [3.66, .38, home(.52, 0, .52), 'ease']],
        air: [], go: [], hits: [[.38, .5, 'hit', 'LeftHand'], [.64, .6, 'hit', 'RightHand'], [.84, .6, 'hit', 'LeftHand'], [1.48, 1.1, 'hit', 'RightFoot'], [2.50, 1, 'cut4']], trails: [['RightFoot', 1.41, 1.58]] },
    bendCity: { say: 'Folds the city', ends: 5.6, side: .05, marks: [[0, .40, LIFT_UP, 'ease'], [.95, 1.7, LIFTED, 'ease'], [4.10, .9, LIFT_UP, 'ease'], [5.05, .45, STAND, 'ease']], air: [], go: [], hits: [] },
    smallWorld: { say: 'Small world', ends: 5.4, side: .30, marks: [[0, .36, TWO, 'ease'], [.80, .8, PRESS, 'ease'], [3.9, .8, TWO, 'ease'], [4.8, .5, STAND, 'ease']], air: [], go: [], hits: [] },
    mirrors: { say: 'Mirrors', ends: 4.5, side: .04, marks: [[0, .40, CLAP, 'ease'], [.55, .60, TWO, 'ease'], [3.30, .60, CLAP, 'ease'], [4.0, .42, STAND, 'ease']], air: [], go: [], hits: [] },
    noGravity: { say: 'Gravity off', ends: 4.9, side: .35, marks: [[0, .36, LIFT_UP, 'ease'], [.70, .9, FLOATS, 'ease'], [2.92, .20, SPOT, 'ease'], [3.28, .02, on(TOUCH, 0)], [3.32, .10, on(HERO, 0), 'snap'], [3.95, .40, on(SETTLE, 0), 'ease'], [4.42, .40, STAND, 'ease']], air: [], go: [], hits: [[3.33, 2, 'slam', 'RightHand']] },
    rewind: { say: 'Takes it back', ends: 3.9, side: 1.15, marks: [[0, .1, STAND]], air: [], go: [], hits: [] },
    door: { say: 'Out behind himself', ends: 3.8, side: .95, back: -1.75, marks: WALK, air: [], go: [], hits: [] },
    flat: { say: 'Turns flat', ends: 3.7, side: .42, marks: [[0, .22, READY, 'ease'], [.36, .10, but(STAND, { hL: [.16, -.38, .02], hR: [-.16, -.38, .02] }), 'snap'], [3.2, .40, STAND, 'ease']], air: [], go: [], hits: [] },
    goldenAngle: { say: 'Golden angle', ends: 5.4, side: .30, marks: [[0, .34, but(SINK, { head: [.05, 0, 0] }), 'ease'], [.46, .16, LIFTED, 'snap'], [4.5, .6, STAND, 'ease']], air: [], go: [], hits: [[.55, .8, 'rise']] },
    giant: { say: 'The giant', ends: 4.9, side: .10, marks: [[0, .30, GUARD, 'ease'], [1.75, .36, PUNCH_LOAD, 'ease'], [2.30, .10, PUNCH, 'snap'], [3.60, .40, over(SETTLE, .2), 'ease'], [4.35, .44, home(.2, 0, .2), 'ease']], air: [], go: [], hits: [[2.38, 2.2, 'boom', 'RightHand']] },
    swap: { say: 'Swaps places', ends: 3.4, side: .42, marks: [[0, .26, CLAP_OPEN, 'ease'], [.52, .08, CLAP, 'snap'], [.80, .30, CLAP_OPEN, 'ease'], [1.37, .08, CLAP, 'snap'], [1.65, .30, CLAP_OPEN, 'ease'], [2.22, .08, CLAP, 'snap'], [2.65, .50, STAND, 'ease']], air: [], go: [], hits: [] },
    neverArrives: { say: 'Nothing reaches him', ends: 4.2, side: .30, marks: [[0, .5, STAND], [.72, .22, PALM, 'ease'], [2.95, .12, FLICK, 'snap'], [3.60, .45, STAND, 'ease']], air: [], go: [], hits: [] },
    insideHood: { say: 'Inside his hood', ends: 3.2, side: .04, marks: [[0, .5, but(STAND, { head: [-.03, 0, 0] }), 'ease']], air: [], go: [], hits: [] },
});

// --- Bending time (timeline.js draws it). The playhead goes wherever his right hand is.
const TL = but(STAND, { hip: [0, -.02, 0], head: [.04, -.06, 0], hR: [-.16, -.10, .40], eR: [-.9, -.4, .1], pR: [0, -.3, 1], cR: 1.35, point: 1 });
const TL_AT = (x, turn = 0, more = {}) => but(TL, { bend: [0, turn, 0], hR: [x, -.10, .40 - Math.abs(x + .05) * .25], ...more });
const T0 = TL_AT(-.22, -.14), T1 = TL_AT(.26, .22, { head: [.02, -.10, 0] }), SWIPE_A = { hL: [.32, .16, .30], eL: [.9, -.4, .1], pL: [-.6, .3, .7], cL: -.05 }, SWIPE_B = { hL: [.04, .10, .40], eL: [.9, -.4, .1], pL: [-.9, .2, .3], cL: -.05 };
const CHOP_UP = but(TL, { hip: [0, .0, 0], bend: [-.05, .10, 0], head: [-.05, -.05, 0], hR: [-.06, .40, .22], eR: [-.9, -.1, .2], pR: [1, .1, .1], cR: -.1, point: 0 }), CHOP = but(CHOP_UP, { hip: [0, -.09, .02], bend: [.20, .02, 0], head: [.05, 0, 0], hR: [-.05, -.30, .38] });
const PINCH = but(STAND, { bend: [-.04, .10, 0], spine: [-.05, 0, 0], head: [-.20, -.10, 0], hR: [-.16, .24, .30], eR: [-.9, -.5, .1], pR: [-.2, .6, .7], cR: .7 }), Z = -.42;
const BACK_FOOT = (p) => but(p, { gL: [p.gL[0], p.gL[1] + Z, p.gL[2], p.gL[3]], gR: [p.gR[0], p.gR[1] + Z, p.gR[2], p.gR[3]] });
Object.assign(MOVES, {
    timeline: { say: 'Timeline', ends: 8.3, side: .16, marks: [[0, .46, T0, 'ease'], [1.15, 1.55, T1, 'ease'], [2.85, .95, TL_AT(-.10, -.04), 'ease'], [3.95, .28, TL_AT(-.10, -.04, SWIPE_A), 'ease'], [4.28, .16, TL_AT(-.12, -.10, SWIPE_B), 'snap'], [4.66, .32, T0, 'ease'], [5.0, 1.05, TL_AT(.10, .10), 'ease'], [6.06, .32, CHOP_UP, 'ease'], [6.44, .08, CHOP, 'snap'], [7.42, .55, STAND, 'ease']], air: [], go: [], hits: [[6.51, .9, 'cut4']] },
    everyTimeline: { say: 'Every timeline', ends: T + 5.9, side: .16,
        marks: [...start(T, PUSH_BACK), [T, .22, TUCK_BACK, 'decel'], [T + .48, .20, SPOT_BACK, 'ease'], [T + .70, .02, on(TOUCH, Z)], [T + .76, .14, on(SETTLE, Z), 'ease'], [T + 1.20, .45, on(PINCH, Z), 'ease'], [T + 2.75, .30, BACK_FOOT(SHEATH), 'ease'], [T + 3.20, .08, BACK_FOOT(DRAWN), 'snap'], [T + 5.0, .60, home(Z), 'ease']],
        air: [{ at: T, to: T + .74, turns: -1, axis: 'x' }], lean: [[T - .15, .15, -.16, 'accel'], [T + .02, .3, .12], [T + .74, .22, 0, 'decel']], go: [[T, .74, [0, Z]]], slow: [[T + .22, T + .50, .30]], hits: [[T, .4, 'jump'], [T + .74, 1, 'land'], [T + 3.26, 1.6, 'cut4']] },
});
// Held open for somebody else to scrub: between 1.1 and 2.1 his hand goes from one end to the other, and after that he cuts it.
const FAR0 = TL_AT(-.40, -.42, { head: [.04, .10, 0] }), FAR1 = TL_AT(.30, .52, { head: [.02, -.24, 0] });
MOVES.browse = { say: 'Your turn', ends: 3.9, side: .10, marks: [[0, .46, T0, 'ease'], [.60, .45, FAR0, 'ease'], [1.1, 1, FAR1, 'flow'], [2.15, .32, CHOP_UP, 'ease'], [2.52, .08, CHOP, 'snap'], [3.2, .55, STAND, 'ease']], air: [], go: [], hits: [[2.58, .9, 'cut4']] };
// --- Moving things without touching them, and what he does when nobody asks.
const CLICK_UP = but(STAND, { bend: [-.02, .06, 0], head: [-.04, .06, 0], hR: [-.14, .26, .28], eR: [-.9, -.5, .1], pR: [-.2, .9, .3], cR: .75 }), SNAPPED = but(CLICK_UP, { hip: [0, -.02, 0], head: [.06, .06, 0], hR: [-.17, .19, .31], pR: [-.5, .6, .6], cR: 1.25, point: 1 }), WAIT = but(LOUNGE, { bend: [0, .12, .03], head: [-.02, -.10, .06] });
const MIND = but(STAND, { bend: [.04, -.10, 0], spine: [.03, 0, 0], head: [.10, .06, -.05], hL: [.02, .20, .19], eL: [.9, -.5, .2], pL: [-.5, .8, -.1], cL: .8, hR: [-.10, -.02, .42], eR: [-.9, -.4, .1], pR: [-.05, .5, .9], cR: -.05 });
const MIND_PULL = but(MIND, { bend: [-.03, -.20, 0], head: [.04, .10, -.04], hR: [-.16, .02, .26], pR: [-.1, .95, .2], cR: .5 }), MIND_FIST = but(MIND_PULL, { bend: [.06, -.10, 0], hR: [-.14, .06, .32], cR: 1.35 }), LET_GO = but(STAND, { bend: [.04, 0, 0], head: [.08, 0, 0], hR: [-.12, -.24, .26], eR: [-.9, -.1, -.4], pR: [0, -.7, .7], cR: -.1 });
const LOTUS = but(STAND, { hip: [0, 0, 0], bend: [.06, 0, 0], spine: [.06, 0, 0], neck: [.04, 0, 0], head: [.14, 0, 0], gL: null, gR: null, aL: [-.10, -.17, .25], aR: [.10, -.13, .30], tL: [-.8, -.1, .5], tR: [.8, -.1, .5], kL: [1, .10, .55], kR: [-1, .10, .55], hL: [.13, -.37, .26], hR: [-.13, -.37, .26], eL: [.9, .1, -.4], eR: [-.9, .1, -.4], pL: [.2, .2, 1], pR: [-.2, .2, 1], cL: .15, cR: .15 });
const M_PALM = but(HOLD, { hip: [0, -.01, 0], gL: STAND.gL, gR: STAND.gR, kL: STAND.kL, kR: STAND.kR, bend: [.02, -.10, 0], head: [.16, .22, 0], hR: [-.27, -.13, .30] }), TOSS = but(M_PALM, { hR: [-.24, .02, .32], head: [-.10, .16, 0] }), WAG = but(M_PALM, { hR: [-.14, .02, .38], eR: [-.9, -.4, .1], pR: [.3, .7, .6], cR: 1.35, point: 1, head: [-.10, .10, 0] });
Object.assign(MOVES, {
    snap: { say: 'Snaps his fingers', ends: 6.0, side: .10, marks: [[0, .55, CLICK_UP, 'ease'], [.86, .07, SNAPPED, 'snap'], [1.35, .55, WAIT, 'ease'], [4.0, .45, CLICK_UP, 'ease'], [4.70, .07, SNAPPED, 'snap'], [5.35, .55, STAND, 'ease']], air: [], go: [], hits: [] },
    mind: { say: 'Moves photos', ends: 7.2, side: .16, marks: [[.15, .50, CALL, 'ease'], [.85, .85, ARISE, 'ease'], [2.05, .50, MIND, 'ease'], [3.05, .30, MIND_PULL, 'ease'], [4.25, .10, MIND_FIST, 'snap'], [5.55, .35, LET_GO, 'ease'], [6.55, .55, STAND, 'ease']], air: [], go: [], hits: [] },
    seam: { say: 'Two timelines', ends: 6.4, side: .10, marks: [[.10, .45, but(CHOP_UP, { hip: [0, 0, 0] }), 'ease'], [.62, .09, CHOP, 'snap'], [1.30, .55, LOUNGE, 'ease'], [2.45, .60, but(LOUNGE, { bend: [0, -.35, -.04], head: [0, .42, -.08] }), 'ease'], [4.05, .45, CLICK_UP, 'ease'], [4.85, .16, MIND_FIST, 'ease'], [5.75, .55, STAND, 'ease']], air: [], go: [], hits: [[.70, .7, 'cut4']] },
    futures: { say: 'Every future', ends: 6.0, side: .16, marks: [[.10, .50, but(MIND, { hR: STAND.hR, eR: STAND.eR, pR: undefined, cR: .4, head: [.18, .06, -.04] }), 'ease'], [3.10, .35, SHEATH, 'ease'], [3.68, .08, DRAWN, 'snap'], [5.20, .65, STAND, 'ease']], air: [], go: [], hits: [[3.74, 1, 'cut4']] },
    floats: { say: 'Sits on the air', ends: 9.0, side: .30, marks: [[.10, 1.10, LOTUS, 'ease'], [2.6, 1.2, but(LOTUS, { head: [.02, .20, .05] }), 'ease'], [4.9, 1.2, but(LOTUS, { head: [.16, -.14, 0] }), 'ease'], [7.4, 1.10, STAND, 'ease']], air: [], go: [], hits: [] },
    matter: { say: 'Reshapes matter', ends: 8.0, side: .20, marks: [[0, .60, M_PALM, 'ease'], [2.0, .60, but(M_PALM, { hR: [-.31, -.08, .28], cR: -.1, head: [.08, .20, .06] }), 'ease'], [5.2, .60, M_PALM, 'ease'], [6.5, .22, CRUSH, 'ease'], [7.2, .60, STAND, 'ease']], air: [], go: [], hits: [] },
    coin: { say: 'Plays with time', ends: 7.6, side: .20, marks: [[0, .50, M_PALM, 'ease'], [.62, .16, TOSS, 'snap'], [1.05, .35, WAG, 'ease'], [2.0, .40, but(WAG, { hR: [-.30, .02, .32] }), 'ease'], [3.0, .40, WAG, 'ease'], [4.1, .40, but(WAG, { hR: [-.30, .02, .32] }), 'ease'], [5.0, .35, TOSS, 'ease'], [5.55, .25, M_PALM, 'ease'], [5.95, .12, but(M_PALM, { hR: [-.27, -.17, .29], cR: 1.2 }), 'snap'], [6.8, .60, STAND, 'ease']], air: [], go: [], hits: [] },
    ahead: { say: 'A second ahead', ends: 8.0, side: .30, marks: [[.20, .70, LOUNGE, 'ease'], [1.9, .55, but(LOUNGE, { bend: [0, -.30, -.05], head: [.05, .36, -.10] }), 'ease'], [3.5, .60, CLICK_UP, 'ease'], [5.0, .55, but(WAIT, { head: [-.16, .10, .14] }), 'ease'], [7.0, .70, STAND, 'ease']], air: [], go: [], hits: [] },
});
export const MIND_ = ['snap', 'mind', 'seam', 'futures'], AFK = ['floats', 'matter', 'coin', 'ahead'], SNAPS = [.90, 4.74];
export const EVERY = T, HELD = [1.1, 2.1, 2.58];
export const FLIPS = ['frontFlip', 'backFlip', 'doubleFlip', 'sideFlip', 'corkscrew', 'combo', 'threeOneFour'], TIME = ['timeline', 'everyTimeline', 'stoppedMoment', 'rewind'], SPACE = ['golden', 'madeOfPi', 'goldenAngle', 'bendCity', 'smallWorld', 'mirrors', 'door', 'insideHood', 'neverArrives', 'noGravity', 'flat', 'swap', 'giant'];
export const POWERS = ['phaseRush', 'dropIn', 'echoes', 'screenPunch', 'oneCut', 'shadows', 'blackPull', 'everywhere'];
export const ORDER = [...FLIPS, ...POWERS, ...TIME, ...SPACE, ...MIND_, ...AFK, 'domain'];

/** A line through points, [when, what], that never goes past one of them. */
const through = (points) => {
    const n = points.length, d = points.slice(1).map(([t, y], i) => (y - points[i][1]) / (t - points[i][0])), m = points.map((_, i) => (!i || i === n - 1 || d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
    return (t) => {
        if (t <= points[0][0]) return points[0][1];
        if (t >= points[n - 1][0]) return points[n - 1][1];
        let i = 0; while (t > points[i + 1][0]) i++;
        const h = points[i + 1][0] - points[i][0], u = (t - points[i][0]) / h, w = 1 - u;
        return points[i][1] * (1 + 2 * u) * w * w + m[i] * h * u * w * w + points[i + 1][1] * u * u * (3 - 2 * u) - m[i + 1] * h * u * u * w;
    };
};
/** How he walks when he is in no hurry: three steps of `s` metres, his weight over the foot he stands on, heel first, the hips and the shoulders
 *  against each other and his head level. His hands are in his pockets, so the shoulders do what arms would have done. */
function heavy(s) {
    const S = [[.30, .84], [.94, 1.50], [1.60, 2.12]], RUSH = 2.40;   // left, right, left: when that foot leaves the ground and when it is back
    const go = through([[.12, 0], [.34, .06 * s], [.84, .56 * s], [.98, .74 * s], [1.50, 1.52 * s], [1.64, 1.72 * s], [2.12, 2.34 * s], [2.34, 2.50 * s]]);
    const high = through([[.10, 0], [.30, -.012], [.56, .004], [.84, -.030], [.95, -.046], [1.22, .004], [1.50, -.032], [1.61, -.050], [1.86, .004], [2.12, -.034], [2.30, -.085]]);
    const over = through([[.08, 0], [.30, -.040], [.62, -.046], [.96, .026], [1.24, .046], [1.62, -.026], [1.88, -.044], [2.16, .004], [2.34, .012]]);
    const turn = through([[.20, 0], [.84, -.17], [1.50, .19], [2.12, -.19], [2.34, -.15]]), drop = through([[.16, 0], [.52, -.070], [.95, .012], [1.20, .075], [1.61, -.012], [1.84, -.075], [2.14, 0]]);
    const give = through([[.10, 0], [.84, .035], [.97, .095], [1.24, .035], [1.50, .045], [1.63, .105], [1.88, .040], [2.12, .06], [2.34, .26]]), look = through([[.02, 0], [.28, .62], [.50, .34], [.80, 0]]);
    const foot = (t, side, out, home, steps) => {
        let z = home, up = 0, lift = 0;
        for (const [from, to, where] of steps) {
            if (t > from - .24 && t < from) up = .62 * ((t - from + .24) / .24) ** 1.6;                       // the heel comes up first
            else if (t >= from && t < to) {
                const u = (t - from) / (to - from), k = u * u * (3 - 2 * u);
                z += (where - z) * (k * .8 + u * .2); lift = .085 * Math.sin(Math.PI * u ** .8) * (1 - .25 * u);
                up = u < .55 ? .62 + (-.06 - .62) * (u / .55) : -.06 - .26 * ((u - .55) / .45);
            } else if (t >= to) { z = where; up = -.32 * Math.max(0, 1 - (t - to) / .11); }                    // and the toes come down last
        }
        return [side, z, out, up, lift];
    };
    const rows = [], EVERY = 1 / 30;
    for (let t = EVERY; t <= RUSH - .05; t += EVERY) {
        const y = turn(t), r = drop(t), g = give(t), w = look(t);
        rows.push([t - EVERY, EVERY, but(STAND, {
            hip: [over(t), high(t), go(t)], bend: [.035 + g * .30, y, r], spine: [.02 + g * .55, -y * 2.0 + w * .22, -r * 1.75], neck: [-g * .30, y * .45 + w * .34, r * .32], head: [-.02 - g * .40, y * .55 + w * .44, r * .43],
            gL: foot(t, .088, .13, .02, [[...S[0], s], [...S[2], 2.84 * s]]), gR: foot(t, -.088, -.13, .02, [[...S[1], 2 * s]]), kL: [.10, 0, 1], kR: [-.10, 0, 1],
        }), 'flow']);
    }
    // Then there is nothing to see of him for a moment, and after it he stands there as if he had never been anywhere else.
    const last = rows.at(-1)[2], z = 2.5 * s, end = rows.at(-1)[0] + EVERY;
    rows.push([end, .09, but(last, { hip: [0, -.075, z + .17], bend: [.44, 0, 0], spine: [.22, 0, 0], neck: [-.16, 0, 0], head: [-.22, 0, 0], gR: [-.088, 2 * s, -.13, .85, 0] }), 'accel']);
    rows.push([end + .12, .001, but(STAND, { hip: [0, -.055, .03], bend: [.05, .20, 0], spine: [.10, .26, 0], neck: [.04, .05, 0], head: [.16, .10, 0] }), 'flow'], [end + .24, .42, but(STAND, { hip: [0, .006, 0], spine: [-.03, 0, 0], head: [-.05, 0, 0] }), 'decel'], [end + .80, .5, STAND, 'ease']);
    return { rows, rush: end, far: z };
}
/** How he gets into the void (the front page, js/void): two portals. He walks up to the one in no hurry, goes into it faster than anybody can see,
 *  and stands in front of the other. `rush` is when he goes, `sign` when he is in neither of the two, `burst` when the world he came out of takes
 *  this one's place. `start` is how far before the middle he begins, `way` where the two portals stand along his path. Not moves on the list. */
const through2 = (s, start, way) => { const { rows, rush, far } = heavy(s); return { say: 'Walks into one world and stands in another', ends: 5.25, side: 0, rush, sign: rush + .11, burst: 3.06, start, far, way, marks: rows, air: [], go: [], hits: [] }; };
export const OPENING = through2(.37, -.30, [.87, -.90]), OPENING_TALL = through2(.25, -.34, [.51, -.54]);
