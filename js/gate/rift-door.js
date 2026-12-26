/* The way into Passion's world. In Free look a crack of light stands in the front room. Somebody touches it, and he walks
 * over, one hand in his pocket and the other one ready, gets his fingers into it and rips it open. Then the camera goes through.
 * (James, 26 December: "the character walks over, holds his arm as he's walking, one hand still in pocket, and his arm rips
 * the rift open".) The story is plain numbers, so it can be looked at without a room. js/gate/scene.js plays it. */

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const span = (t, from, to) => clamp01((t - from) / (to - from));
const smooth = (u) => u * u * (3 - 2 * u);
const mix = (a, b, t) => (Array.isArray(a) ? a.map((value, i) => value + (b[i] - value) * t) : a + (b - a) * t);
/** It gives all at once, goes a little too far, and comes to rest. */
const snap = (u) => { const k = clamp01(u) - 1; return 1 + 2.3 * k ** 3 + 1.3 * k * k; };

/** Seconds, from the moment he stands before it: his hand goes in, he strains, it gives, it stands open, the camera goes through. */
export const GRIP = .46, STRAIN = .62, GIVES = .30, STANDS = .62, THROUGH = .95;
export const RIPPED = GRIP + STRAIN, OVER = RIPPED + GIVES + STANDS + THROUGH;

/** Where everything is `t` seconds in: `grip` and `pull` move his hand, `gape` is how wide it stands, `through` the camera. */
export function story(t) {
    const strain = smooth(span(t, GRIP, RIPPED)), give = snap(span(t, RIPPED, RIPPED + GIVES));
    return {
        grip: smooth(span(t, 0, GRIP)),
        strain: strain * (1 - span(t, RIPPED, RIPPED + .12)),
        pull: t < RIPPED ? strain * .16 : .16 + .84 * snap(span(t, RIPPED, RIPPED + GIVES * .8)),
        // Before it gives it only bulges.
        gape: t < RIPPED ? strain * .10 : .10 + .90 * give,
        flash: t < RIPPED ? strain * .25 : 1 - smooth(span(t, RIPPED + .05, RIPPED + .75)),
        through: span(t, OVER - THROUGH, OVER) ** 2.4,
        over: t >= OVER,
    };
}

// His left hand, in metres of his own build. While he walks it is up in front of him, open, like somebody who feels for a door.
const READY = { at: [.13, 1.17, .43], elbow: [.72, -.62, -.30], palm: [.06, .78, .62], thumb: [-.96, .22, .10], curl: .62, fan: .34 };
const BODY = { turn: 0, roll: 0, nod: 0, look: 0, dip: 0, lift: 0 };
// His fingers go into the light, close to him, and he winds a little away from it.
const HOLDS = { elbow: [.30, -.90, -.32], palm: [.66, .12, -.74], thumb: [.06, .98, .14], curl: .40, fan: .12, turn: -.20, roll: .05, nod: .05, look: .34, dip: .030, lift: .04 };
// Then he throws it open to the side with his whole back in it, and stands there with his hand held out to what is behind it.
const THROWS = { at: [.555, 1.315, .150], elbow: [.10, -1, -.30], palm: [.86, .42, .28], thumb: [-.30, .92, .26], curl: .08, fan: .36, turn: .36, roll: -.12, nod: -.06, look: .58, dip: .034, lift: .20 };

/** His hand on the way there, `strength` from nought at his first step. */
export const ready = (strength) => ({ ...READY, ...BODY, look: .10, strength, out: strength > .22 });
/** His hand at the crack. `edge` is where the crack is, from where he stands. */
export function hand(t, edge) {
    const { grip, pull, strain } = story(t), shake = strain * .012 * Math.sin(t * 71);
    const bow = Math.sin(Math.PI * pull) * .07;
    const at = mix(mix(READY.at, edge, grip), THROWS.at, pull).map((value, i) => value + shake * [1, .6, -.4][i] + bow * [0, -.3, 1][i]);
    const pass = (key) => mix(mix(READY[key] ?? BODY[key], HOLDS[key], grip), THROWS[key], pull);
    return { at, ...Object.fromEntries(['elbow', 'palm', 'thumb', 'curl', 'fan', 'turn', 'roll', 'nod', 'look', 'dip', 'lift'].map((key) => [key, pass(key)])), strength: 1, out: true };
}

const TEETH = `
    float dice(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
    float jag(float y, float s) { float i = floor(y), f = y - i; return mix(dice(i + s), dice(i + 1. + s), f); }
    float bent(float y) { return (jag(y * 3.4 + 40., 7.) - .5) * .20 + (jag(y * 11. + 40., 9.) - .5) * .05 + .10 * y; }`;

/** Half its height, in his build: it starts at the floor and ends well over his head. */
export const HALF = 1.20;
/** The crack itself: one sheet that stands in the room. `picture` is what lies behind it. */
export function makeDoor(T, load) {
    const uniforms = {
        behind: { value: null }, has: { value: 0 }, gape: { value: 0 }, show: { value: 0 }, clock: { value: 0 }, through: { value: 0 }, flash: { value: 0 }, near: { value: 0 },
        half_: { value: new T.Vector2(1.5, 1.45) }, view: { value: new T.Vector2(1, 1) }, middle: { value: new T.Vector2() }, shape: { value: 1.6 },
    };
    const material = new T.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false, side: T.DoubleSide,
        vertexShader: `uniform vec2 half_; varying vec2 on; varying vec3 here;
            void main() { on = position.xy * half_; vec4 at = modelMatrix * vec4(on, 0., 1.); here = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
        fragmentShader: `uniform sampler2D behind; uniform float has, gape, show, clock, through, flash, near, shape; uniform vec2 half_, view, middle;
            varying vec2 on; varying vec3 here;
            ${TEETH}
            void main() {
                float again = floor(clock * 12.), y = on.y, up = clamp(y / (half_.y * .94) * .5 + .5, 0., 1.);
                // Pointed at both ends and widest where his hand is.
                float full = pow(max(sin(3.14159 * pow(up, .92)), 0.), .62) * step(abs(y), half_.y * .94);
                // It leans and bends, and it is right where he reaches for it.
                float mid = bent(y) - bent(.09);
                float breath = 1. + .35 * sin(clock * 2.1 + y * 3.) + 1.4 * near;
                float slim = (.004 + .007 * jag(y * 17. + clock * 1.4, 21.)) * breath * full;
                // It opens away from him: his side of it moves less, because he holds it.
                float left = mid - slim - gape * full * (.30 + .10 * jag(y * 6. + 70., 11.) + .035 * jag(y * 25. + 90., again + 3.));
                float right = mid + slim + gape * full * (.84 + .20 * jag(y * 5. + 70., 23.) + .05 * jag(y * 23. + 90., again + 5.));
                float d = min(on.x - left, right - on.x), fine = fwidth(on.x) * 1.2;
                vec3 violet = vec3(.50, .20, .98), pink = vec3(1., .37, .70);
                // Outside: the light that comes through, and the air that bends round it.
                float halo = exp(-max(-d, 0.) * mix(15., 5.5, clamp(gape * 1.4 + flash, 0., 1.))) * full;
                float power = halo * (.34 + .16 * sin(clock * 3.7 + y * 2.) * (1. - gape) + .9 * flash + .30 * near);
                // Fine cracks run out of it while it is shut, and they are what gives first.
                float vein = 1.;
                for (int i = 0; i < 5; i++) {
                    float n = float(i), y0 = (dice(n + 31.) - .5) * 1.5 * half_.y, hand = dice(n + 41.) < .5 ? -1. : 1.;
                    vec2 from = vec2(mid, y0), way = vec2(hand * (.10 + .22 * dice(n + 51.)), .10 + .24 * dice(n + 61.)) * (.5 + 1.6 * gape + .8 * flash), p = on - from;
                    float s = clamp(dot(p, way) / dot(way, way), 0., 1.);
                    vein = min(vein, length(p - way * s + vec2(way.y, -way.x) * .10 * sin(s * 19.)) + s * .004);
                }
                float crack = (1. - smoothstep(fine * .4, fine * 1.3, vein)) * full * (.28 + .5 * near + flash);
                float open = smoothstep(-fine, fine, d);
                // Where the line of sight meets what lies behind, and at the end the picture as the page will show it.
                vec3 way = normalize(here - cameraPosition);
                vec2 far = (here.xy + way.xy / max(-way.z, .2) * 4.2 - middle) / vec2(6.4, 4.) + .5;
                vec2 page = (gl_FragCoord.xy / view - .5) * (view.x / view.y > shape ? vec2(1., shape * view.y / view.x) : vec2(view.x / view.y / shape, 1.)) + .5;
                vec3 there = mix(mix(vec3(.10, .04, .22), vec3(.42, .12, .40), up), texture2D(behind, clamp(mix(far, page, smoothstep(.35, 1., through)), .002, .998)).rgb, has);
                // While it is only a line it is light and nothing else.
                vec3 inside = mix(mix(vec3(1.), pink, .25), there, smoothstep(.05, .34, gape));
                // The edge has a thickness, and the light of the other side lies on it.
                float lip = 1. - smoothstep(.012, .060, d), line = 1. - smoothstep(.004, .004 + fine * 1.6, d);
                inside = mix(inside, inside * .30 + violet * .22, lip * smoothstep(.12, .5, gape) * (1. - through));
                inside = mix(inside, mix(vec3(1.), pink, .30), line * (1. - through));
                inside += (mix(vec3(1.), pink, .35) - inside) * flash * flash * .62 * smoothstep(.1, .5, gape);
                vec3 color = mix(mix(violet, pink, .5 + .5 * sin(y * 3. + clock)), vec3(1.), crack * .7);
                float all = max(open, max(power, crack)) * show;
                if (all < .004) discard;
                gl_FragColor = vec4(mix(color, inside, open), all);
            }`,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    let asked = null;
    return {
        mesh, uniforms,
        /** What lies behind it is fetched when somebody is in Free look, and not for everybody. */
        fetch() {
            return asked ??= load().then((picture) => {
                uniforms.behind.value = picture;
                uniforms.shape.value = picture.image.width / picture.image.height;
                uniforms.has.value = 1;
            }).catch((error) => console.warn('No picture behind the rift', error));
        },
        /** `x`, `y` and `z` are the middle of it, `k` its size. */
        place(x, y, z, k) {
            mesh.position.set(x, y, z);
            uniforms.half_.value.set(1.55 * k, HALF * k);
            uniforms.middle.value.set(x, y);
        },
        set({ show, gape = 0, through = 0, flash = 0, near = 0, time, width, height }) {
            mesh.visible = show > .004;
            uniforms.show.value = show; uniforms.gape.value = gape; uniforms.through.value = through; uniforms.flash.value = flash; uniforms.near.value = near;
            uniforms.clock.value = time % 1000;
            uniforms.view.value.set(width, height);
        },
    };
}
