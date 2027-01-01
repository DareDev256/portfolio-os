/* Rogue's ways through space. Nobody knows which comes next, him included: every one is thrown anew, its size, its side and its speed, and he
 * never takes the same kind twice running. A place is [across, up, how deep] on the page, or `pi: true` for a place in the sign's own space. */
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** Between his legs: the widest part of the gap, in parts of the sign. */
export const GAP = [-.0038, -.038];

export const FLIGHTS = {
    /** Round the big pi, before it and behind it, tipped over some way. */
    orbit(r) { const way = r() < .5 ? -1 : 1, a = r() * TAU, tip = (r() - .5) * .9, wide = .30 + r() * .20, turns = 1 + r() * .8; return { long: 5 + r() * 2, at: (u) => { const k = a + way * u * turns * TAU; return [wide * Math.cos(k), .05 + tip * .6 * Math.cos(k) + .14 * Math.sin(k * 2), -1 + 5.5 * Math.sin(k)]; } }; },
    /** Through between the legs, and round one of them if he feels like it. */
    weave(r) { const way = r() < .5 ? -1 : 1, side = r() < .5 ? -1 : 1, twice = r() < .5; return { long: twice ? 5.5 : 3.6, pi: true, at: (u) => { const k = (twice ? u * 2 : u) * Math.PI, z = Math.cos(k) * way * .075; return [GAP[0] + side * .055 * Math.sin(Math.max(0, k - Math.PI / 2)) ** 2 * (twice && k < Math.PI * 1.5 ? 1 : 0), GAP[1] - .004 * Math.sin(k * 2), z]; } }; },
    /** To three far corners, as fast as he can, and a look round at each. */
    dash(r) { const spots = [0, 1, 2].map((i) => [(i % 2 ? 1 : -1) * (.35 + r() * .38), -.45 + r() * 1.0, -6 + r() * 9]), from = r() < .5 ? spots : spots.reverse(); return { long: 4.6, fast: true, at: (u) => from[Math.min(2, Math.floor(u * 3))] }; },
    /** Round and round something nobody sees, closer and closer. */
    spiral(r) { const way = r() < .5 ? -1 : 1, x = (r() < .5 ? -1 : 1) * (.25 + r() * .2), y = -.15 + r() * .4, a = r() * TAU, z = -4 + r() * 6; return { long: 4.5 + r(), at: (u) => { const k = a + way * u * TAU * 2.6, far = .26 * (1 - u) + .03; return [x + far * Math.cos(k), y + far * 1.3 * Math.sin(k), z + 2.5 * u]; } }; },
    /** From one side to the other in waves. */
    wave(r) { const way = r() < .5 ? -1 : 1, y = -.35 + r() * .7, many = 1.5 + r() * 2, tall = .12 + r() * .16, z = -6 + r() * 8; return { long: 5 + r() * 1.5, at: (u) => [way * (-.72 + 1.44 * u), y + tall * Math.sin(u * many * TAU), z + 2 * Math.cos(u * TAU)] }; },
    /** Down from the top like a leaf. */
    leaf(r) { const x = -.5 + r(), many = 1.5 + r() * 1.5, way = r() < .5 ? -1 : 1, z = -3 + r() * 6; return { long: 5.5, at: (u) => [x + way * .2 * Math.sin(u * many * TAU), .72 - 1.3 * u + .07 * Math.cos(u * many * TAU * 2), z] }; },
    /** To James, once round his hood, and away. */
    james(r) { const way = r() < .5 ? -1 : 1, a = r() * TAU; return { long: 4.2, near: true, at: (u) => { const k = a + way * u * TAU * 1.25; return [.13 * Math.cos(k), .02 + .05 * Math.sin(k * 2), 2.2 * Math.sin(k)]; } }; },
};
export const KINDS = Object.keys(FLIGHTS);

export function makeWander({ chance = Math.random } = {}) {
    let now = null, kind = '', t = 0, before = [];
    function next() {
        // The ones he has just done are out of the hat.
        const hat = KINDS.filter((one) => !before.includes(one));
        kind = hat[Math.min(hat.length - 1, Math.floor(chance() * hat.length))]; before = [kind, ...before].slice(0, 3);
        now = FLIGHTS[kind](chance); t = 0;
    }
    return {
        get kind() { return kind; },
        /** `slow`: how much of his speed he has. */
        update(dt, slow = 1) {
            if (!now || (t += dt * slow) > now.long) next();
            const u = clamp(t / now.long, 0, 1), [x, y, z] = now.at(u);
            return { x, y, z, pi: !!now.pi, near: !!now.near, fast: !!now.fast, kind };
        },
        next,
    };
}
