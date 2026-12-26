/* He tears the room open when he walks. Every foot that comes down rips a slit in the air at his back and one in the floor
 * under it. Through both you see the other side: the film on the wall, turned round and in its opposite colours, so a slit is
 * bright in a dark picture and dark in a bright one. Then they close. He comes into the room through a large one.
 * Cost: a handful of small sheets in one draw, and nothing at all while he stands. */
import { GLIMPSE } from './wall.js';

/** A foot comes down every half stride. See walk() in models.js. */
export const STEP = .56;
export const footfalls = (before, after) => Math.floor(after / STEP) - Math.floor(before / STEP);

const AIR = 0, FLOOR = 1, PIECE = 2, MOST = 40;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const out = (u) => 1 - (1 - clamp01(u)) ** 4;
const inOut = (u) => { const k = clamp01(u); return k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; };

/** The colour across from a light: blue for a yellow room, orange for a cyan one. A light with no colour gives white. */
export function across(light) {
    const high = Math.max(...light), low = Math.min(...light);
    if (high - low < .001) return [1.1, 1.1, 1.1];
    const strong = Math.min(1, (high - low) / high * 1.15);
    return light.map((value) => 1.1 + ((high - value) / (high - low) * 1.05 + .14 - 1.1) * strong);
}

/** How a rip stands at an age: how far it has run from his foot and how wide it gapes, each 0 to 1. It opens at once and
 *  takes its time to close. */
export function rip(age, life) {
    if (age < 0 || age >= life) return { run: 0, gape: 0 };
    return { run: out(age / .18), gape: out((age - .02) / .20) * (1 - inOut((age - life * .36) / (life * .64))) };
}

const VERTEX = `
    attribute vec4 rent;
    attribute vec2 span;
    varying vec2 on; varying vec3 here; varying vec4 one; varying vec2 half_;
    void main() {
        on = position.xy; one = rent; half_ = span;
        vec4 at = instanceMatrix * vec4(position.xy * span, 0., 1.);
        here = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
    }`;
const FRAGMENT = `${GLIMPSE}
    uniform vec4 wall; uniform vec3 tint; uniform float ground, clock, day;
    varying vec2 on; varying vec3 here; varying vec4 one; varying vec2 half_;
    float thread(vec2 p, vec2 a, vec2 b) { vec2 e = b - a; return length(p - a - e * clamp(dot(p - a, e) / max(dot(e, e), 1e-6), 0., 1.)); }
    // Where this line of sight meets the wall, as a fraction of the picture.
    vec2 behind() {
        vec3 way = normalize(here - cameraPosition);
        vec2 off = cameraPosition.xz - vec2(wall.x, wall.y + wall.z);
        float a = dot(way.xz, way.xz), b = dot(off, way.xz), c = dot(off, off) - wall.z * wall.z;
        vec3 hit = cameraPosition + way * (-b + sqrt(max(b * b - a * c, 0.))) / a;
        return vec2(atan(hit.x - wall.x, wall.y + wall.z - hit.z) * wall.z / size.x + .5, (hit.y - ground - wall.w) / size.y);
    }
    vec3 beyond(vec2 at, float seed) {
        vec2 spot = clamp(vec2(.5 - (at.x - .5) * .80, .5 + (at.y - .5) * .80) + (vec2(dice(seed), dice(seed + 3.)) - .5) * .10, .004, .996);
        vec3 film = vec3(picture(spot + vec2(.0026, 0.)).r, picture(spot).g, picture(spot - vec2(.0026, 0.)).b);
        return (1. - film) * mix(tint, vec3(1.08), day);
    }
    float edge(vec2 p, vec2 a, vec2 b) { vec2 e = b - a; return ((p.x - a.x) * e.y - (p.y - a.y) * e.x) / length(e); }
    void main() {
        // The ones he makes with his hand have a light of their own in them, not the picture on the wall.
        float kind = one.x, seed = abs(one.y), own = step(one.y, 0.), run = one.z, gape = one.w;
        vec2 m = on * half_, uv = behind();
        if (here.y < ground - .001) discard;
        if (kind > 1.5) {
            // A piece of the room, broken out by the step.
            float a = dice(seed) * 6.283, b = a + 1.5 + dice(seed + 1.) * 1.1, c = b + 1.4 + dice(seed + 2.) * 1.1;
            vec2 p = vec2(cos(a), sin(a)), q = vec2(cos(b), sin(b)), r = vec2(cos(c), sin(c));
            float d = -max(edge(on, p, q), max(edge(on, q, r), edge(on, r, p))) * half_.x;
            d = max(d, -d) * sign(d);
            float fine = fwidth(d), in_ = smoothstep(-fine, fine, d);
            if (in_ < .01) discard;
            vec3 color = mix(vec3(.02, .016, .027), beyond(uv, seed) * (.6 + .6 * dice(seed + 7.)), smoothstep(.004 - fine, .004 + fine, d));
            gl_FragColor = vec4(color, in_);
            return;
        }
        float u = (on.y + 1.) * .5, part = u / max(run, .001);
        // Pointed at both ends, widest where his chest was.
        float shape = part < 1. ? pow(sin(3.14159 * pow(part, .86)), .8) : 0.;
        // A small one has as many teeth as a tall one.
        float small = mix(1., clamp(half_.y / .80, .30, 1.), own);
        float y = m.y / small, mid = (jag(y * 4.6 + 40., seed) - .5) * .62 * half_.x * (1. - .4 * kind), wide = gape * shape * half_.x * .40;
        // The fine teeth of the edge are redrawn twelve times a second, like a line in a drawn film.
        float again = floor(clock * 12.);
        float left = mid - wide * (.26 + 1.22 * jag(y * 9. + 70., seed + 11.) + .34 * jag(y * 27. + 90., seed + again));
        float right = mid + wide * (.26 + 1.22 * jag(y * 10. + 70., seed + 23.) + .34 * jag(y * 25. + 90., seed + again + 5.));
        float d = min(m.x - left, right - m.x), fine = fwidth(m.x) * 1.1;
        if (part >= 1. || wide < .0008) d = min(d, -.0001);
        float ink = (.006 + .030 * jag(y * 13. + 60., seed + 31.)) * smoothstep(0., .22, gape * shape) * mix(1., small, .7);
        float open = smoothstep(-fine, fine, d), torn = smoothstep(-fine, fine, d + ink) * step(.0009, wide);
        // Around the slit the picture is pulled apart with the cloth it is painted on.
        float pull = clamp(1. + (d + ink) / (.30 * half_.x + .02), 0., 1.) * gape * shape * (1. - kind) * (1. - own) * (1. - smoothstep(.80, 1., abs(on.x)));
        float side = sign(m.x - mid), inWall = step(0., uv.y) * step(uv.y, 1.) * step(0., uv.x) * step(uv.x, 1.);
        float bent = smoothstep(0., .30, pull) * inWall;
        // Three hair cracks run on into what is still whole.
        float hair = 1.;
        for (int i = 0; i < 3; i++) {
            float n = float(i), rise = .20 + .25 * n + .14 * dice(seed + n + 50.), hand = dice(seed + n + 60.) < .5 ? -1. : 1., gone = smoothstep(rise, rise + .3, run);
            float y0 = (rise * run * 2. - 1.) * half_.y;
            vec2 from = vec2((jag(y0 * 4.6 + 40., seed) - .5) * .62 * half_.x * (1. - .4 * kind), y0), way = vec2(hand * (.36 + .40 * dice(seed + n + 70.)), .16 + .44 * dice(seed + n + 80.)) * half_.x;
            vec2 knee = from + way * .5 + vec2(-way.y, way.x) * (dice(seed + n + 90.) - .5) * .7, tip = from + way;
            hair = min(hair, thread(m, from, mix(from, knee, min(1., gone * 2.))));
            if (gone > .5) hair = min(hair, thread(m, knee, mix(knee, tip, gone * 2. - 1.)));
        }
        hair = (1. - smoothstep(fine * .35, fine * 1.25, hair)) * smoothstep(.05, .5, gape) * step(.02, run) * (1. - torn);
        float all = max(max(torn, bent), hair);
        if (all < .01) discard;
        vec3 color = face(clamp(uv - vec2(side * pull * pull * (wide + .05 * half_.x) / size.x, 0.), .002, .998)) * (1. - .30 * pull);
        color = mix(color, vec3(.016, .012, .022), torn);
        color = mix(color, mix(mix(vec3(1.), tint, .35), vec3(.016, .012, .022), day), hair);
        vec3 far = beyond(uv, seed) + tint * .30 * exp(-max(d, 0.) / (.05 * half_.x));
        vec3 mine = mix(vec3(.12, .03, .34), vec3(.72, .22, .86), u * u) + vec3(1., .62, .92) * exp(-max(d, 0.) / (.11 * half_.x)) + .10 * jag(y * 40. - clock * 9., seed);
        far = mix(far, mine, own);
        // The cut has a thickness: dark along one side, and the light of the other side along both.
        far *= mix(.22, 1., smoothstep(.02 * half_.x, .13 * half_.x, m.x - left));
        color = mix(color, far, open);
        float line = open * (1. - smoothstep(.0035, .0035 + fine * 1.4, d));
        color = mix(color, mix(vec3(1.), mix(tint, vec3(1., .5, .85), own), .35), line * .92);
        gl_FragColor = vec4(color, all);
    }`;

export function makeTear(T, reel) {
    const size = { value: new T.Vector2(5, 2.7) }, wall = { value: new T.Vector4(0, -2.35, 7.5, .1) };
    const ground = { value: -1 }, clock = { value: 0 }, day = { value: 0 }, tint = { value: new T.Vector3(.5, .3, .8) };
    const material = new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide,
        uniforms: { ...reel.shared, size, wall, ground, clock, day, tint }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    });
    const sheet = new T.PlaneGeometry(2, 2), rents = new Float32Array(MOST * 4), spans = new Float32Array(MOST * 2);
    const rent = new T.InstancedBufferAttribute(rents, 4).setUsage(T.DynamicDrawUsage), span = new T.InstancedBufferAttribute(spans, 2).setUsage(T.DynamicDrawUsage);
    sheet.setAttribute('rent', rent);
    sheet.setAttribute('span', span);
    const mesh = new T.InstancedMesh(sheet, material, MOST);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = -2;
    const place = new T.Matrix4(), turn = new T.Quaternion(), axis = new T.Vector3(), one = new T.Vector3(1, 1, 1), at = new T.Vector3();
    const flat = new T.Matrix4(), over = new T.Vector3(), along = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    const glints = [];
    let live = [], count = 0, light = 0, warm = 4;
    const add = (kind, life, born, rest) => { live.push({ kind, life, born, seed: 3 + (count++ * 7.31) % 211, ...rest }); if (live.length > MOST) live.shift(); };

    return {
        mesh,
        /** How much light the open slits throw on what stands near them, 0 to about 1. */
        get light() { return light; },
        /** The slits as the floor mirrors them. See people() in wall.js. */
        glints,
        /** A foot comes down at x, z on the floor y. `way` is where he is going, 1 right and -1 left. */
        step({ x, y, z, way, size: k, time }) {
            const odd = count % 2 ? 1 : -1;
            add(AIR, .98, time, { at: [x - way * .06 * k, y, z - .20 * k], tall: (1.36 + .34 * Math.random()) * k, wide: .52 * k, lean: way * .08 + odd * .08 });
            add(FLOOR, .86, time + .02, { at: [x + way * .40 * k, y + .004, z + .05 * k], tall: 1.10 * k, wide: .74 * k, way: -way });
            for (let i = 0; i < 5; i++) add(PIECE, .42 + .26 * Math.random(), time + .03, {
                at: [x + way * (.22 + .16 * Math.random()) * k, y + .03 * k, z + (.02 + .16 * Math.random()) * k],
                go: [-way * (.25 + 1.15 * Math.random()) * k, (.9 + 1.5 * Math.random()) * k, (.1 + .5 * Math.random()) * k],
                wide: (.022 + .040 * Math.random()) * k, spin: 5 + 9 * Math.random(), k,
            });
        },
        /** The slit he comes in through: as wide as he is, so the picture beside him stays whole. It starts under the floor. */
        door({ x, y, z, size: k, time, life }) { add(AIR, life, time, { at: [x, y - .15 * k, z], tall: 2.46 * k, wide: 1.36 * k, lean: .03 }); },
        /** The picture on the wall is torn open along a line: what breaks off flies out of it. `place` is that wall. */
        burst({ place, from: [u, v], slant, time }) {
            const { w, h } = place.at;
            for (let i = 0; i < 16; i++) {
                const s = -.35 + 1.75 * Math.random(), side = i % 2 ? 1 : -1, x = u + Math.cos(slant) * s * h / w, y = v + Math.sin(slant) * s;
                if (x < .02 || x > .98 || y < .02 || y > .98) continue;
                place.point(x, y, at);
                add(PIECE, .46 + .40 * Math.random(), time + .06 * Math.random(), {
                    at: [at.x, at.y, at.z + .05], go: [-side * Math.sin(slant) * 1.1 + .7 * (Math.random() - .3), side * (.5 + 1.1 * Math.random()) + .5, .5 + 1.3 * Math.random()],
                    wide: (.014 + .032 * Math.random()) * h, spin: 4 + 8 * Math.random(), k: 1,
                });
            }
        },
        /** A small one that stands in his open hand, or the one he cuts beside him. */
        stand({ at, tall, wide, lean = .06, life, size: k, time, chips = 6 }) {
            add(AIR, life, time, { at, tall: tall * k, wide: wide * k, lean, own: true });
            for (let i = 0; i < chips; i++) add(PIECE, .40 + .30 * Math.random(), time + .03, {
                at: [at[0], at[1] + tall * k * Math.random() * .7, at[2] + .02 * k], go: [(1.5 * Math.random() - .3) * k, (.3 + 1.1 * Math.random()) * k, .2 * Math.random() * k],
                wide: (.010 + .022 * Math.random()) * k, spin: 5 + 9 * Math.random(), k,
            });
        },
        /** A door in the air gives: pieces fly out of it, most of them away from the hand that pulled. */
        shatter({ x, y, z, size: k, time }) {
            for (let i = 0; i < 24; i++) {
                const up = Math.random(), side = Math.random() < .68 ? 1 : -1;
                add(PIECE, .5 + .5 * Math.random(), time + .07 * Math.random(), {
                    at: [x + side * .05 * k, y + (.15 + 2.1 * up) * k, z + .04 * k], go: [side * (.5 + 1.9 * Math.random()) * k, (.3 + 1.7 * (up - .25)) * k, (.3 + 1.2 * Math.random()) * k],
                    wide: (.016 + .050 * Math.random()) * k, spin: 4 + 9 * Math.random(), k,
                });
            }
        },
        clear() { live = []; },
        setWall({ x, y, z, w, h, r, foot }) { size.value.set(w, h); wall.value.set(x, z, r, foot); ground.value = y; },
        update(time, colour) {
            live = live.filter(({ born, life }) => time < born + life);
            light = 0;
            glints.length = 0;
            day.value = T.MathUtils.smoothstep(reel.light.l, .30, .60);
            clock.value = time % 1000;
            const far = across(colour);
            tint.value.set(...far);
            let n = 0;
            for (const it of live) {
                const age = Math.max(0, time - it.born), { run, gape } = rip(age, it.life);
                if (it.kind === PIECE) {
                    const u = age / it.life;
                    at.set(it.at[0] + it.go[0] * age, it.at[1] + it.go[1] * age - 2.6 * it.k * age * age, it.at[2] + it.go[2] * age);
                    turn.setFromAxisAngle(axis.set(Math.sin(it.seed), Math.cos(it.seed * 1.7), .8).normalize(), it.seed + age * it.spin);
                    place.compose(at, turn, one);
                    spans[n * 2] = spans[n * 2 + 1] = it.wide * (1 - u * u);
                } else if (it.kind === FLOOR) {
                    // It lies down: across the floor is across the slit, and it runs back the way he came.
                    along.set(it.way, 0, 0); over.set(0, 0, 1);
                    flat.makeBasis(over, along, up);
                    place.copy(flat).setPosition(it.at[0] + it.way * it.tall / 2, it.at[1], it.at[2]);
                    spans[n * 2] = it.wide / 2; spans[n * 2 + 1] = it.tall / 2;
                } else {
                    turn.setFromAxisAngle(axis.set(0, 0, 1), it.lean);
                    place.compose(at.set(it.at[0] - Math.sin(it.lean) * it.tall / 2, it.at[1] + Math.cos(it.lean) * it.tall / 2, it.at[2]), turn, one);
                    spans[n * 2] = it.wide / 2; spans[n * 2 + 1] = it.tall / 2;
                    light = Math.max(light, gape);
                    // In a dark picture a slit is a lamp, and the floor shows it. In a bright one there is nothing to show.
                    if (gape * (1 - day.value) > .03) glints.push([it.at[0], it.at[2], it.wide * .15 * gape, it.tall * .86 * run, ...far, .8 * (1 - day.value)]);
                }
                rents.set([it.kind, it.own ? -it.seed : it.seed, run, gape], n * 4);
                mesh.setMatrixAt(n++, place);
            }
            // Drawn once with nothing in it while the room loads, so the first step has no shader to wait for.
            if (!n && warm > 0) { warm--; spans[0] = spans[1] = 0; rents.fill(0, 0, 4); mesh.setMatrixAt(0, place.identity()); n = 1; }
            mesh.count = n;
            mesh.visible = n > 0;
            if (n) rent.needsUpdate = span.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
        },
    };
}
