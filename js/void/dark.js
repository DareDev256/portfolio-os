/* About once an hour the light goes out. It is the same moment for everybody who is here, wherever they are, and no page says when.
 * Then there are eyes: first of those one knows, then of those one did not know were there. They look at whoever is looking, and shut when
 * somebody reaches for them. He opens his last, and they all look at him. */
export const TIMES = { out: .62, known: 1.5, others: 4.6, all: 7.8, his: 8.3, turn: 8.9, shut: 10.5, alone: 11.7, light: 12.2, end: 13.2 }, MANY = 96, GRACE = 90;
/** The second of an hour (counted from 1970) in which it happens: never the same, and the same for everybody. */
export const moment = (hour) => { const x = Math.sin(hour * 12.9898 + 4.1) * 43758.5453; return 120 + Math.floor((x - Math.floor(x)) * 3360); };
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
/** How dark it is: it fails once, comes back, and goes. */
export function gloom(t) {
    const { out, light, end } = TIMES;
    if (t < 0 || t >= end) return 0;
    if (t < out) return .85 * smooth(t / .07) * (1 - smooth((t - .14) / .12)) + .25 * smooth((t - .3) / .2);
    return t < light ? .25 + .75 * smooth((t - out) / .06) : 1 - smooth((t - light) / (end - light));
}
/** What their eyes are like: the slant, half the length, how far they open up and down, and whether there is a pupil. */
const KINDS = { other: [.10, .30, .17, .15, 1], rogue: [.36, .32, .05, .17, 0], knight: [.56, .30, .09, .13, 0], bot: [0, .25, .25, .25, 0], ninja: [.12, .27, .05, .14, 1], him: [.30, .40, .03, .085, 0] };
const TINTS = { other: [.66, .42, 1], rogue: [1, .62, 1], knight: [.94, .88, 1], bot: [.80, .36, 1], ninja: [.86, .87, .95], him: [1, .97, 1] };

export function makeDark(T, { light = () => {}, chance = Math.random } = {}) {
    const scene = new T.Scene(), camera = new T.OrthographicCamera(-1, 1, 1, -1, -1, 1), MOST = MANY + 8;
    const night = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); night.frustumCulled = false; night.renderOrder = 0;
    const shape = new T.InstancedBufferGeometry(), put = {}; shape.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); shape.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [name, n] of [['spot', 4], ['form', 4], ['gaze', 3], ['tint', 3]]) shape.setAttribute(name, put[name] = new T.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(T.DynamicDrawUsage));
    const ar = { value: 1 }, eyes = new T.Mesh(shape, new T.ShaderMaterial({
        transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ar },
        vertexShader: `uniform float ar; attribute vec4 spot, form; attribute vec3 gaze, tint; varying vec2 p; varying vec4 f; varying vec3 g, c; varying float open;
            void main() { p = position.xy * vec2(1.35, .9); f = form; g = gaze; c = tint; open = spot.w; gl_Position = vec4(spot.xy + p * spot.z * vec2(1. / ar, 1.), 0., 1.); }`,
        fragmentShader: `varying vec2 p; varying vec4 f; varying vec3 g, c; varying float open;
            void main() {
                float s = p.x < 0. ? -1. : 1.; vec2 q = vec2(abs(p.x) - .5, p.y), o = vec2(s * g.x, g.y) * .09;
                float a = cos(f.x), b = sin(f.x); q = vec2(q.x * a + q.y * b, q.y * a - q.x * b); q -= o * .5;
                float k = q.x / f.y, lid = 1. - k * k, d = max(q.y - f.z * open * lid, -f.w * open * lid - q.y) / sqrt(1. + pow(2. * max(f.z, f.w) * open * k / f.y, 2.)), dot_ = fwidth(p.y);
                float in_ = (1. - smoothstep(-dot_, dot_, d)) * smoothstep(.02, .12, open);
                float iris = length(q - o) / .15, hole = g.z * (1. - smoothstep(.36, .46, iris));
                float glow = exp(-max(d, 0.) * 13.) * .42 * smoothstep(0., .6, open) * smoothstep(.9, .55, abs(p.y)) * smoothstep(1.35, 1.05, abs(p.x));
                vec3 body = mix(vec3(1.), c, clamp(iris * .55 * (.35 + g.z), 0., 1.)) * (1. - hole);
                gl_FragColor = vec4(body * in_ + vec3(.42, .12, 1.) * glow * (1. - in_), 1.);
            }` }));
    eyes.frustumCulled = false; eyes.renderOrder = 1; scene.add(night, eyes);
    let t = 99, lit = true, others = [], shown = 0;
    /** Strangers, each with room round them. They are small far away and there are many; a few are close. */
    function fill(known, aspect) {
        others = [];
        for (let n = 0; n < 900 && others.length < MANY * (aspect > .9 ? 1 : .6); n++) {
            const size = .034 + .15 * chance() ** 3, one = { x: (chance() * 2 - 1) * (1 - size / aspect), y: chance() * 1.88 - .94, size, kind: 'other', seed: chance() * 50, shy: 0 };
            if ([...known, ...others].every((it) => Math.hypot((it.x - one.x) * aspect / 1.5, (it.y - one.y) * 1.5) > (it.size + size) * (it.kind === 'him' ? 1.5 : 1.15))) others.push(one);
        }
        others.forEach((one, i) => { one.at = TIMES.others + (TIMES.all - TIMES.others) * (1 - (1 - i / others.length) ** 1.9) + chance() * .15; });
    }
    const slot = (i, { x, y, size, kind }, open, look) => { const [slant, half, top, low, pupil] = KINDS[kind]; put.spot.setXYZW(i, x, y, size, open); put.form.setXYZW(i, slant, half, top, low); put.gaze.setXYZ(i, ...look, pupil); put.tint.setXYZ(i, ...TINTS[kind]); };
    return {
        get on() { return t < TIMES.end; },
        /** The light is off, or about to be. */
        get out() { return t < TIMES.light; },
        get shown() { return shown; }, get time() { return t; },
        begin() { if (this.on) return false; t = 0; lit = false; others = []; return true; },
        /** Somebody wants the page back: the light comes on. */
        stop() { if (t < TIMES.light) t = TIMES.light; },
        /** `known` are those who live here, `him` last: [{ x, y, size, kind }] on the page. `eye` is the finger or the mouse. */
        update(dt, { known, eye = null, aspect = 1 }) {
            if (!this.on) return;
            t += dt; ar.value = aspect; shown = 0;
            if (!lit && t >= TIMES.light) { lit = true; light(); }
            if (!this.on) return;
            if (!others.length && t > TIMES.known) fill(known(), aspect);
            const all = t > TIMES.known - .2 && t < TIMES.light ? known() : [], him = all.find(({ kind }) => kind === 'him'), turned = him ? smooth((t - TIMES.turn) / .18) : 0;
            const see = (one) => { const to = (at) => { const x = (at[0] - one.x) * aspect, y = at[1] - one.y, long = Math.hypot(x, y) || 1, k = Math.min(1, long * 2.2) / long; return [x * k, y * k]; }, a = eye ? to(eye) : [0, 0], b = him ? to([him.x, him.y]) : a; return [a[0] + (b[0] - a[0]) * turned, a[1] + (b[1] - a[1]) * turned]; };
            const blink = (seed) => { const at = (t * .9 + seed) % 3.7; return at < .16 ? Math.abs(at / .08 - 1) : 1; }, show = (one, open, look) => { if (open > .02) slot(shown++, one, open, look); };
            let nth = 0;
            for (const one of all) {
                if (one === him) show(one, smooth((t - TIMES.his) / .5) * (1 - smooth((t - TIMES.alone) / .09)), eye ? see({ ...one }).map((v) => v * (1 - turned)) : [0, 0]);
                else show(one, smooth((t - TIMES.known - nth * .42) / .16) * (1 - smooth((t - TIMES.shut) / .07)) * blink(nth++ * 1.3 + .9), see(one));
            }
            if (all.length) for (const one of others) {
                const near = eye && !turned && Math.hypot((eye[0] - one.x) * aspect, eye[1] - one.y) < .17 + one.size; one.shy = near ? Math.min(1, one.shy + dt * 11) : Math.max(0, one.shy - dt * 1.6);
                show(one, smooth((t - one.at) / .14) * (1 - smooth((t - TIMES.shut) / .07)) * blink(one.seed) * (1 - smooth(one.shy)), see(one));
            }
            shape.instanceCount = shown; for (const name in put) put[name].needsUpdate = true;
        },
        draw(renderer) { if (!this.on) return; night.material.opacity = gloom(t); eyes.visible = shown > 0; renderer.clearDepth(); renderer.render(scene, camera); },
        compile: (renderer) => { shape.instanceCount = 1; eyes.visible = true; return renderer.compileAsync(scene, camera); },
    };
}
