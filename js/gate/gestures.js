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
