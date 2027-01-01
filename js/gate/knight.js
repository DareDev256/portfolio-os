/* PiKnight: one rigid helmet, one shadow body, and what he does with them.
 * His eyes and the pi on his chest are not in his picture. The shader draws them on the place where they sit on him while he
 * stands still, so they stay sharp at any size, he can blink, and the sign always has its right shape.
 * The upper part of this file is plain numbers for one moment, so it can be looked at without a room. */
import { makeActor } from './bots.js';

const SIDES = [['Left', 1], ['Right', -1]];
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const span = (t, from, to) => clamp01((t - from) / (to - from));
const smooth = (u) => u * u * (3 - 2 * u);
/** Fast out of the hold, slow into the next one. */
const snap = (u) => 1 - (1 - u) ** 3;
/** Up in `rise`, kept, and down again by `to`. */
const swell = (t, from, rise, fall, to) => smooth(span(t, from, from + rise)) * (1 - smooth(span(t, fall, to)));
/** A number between nought and one that belongs to `n` and never changes. */
const chance = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** The pi, as pen strokes: the bar with its hook, the left leg, the right leg with its foot. Each is a bow of three points and how
 *  thick the pen is at both ends, in parts of his height, from the middle of the sign. */
export const PI = {
    at: [.002, .397], strokes: [
        [[-.049, .015], [-.043, .032], [-.026, .032], .0034, .0068], [[-.026, .032], [.010, .031], [.048, .033], .0068, .0072],
        [[-.015, .030], [-.014, -.010], [-.030, -.037], .0052, .0080], [[.017, .030], [.013, -.002], [.014, -.020], .0052, .0074], [[.014, -.020], [.016, -.041], [.039, -.029], .0074, .0036],
    ],
};
/** The bows as short straight pieces, for the shader: from, to, and the pen at both. */
export const lines = (strokes, pieces = 4) => strokes.flatMap(([a, b, c, thin, thick]) => Array.from({ length: pieces }, (_, i) => {
    const at = (u) => [0, 1].map((k) => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * b[k] + u * u * c[k]), [from, to] = [i / pieces, (i + 1) / pieces];
    return [at(from), at(to), thin + (thick - thin) * from, thin + (thick - thin) * to];
}));
/** One of his eyes, the other is its mirror: where it is, how it slants, half its length, and how far it opens up and down. */
export const EYE = { at: [.0555, .5475], slant: .56, half: .0365, up: .0105, down: .0155 };

/** How far his eyes are open: a blink every three to six seconds, now and then two in a row. */
export function lids(t) {
    const beat = Math.floor(t / 4.4), shut = beat * 4.4 + .3 + chance(beat) * 3.3, close = (from) => 1 - smooth(span(t, from, from + .055)) + smooth(span(t, from + .085, from + .19));
    return Math.min(close(shut), chance(beat + .5) > .72 ? close(shut + .27) : 1);
}

/** What his hands do on the keys: a burst, one firm last key, and a look at what he wrote. */
export function typing(t) {
    const turn = Math.floor(t / 4.6), at = t - turn * 4.6, ends = 2.5 + chance(turn) * 1.1, busy = smooth(span(at, 0, .16)) * (1 - smooth(span(at, ends - .12, ends)));
    const key = (speed, phase) => (.5 + .5 * Math.sin(t * speed + phase)) ** 4 * busy, last = Math.sin(Math.PI * span(at, ends + .10, ends + .34));
    return { left: key(19, 0), right: Math.max(key(23, 2.1), last), last, lift: swell(at, ends - .02, .10, ends + .14, ends + .22), rest: swell(at, ends + .36, .22, 4.38, 4.6) };
}

/** His moves. Each gives, for `t` seconds: how much of which pose, how his trunk and head turn, how far he sinks, how wide his eyes are and how bright his sign. */
export const MOVES = {
    // His fist goes to the sign on his chest and it flares; then the hand opens to you.
    salute: { ends: 2.35, at(t) {
        const coil = swell(t, 0, .20, .20, .30), fist = snap(span(t, .22, .36)) * (1 - smooth(span(t, 1.02, 1.34))), offer = swell(t, 1.02, .34, 1.86, 2.35), hit = Math.exp(-Math.max(0, t - .34) * 3.2) * (t > .34);
        return { poses: { wide: coil * .55, fist, offer }, spine: [coil * -.08 + fist * .07 - offer * .05, coil * -.14 + fist * .12 - offer * .20, 0], look: [fist * .06 - offer * .10, coil * -.10 + swell(t, .46, .20, .72, 1.0) * .30 - offer * .06, offer * .10], drop: coil * .006 - Math.sin(Math.PI * span(t, .30, .62)) * .018, open: 1 - swell(t, .44, .16, .80, 1.04) * .82 + offer * .16, core: hit * 1.9 + offer * .45 };
    } },
    // The wall is cut open behind him: he starts, ducks behind his arms, holds against the wind of it, and gets up again.
    guard: { ends: 1.75, at(t) {
        const start = snap(span(t, 0, .11)) * (1 - smooth(span(t, .16, .30))), guard = snap(span(t, .13, .30)) * (1 - smooth(span(t, .98, 1.40))), up = swell(t, 1.12, .22, 1.40, 1.75), shake = Math.sin(t * 61) * .012 * guard * (1 - span(t, .3, .95));
        return { poses: { guard }, spine: [-start * .10 + guard * .20 - up * .04, shake, guard * .05], look: [shake * 2, -start * .22 + guard * .10 - up * .08, 0], drop: start * .010 - guard * .052, open: 1 + start * .55 + guard * -.42, core: start * .4 + guard * .9 };
    } },
    // One fist goes up.
    cheer: { ends: 1.55, at(t) {
        const coil = swell(t, 0, .20, .20, .28), up = snap(span(t, .21, .36)) * (1 - smooth(span(t, .98, 1.40))), air = Math.sin(Math.PI * span(t, .23, .55));
        return { poses: { coil, up }, spine: [coil * .16 - up * .09, coil * -.22 + up * .20, up * -.06], look: [up * -.12, coil * .16 - up * .16, up * -.05], drop: coil * -.034 - Math.sin(Math.PI * span(t, .53, .82)) * .024, hop: air * .075, open: 1 - swell(t, .34, .12, .86, 1.10) * .55, core: up * 1.1 };
    } },
    // A long stretch when nobody wants anything from him.
    stretch: { ends: 3.3, at(t) {
        const reach = smooth(span(t, .10, .85)) * (1 - snap(span(t, 1.95, 2.35))), slump = swell(t, 2.0, .26, 2.42, 2.95), roll = Math.sin(span(t, .7, 2.0) * Math.PI * 2);
        return { poses: { high: reach, slump }, spine: [reach * -.15 + slump * .15, roll * .10 * reach, roll * .07 * reach], look: [roll * .16, reach * -.20 + slump * .16, roll * .20], drop: reach * .012 - slump * .018, open: 1 - swell(t, .35, .35, 1.80, 2.12) * .9, core: -.25 * reach };
    } },
};
/** What he makes of the wall being cut open. The first time it scares him, later he only cheers now and then. */
export const answer = (count) => count === 0 ? 'guard' : count % 4 === 2 ? 'cheer' : count % 4 === 0 ? 'guard' : null;

// Where his hands are in each pose, in parts of his height: out to the side, up, forward. Then where the elbow points.
export const POSES = {
    type: { both: [[.092, .356, .150], [1, -.7, -.5]] },
    fist: { Right: [[.010, .400, .120], [1, -.35, .15]], Left: [[.135, .300, .010], [1, 0, -.5]] },
    wide: { Right: [[.225, .400, .050], [.4, -.4, -1]], Left: [[.140, .300, .020], [1, 0, -.5]] },
    offer: { Right: [[.190, .385, .125], [.4, -1, -.3]], Left: [[.128, .296, .010], [1, 0, -.5]] },
    guard: { Left: [[.012, .452, .172], [1, -.35, .1]], Right: [[.050, .398, .182], [1, -.45, .1]] },
    coil: { Right: [[.115, .335, -.030], [.5, .1, -1]], Left: [[.110, .345, .105], [1, -.4, -.3]] },
    up: { Right: [[.176, .600, .040], [1, -.4, -.2]], Left: [[.120, .320, .070], [1, -.2, -.6]] },
    high: { both: [[.205, .560, .010], [.6, -1, -.3]] },
    slump: { both: [[.095, .282, .070], [1, 0, -.3]] },
    // Waiting he has his fists on his hips, so nothing covers the sign.
    wait: { both: [[.070, .300, .040], [1, .10, -.12]] },
};

/** A figure from the file, with the site's own ink and light on it, `height` tall with its horns. */
export function makeKnight(T, object, height, style) {
    const actor = makeActor(T, object, height), face = { gateOpen: { value: 1 }, gateGlance: { value: new T.Vector2() }, gateCore: { value: 1 }, gateSign: { value: 1 } };
    const n = (value) => value.toFixed(5), pair = (p) => `vec2(${n(p[0])}, ${n(p[1])})`;
    for (const mesh of actor.skins.slice()) {
        const { ink } = style(mesh, { scale: mesh.getWorldScale(new T.Vector3()).x, rim: .76, emission: .44, thin: true });
        for (const material of [mesh.material, ink]) {
            const before = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material), own = material === mesh.material;
            material.onBeforeCompile = (shader, renderer) => {
                before(shader, renderer);
                Object.assign(shader.uniforms, face);
                shader.vertexShader = 'varying vec4 gateKnight;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
                    #include <begin_vertex>
                    gateKnight = vec4(position, normal.z);
                `);
                // His feet stand in the dark of the floor.
                shader.fragmentShader = 'varying vec4 gateKnight;\n' + shader.fragmentShader.replace('#include <dithering_fragment>', `
                    gl_FragColor.rgb *= mix(.72, 1., smoothstep(.014, .22, gateKnight.y));
                `);
                if (!own) return;
                shader.fragmentShader = `
                    uniform float gateOpen, gateCore, gateSign; uniform vec2 gateGlance;
                    float gateStroke(vec2 p, vec2 a, vec2 b, float r, float s) { vec2 q = p - a, w = b - a; float h = clamp(dot(q, w) / dot(w, w), 0., 1.); return length(q - w * h) - mix(r, s, h); }
                    float gatePi(vec2 p) { float d = 1.; ${lines(PI.strokes).map(([a, b, r, s]) => `d = min(d, gateStroke(p, ${pair(a)}, ${pair(b)}, ${n(r)}, ${n(s)}));`).join(' ')} return d; }
                    float gateEye(vec2 p) {
                        p.x = abs(p.x); p -= ${pair(EYE.at)}; p = vec2(p.x * ${n(Math.cos(EYE.slant))} + p.y * ${n(Math.sin(EYE.slant))}, p.y * ${n(Math.cos(EYE.slant))} - p.x * ${n(Math.sin(EYE.slant))});
                        float s = p.x / ${n(EYE.half)}, k = 1. - s * s, up = ${n(EYE.up)} * gateOpen, down = ${n(EYE.down)} * gateOpen;
                        return max(p.y - up * k, -down * k - p.y) / sqrt(1. + pow(2. * max(up, down) * s / ${n(EYE.half)}, 2.));
                    }\n` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
                    #include <emissivemap_fragment>
                    // One dot of the screen, measured on him. It has to be taken before any branch.
                    float gateDot = length(fwidth(gateKnight.xy)) * .55;
                    if (gateKnight.w > .05) {
                        // Everything dark is him, everything lighter is his helmet: his eyes shine in the dark and only glow on the metal.
                        float gateDark = 1. - smoothstep(.05, .12, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))), gateFront = smoothstep(.05, .35, gateKnight.w);
                        if (gateKnight.y > .47 && gateKnight.y < .68) {
                            float d = gateEye(gateKnight.xy - gateGlance);
                            totalEmissiveRadiance += vec3(.40, .11, 1.) * exp(-max(d, 0.) * 74.) * smoothstep(0., .35, gateOpen) * gateFront * mix(.30, .95, gateDark);
                            totalEmissiveRadiance += vec3(1.) * (1. - smoothstep(-gateDot, gateDot, d)) * gateDark;
                        } else if (gateKnight.y < .47 && gateKnight.y > .30) {
                            float d = gatePi(gateKnight.xy - ${pair(PI.at)});
                            totalEmissiveRadiance += (vec3(.50, .23, 1.) * (1. - smoothstep(-gateDot, gateDot, d)) * (.55 + .45 * gateCore) + vec3(.30, .08, .78) * exp(-max(d, 0.) * 62.) * .52 * gateCore) * gateFront * gateSign;
                        }
                    }
                `);
            };
            material.customProgramCacheKey = () => `${key()}-gate-knight-${own}`;
        }
    }
    for (const [name, hands] of Object.entries(POSES)) actor.learn(name, ({ limb, v }) => {
        for (const [side, sign] of SIDES) {
            const [[x, y, z], [a, b, c]] = hands[side] ?? hands.both;
            limb(side, v(sign * x * height, y * height, z * height), v(sign * a, b, c));
        }
    });

    let move = null, idle = 0, cuts = 0;
    const lift = object.position.y;
    /** Start one of his moves. One that is under way is finished first, unless `now`. */
    function ask(name, now = false) {
        if (!MOVES[name] || (move && !now)) return false;
        move = { name, t: 0 };
        idle = 0;
        return true;
    }
    /** The wall is being cut open. */
    const startle = () => { const name = answer(cuts++); return name ? ask(name) : false; };
    /** One frame. `work` is how much of him is at his keys, `wait` how much of him stands and waits, `gaze` where he looks. Gives back what the keys do. */
    function update(dt, { time = 0, work = 0, wait = 0, gaze = 0, up = 0, reduce = false, body = true } = {}) {
        const keys = reduce ? { left: 0, right: 0, last: 0, lift: 0, rest: 0 } : typing(time);
        if (move && (move.t += dt) >= MOVES[move.name].ends) move = null;
        if (!reduce && !move && work > .9 && (idle += dt) > 34) ask('stretch');
        const act = !reduce && move ? MOVES[move.name].at(move.t) : null, busy = act ? Math.min(1, Object.values(act.poses).reduce((sum, value) => sum + value, 0)) : 0;
        if (body) {
            actor.begin();
            if (!reduce) actor.stand(time, 1.3, .9);
            for (const [side, sign] of SIDES) actor.turn(`${side}Arm`, 0, 0, sign * .04 * (1 - work) * (1 - wait));
            actor.blend('type', work);
            actor.blend('wait', wait * (1 - work));
            const still = work * (1 - busy);
            actor.turn('LeftForeArm', keys.left * .13 * still);
            actor.turn('RightForeArm', (keys.right * .13 + keys.last * .10 - keys.lift * .30) * still);
            actor.turn('Spine1', (.07 - keys.rest * .10 + keys.last * .03) * still, (keys.left - keys.right) * .025 * still);
            if (act) {
                for (const [name, weight] of Object.entries(act.poses)) actor.blend(name, weight);
                actor.turn('Spine', act.spine[0] * .5, act.spine[1] * .5, act.spine[2] * .5);
                actor.turn('Spine2', act.spine[0] * .5, act.spine[1] * .5, act.spine[2] * .5);
            }
            // Between two bursts he looks up at what he wrote, and at you.
            const lookUp = Math.max(keys.rest, 1 - work), calm = act ? .35 : 1;
            actor.look(gaze * (.25 + .75 * lookUp) * calm + (act?.look[0] ?? 0), (work * .20 * (1 - keys.rest) + up * lookUp) * calm + keys.last * .05 * still + (act?.look[1] ?? 0), (reduce ? 0 : Math.sin(time * 1.3) * .03) + (act?.look[2] ?? 0));
            // When he sinks, his knees give and his feet stay where they are.
            const sink = Math.max(0, -(act?.drop ?? 0)), bend = Math.sqrt(sink * 7.2);
            if (sink > .001) for (const [side] of SIDES) { actor.turn(`${side}UpLeg`, -bend * .62); actor.turn(`${side}Leg`, bend * 1.18); actor.turn(`${side}Foot`, -bend * .56); }
            if (act?.drop) actor.drop(act.drop);
            object.position.y = lift + (act?.hop ?? 0) * height;
        }
        face.gateOpen.value = Math.max(.03, (reduce ? 1 : lids(time)) * (act?.open ?? 1));
        face.gateGlance.value.set(Math.max(-.008, Math.min(.008, gaze * .012)), Math.max(-.004, Math.min(.004, -up * .012 + work * -.0022)));
        face.gateCore.value = Math.max(.2, (reduce ? 1 : .92 + .12 * Math.sin(time * 1.9) + (keys.left + keys.right) * .10 * work + keys.last * .7 * work) + (act?.core ?? 0));
        return keys;
    }
    return Object.assign(actor, { face, ask, startle, update, get move() { return move?.name ?? null; } });
}
