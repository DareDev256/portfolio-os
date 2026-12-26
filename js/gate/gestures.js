/* What he does with his hands. The wall changes because he opens it: his left hand comes out of its pocket, winds up across
 * him, cuts the picture open and pulls it apart. The other hand stays where it is. The rift itself is js/gate/wall.js.
 * An act is plain numbers for one moment of its time, in metres of his own build with his feet at nought and his left at +x,
 * so it can be looked at without a room. js/gate/models.js puts it on his bones. */

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const span = (t, from, to) => clamp01((t - from) / (to - from));
const smooth = (u) => u * u * (3 - 2 * u);
/** Fast out of the hold, slow into the next one. */
const snap = (u) => 1 - (1 - u) ** 3;
const mix = (a, b, t) => (Array.isArray(a) ? a.map((value, i) => value + (b[i] - value) * t) : a + (b - a) * t);
/** From a to b over c: a hand travels in a bow, never along a ruler. */
const bow = (a, c, b, t) => a.map((value, i) => (1 - t) ** 2 * value + 2 * t * (1 - t) * c[i] + t * t * b[i]);

/** Seconds from the first move to the cut. `quick` is for a piece somebody picked: they are not kept waiting. */
export const WIND = { slow: .50, quick: .15 };
/** The cut, then when the pull starts after it and how long that takes, how long he stands there, and the way home. */
export const CUT = .15, PULL = .31, HAUL = .20, HELD = .92, HOME = .56;
/** How long the whole act takes. */
export const lasts = (wind) => wind + CUT + HELD + HOME;

// Where the hand is, where the elbow points, where the fingers and the thumb point, how far the fist is closed and spread.
const POCKET = { at: [.119, .770, .026], elbow: [.93, .06, -.57], palm: [-.32, -1, -.38], thumb: [-.3, .2, 1], curl: .43, fan: 0 };
/** `slant` is how the rift lies in the picture: up and away from him, or down. Each pair or triple is coil, cut, pull. */
export const ACTS = {
    up: {
        slant: .27, turn: [-.62, .36, .56], roll: [.09, -.06, -.15], nod: [.20, -.02, -.09], look: [-.12, .34, .30], dip: [.062, .020, .038], lift: [0, .10, .26],
        coil: { at: [-.150, .880, .215], elbow: [.80, -.12, .58], palm: [-.80, -.52, .10], thumb: [.2, .5, .9], curl: 1.02, fan: 0 }, over: [.30, .900, .500],
        far: { at: [.560, 1.205, .150], elbow: [.10, -1, -.30], palm: [.90, .30, .22], thumb: [-.25, 1, .12], curl: .10, fan: .34 },
        pull: { at: [.520, 1.405, -.120], elbow: [.62, -.70, -.60], palm: [.42, .90, .02], thumb: [-.85, .30, .30], curl: 1.18, fan: .10 },
    },
    down: {
        slant: -.25, turn: [-.52, .40, .58], roll: [-.10, .05, .11], nod: [-.05, .10, .13], look: [-.14, .30, .26], dip: [.012, .050, .082], lift: [.30, .10, -.05],
        coil: { at: [-.075, 1.385, .270], elbow: [.96, .34, .20], palm: [-.70, .66, .05], thumb: [-.2, -.5, .85], curl: 1.02, fan: 0 }, over: [.42, 1.560, .430],
        far: { at: [.570, 1.060, .150], elbow: [.18, -.55, -.80], palm: [.92, -.22, .24], thumb: [.25, 1, .12], curl: .10, fan: .34 },
        pull: { at: [.505, .880, -.085], elbow: [.66, -.10, -.86], palm: [.52, -.84, .06], thumb: [.80, .42, .30], curl: 1.18, fan: .10 },
    },
};
export const KINDS = Object.keys(ACTS);

/** Where the hand is while it cuts, `u` from 0 to 1. The light it leaves behind is laid along the same line. */
export const cut = (kind, u) => bow(ACTS[kind].coil.at, ACTS[kind].over, ACTS[kind].far.at, u);

/** The act at `t` seconds. `strength` is how much of it is on him: nought at both ends, so he goes in and out of it unseen. */
export function reach(t, kind = 'up', wind = WIND.slow) {
    const act = ACTS[kind], { coil, far, pull } = act, ends = lasts(wind), open = wind + PULL;
    const wound = smooth(span(t, 0, wind * .74)), thrown = snap(span(t, wind, wind + CUT)), hauled = snap(span(t, open, open + HAUL)), back = smooth(span(t, ends - HOME, ends));
    // Out of the pocket it goes forward first, so it is clear of him before it crosses over. In the coil it still creeps back.
    const creep = Math.sin(Math.PI / 2 * span(t, wind * .6, wind)) * (1 - thrown);
    const start = bow(POCKET.at, [.215, .845, .205], coil.at, wound).map((value, i) => value + (coil.at[i] - act.over[i]) * .045 * creep);
    const reached = thrown > 0 ? mix(cut(kind, thrown), pull.at, hauled) : start;
    // After the cut the open hand drifts on, after the pull the fist settles: nobody holds still like a statue.
    const drift = Math.sin(Math.PI * span(t, wind + CUT, open)) * .012 + Math.sin(Math.PI * .5 * span(t, open + HAUL, ends - HOME)) * -.022;
    const held = reached.map((value, i) => value + drift * [1, .4, -.6][i] * (1 - back)), at = back > 0 ? bow(held, [.40, .90, .16], POCKET.at, back) : held;
    const pass = (key) => mix(mix(mix(mix(POCKET[key], coil[key], wound), far[key], thrown), pull[key], hauled), POCKET[key], back);
    const body = ([wind_, cut_, pull_]) => mix(mix(mix(0, wind_, wound), cut_, thrown), pull_, hauled) * (1 - back);
    return {
        at, elbow: pass('elbow'), palm: pass('palm'), thumb: pass('thumb'), curl: pass('curl'), fan: pass('fan'),
        turn: body(act.turn), roll: body(act.roll), nod: body(act.nod), look: body(act.look), dip: body(act.dip), lift: body(act.lift),
        strength: smooth(span(t, 0, Math.min(.14, wind * .8))) * (1 - smooth(span(t, ends - .16, ends))),
        out: t > wind * .22 && t < ends - .13,
    };
}

/* What else he does with that hand, when somebody asks him on Moves and now and then by himself. An act is a row of holds: the
 * second he is there, how he gets there, and what is different from the hold before. `spark` is when the air opens over it. */
const REST = { ...POCKET, turn: 0, roll: 0, nod: 0, look: 0, dip: 0, lift: 0 };
const line = (u) => u;
export const OWN = {
    // Two fingers on the edge of his hood, and he pulls it down over the dark in it.
    hood: { ends: 2.55, holds: [
        [.32, smooth, { at: [.265, 1.060, .345], elbow: [.92, -.30, -.10], palm: [-.05, .80, .55], thumb: [-.75, .10, .40], curl: .34, look: .06 }],
        [.68, smooth, { at: [.135, 1.555, .215], elbow: [.88, .16, .42], palm: [-.22, .26, -.94], thumb: [.94, -.24, -.16], curl: .30, fan: .10, lift: .16, nod: .04 }],
        [.84, smooth, { curl: .98, fan: 0 }],
        [1.04, snap, { at: [.128, 1.490, .235], nod: .30, look: -.05, dip: .016, roll: .02 }],
        [1.52, line, { at: [.128, 1.482, .238], nod: .27 }],
        [1.78, smooth, { at: [.225, 1.400, .335], palm: [-.10, .70, .45], thumb: [-.40, .30, .60], curl: .30, nod: .14, dip: 0, roll: 0 }],
        [2.55, smooth, REST],
    ] },
    // He holds out an open hand, closes it, and when it opens again there is a rift standing in it. Then he shuts it like a lighter.
    palm: { ends: 3.40, spark: 1.24, holds: [
        [.36, smooth, { at: [.235, 1.000, .350], elbow: [.86, -.50, -.20], palm: [.12, .35, .93], thumb: [.55, .60, -.20], curl: .30 }],
        [.76, smooth, { at: [.330, 1.150, .360], elbow: [.52, -.84, -.16], palm: [.36, .10, .93], thumb: [.92, .16, -.36], curl: .34, fan: .22, look: .34, nod: .10, turn: .10 }],
        [1.04, snap, { at: [.325, 1.125, .355], curl: 1.24, fan: 0, nod: .13 }],
        [1.16, line, { curl: 1.28 }],
        [1.32, snap, { at: [.338, 1.170, .372], curl: .14, fan: .40, nod: .03 }],
        [2.42, line, { at: [.342, 1.182, .372], curl: .20, nod: .01 }],
        [2.56, snap, { at: [.334, 1.150, .365], curl: 1.26, fan: 0, nod: .09 }],
        [2.74, line, {}],
        [3.40, smooth, REST],
    ] },
};
const blend = (a, b, u) => Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key], u)]));
function holdAt({ holds }, t) {
    let from = REST, start = 0;
    for (const [till, ease, change] of holds) {
        const to = { ...from, ...change };
        if (t < till) return blend(from, to, ease(span(t, start, till)));
        from = to;
        start = till;
    }
    return from;
}
/** An act of his own at `t` seconds. Looked at a little before and after, so he goes through a hold instead of stopping in it. */
export function own(name, t) {
    const act = OWN[name], { ends } = act, soft = Math.max(0, Math.min(.045, t, ends - t)), a = holdAt(act, Math.max(0, t - soft)), b = holdAt(act, t), c = holdAt(act, t + soft);
    return { ...blend(blend(a, c, .5), b, .4), strength: smooth(span(t, 0, .16)) * (1 - smooth(span(t, ends - .16, ends))), out: t > .12 && t < ends - .13 };
}

/** The light behind the hand: a blade that is widest where the hand is and runs out where it came from. Made once per kind,
 *  drawn for a third of a second. `man` is his figure, so it turns and walks with him. */
export function makeTrail(T, man) {
    const uniforms = { head: { value: 0 }, power: { value: 0 }, seed: { value: 0 } };
    const material = new T.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, side: T.DoubleSide,
        vertexShader: 'varying vec2 spot;\nvoid main() { spot = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 spot; uniform float head, power, seed;
            float dice(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
            float jag(float y) { float i = floor(y), f = y - i; return mix(dice(i + seed), dice(i + 1. + seed), f); }
            void main() {
                float behind = (head - spot.x) / .92;
                if (behind < 0. || behind > 1.) discard;
                float off = abs(spot.y - .5) * 2., blade = (1. - behind) * (.62 + .38 * jag(spot.x * 19. + step(.5, spot.y) * 40.));
                if (off > blade) discard;
                float core = 1. - smoothstep(.10, .62, off / max(blade, .001));
                gl_FragColor = vec4(mix(vec3(.46, .16, .98), vec3(.98, .94, 1.), core), power * (1. - behind * behind) * (.55 + .45 * core));
            }`,
    });
    const STEPS = 22, meshes = Object.fromEntries(KINDS.map((kind) => {
        const spots = [], uvs = [], index = [], here = new T.Vector3(), next = new T.Vector3(), side = new T.Vector3();
        for (let i = 0; i <= STEPS; i++) {
            const u = i / STEPS;
            here.set(...cut(kind, u));
            // It is seen from the front, so its width lies across the way it goes in that view.
            next.set(...cut(kind, Math.min(1, u + .02))).sub(side.set(...cut(kind, Math.max(0, u - .02))));
            side.set(-next.y, next.x, 0).normalize().multiplyScalar(.062);
            for (const [s, v] of [[1, 1], [-1, 0]]) { spots.push(here.x + side.x * s, here.y + side.y * s, here.z); uvs.push(u, v); }
            if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        }
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(spots, 3));
        geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
        geometry.setIndex(index);
        const mesh = new T.Mesh(geometry, material);
        mesh.visible = false;
        mesh.renderOrder = 3;
        man.add(mesh);
        return [kind, mesh];
    }));
    return {
        /** `t` seconds into an act, or null for none. */
        update(t, kind, wind, seed = 0) {
            const gone = t === null ? -1 : t - wind, on = gone >= 0 && gone < .34;
            for (const name of KINDS) meshes[name].visible = on && name === kind;
            if (!on) return;
            uniforms.head.value = snap(span(gone, 0, CUT)) + .92 * smooth(span(gone, .08, .34));
            uniforms.power.value = .95 * (1 - smooth(span(gone, .16, .34)));
            uniforms.seed.value = seed;
        },
    };
}
