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
export const ORDER = ['frontFlip', 'backFlip', 'doubleFlip', 'sideFlip', 'corkscrew', 'combo', 'phaseRush', 'dropIn', 'echoes', 'screenPunch', 'stoppedMoment', 'oneCut', 'shadows', 'blackPull', 'everywhere', 'domain'];
