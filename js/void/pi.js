/* The pi, as a place. The same pen strokes PiKnight wears on his chest (js/gate/knight.js), grown into a solid with round edges, and the
 * line around it as ground: for any distance along that line, where the surface is and which way is up there. */
import { PI, lines } from '../gate/knight.js';

const FAT = 1.45, ROUND = .0028, STEP = .0009;
const pens = lines(PI.strokes, 30).map(([a, b, from, to]) => [a, b, from * FAT, to * FAT]);

/** How far a point is from the edge of the sign. Inside it is negative. In parts of the sign, which is about a tenth wide. */
export function distance(x, y) {
    let least = 1;
    for (const [a, b, from, to] of pens) {
        const qx = x - a[0], qy = y - a[1], wx = b[0] - a[0], wy = b[1] - a[1];
        const h = Math.min(1, Math.max(0, (qx * wx + qy * wy) / (wx * wx + wy * wy)));
        least = Math.min(least, Math.hypot(qx - wx * h, qy - wy * h) - (from + (to - from) * h));
    }
    return least;
}
function away(x, y) {
    const e = 2e-4, gx = distance(x + e, y) - distance(x - e, y), gy = distance(x, y + e) - distance(x, y - e), long = Math.hypot(gx, gy) || 1;
    return [gx / long, gy / long];
}
/** Once round the sign against the clock, from the middle of its top: [x, y, and which way is out]. */
export function outline() {
    const onto = (x, y, times) => { for (let i = 0; i < times; i++) { const d = distance(x, y), [a, b] = away(x, y); x -= a * d * .9; y -= b * d * .9; } return [x, y]; };
    let [x, y] = onto(.011, .06, 60);
    const points = [], start = [x, y];
    for (let i = 0; i < 1200; i++) {
        const [a, b] = away(x, y);
        points.push([x, y, a, b]);
        [x, y] = onto(x - b * STEP, y + a * STEP, 3);
        if (i > 40 && Math.hypot(x - start[0], y - start[1]) < STEP * .8) break;
    }
    return points;
}

/** The ground of a sign `scale` times as large: `at(s)` for s along its line, and `find(x, y)` for the s nearest to a point. */
export function makeGround(points, scale) {
    const n = points.length, along = [0];
    for (let i = 1; i <= n; i++) along.push(along[i - 1] + Math.hypot(points[i % n][0] - points[i - 1][0], points[i % n][1] - points[i - 1][1]) * scale);
    const whole = along[n];
    return {
        whole,
        at(s) {
            s = ((s % whole) + whole) % whole;
            let low = 0, high = n - 1;
            while (low < high) { const mid = (low + high + 1) >> 1; if (along[mid] <= s) low = mid; else high = mid - 1; }
            const u = (s - along[low]) / (along[low + 1] - along[low]), a = points[low], b = points[(low + 1) % n], mix = (k) => a[k] + (b[k] - a[k]) * u;
            return { x: mix(0) * scale, y: mix(1) * scale, turn: Math.atan2(mix(3), mix(2)) - Math.PI / 2 };
        },
        find(x, y) {
            let best = 0, least = Infinity;
            points.forEach(([a, b], i) => { const d = Math.hypot(a * scale - x, b * scale - y); if (d < least) { least = d; best = along[i]; } });
            return best;
        },
    };
}

/** The solid itself. Its flat side and its turned edge are told apart by where the surface looks, so one shader can light them differently. */
export function makeBody(T, points, scale, deep) {
    const rings = Array.from({ length: 6 }, (_, i) => { const a = i / 5 * Math.PI / 2; return [(1 - Math.sin(a)) * ROUND, deep - ROUND + Math.cos(a) * ROUND, Math.sin(a), Math.cos(a)]; });
    const all = [...rings, ...rings.slice().reverse().map(([inset, z, side, face]) => [inset, -z, side, -face])], n = points.length;
    const position = [], normal = [], index = [];
    for (const [inset, z, side, face] of all) for (const [x, y, a, b] of points) {
        position.push((x - a * inset) * scale, (y - b * inset) * scale, z * scale);
        normal.push(a * side, b * side, face);
    }
    for (let j = 0; j < all.length - 1; j++) for (let i = 0; i < n; i++) {
        const a = j * n + i, b = j * n + (i + 1) % n;
        index.push(a, a + n, b, b, a + n, b + n);
    }
    const flat = points.map(([x, y, a, b]) => new T.Vector2(x - a * ROUND, y - b * ROUND)), top = position.length / 3;
    for (const z of [1, -1]) for (const { x, y } of flat) { position.push(x * scale, y * scale, z * deep * scale); normal.push(0, 0, z); }
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(flat, [])) index.push(top + a, top + b, top + c, top + n + a, top + n + c, top + n + b);
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    shape.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
    shape.setIndex(index);
    return shape;
}

/** Violet stone: a plain face, and light along every edge that turns to the lamp. It goes dark with distance. */
export function makeStone(T, face, edge, [near, far]) {
    return new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { face: { value: new T.Color(face) }, edge: { value: new T.Color(edge) }, near: { value: near }, far: { value: far }, glows: { value: Array.from({ length: 4 }, () => new T.Vector4()) }, taps: { value: Array.from({ length: 3 }, () => ({ at: new T.Vector3(), age: 9, hard: 1 })) } },
        vertexShader: `varying vec3 facing, seen, spot, way; varying float away;
            void main() {
                facing = normal; seen = normalMatrix * normal;
                spot = (modelMatrix * vec4(position, 1.)).xyz; way = mat3(modelMatrix) * normal;
                vec4 place = modelViewMatrix * vec4(position, 1.);
                away = -place.z;
                gl_Position = projectionMatrix * place;
            }`,
        fragmentShader: `struct Tap { vec3 at; float age; float hard; }; uniform Tap taps[3];
            uniform vec3 face, edge; uniform float near, far; uniform vec4 glows[4]; varying vec3 facing, seen, spot, way; varying float away;
            void main() {
                float lamp = .5 + .5 * dot(normalize(seen), normalize(vec3(-.45, .70, .50)));
                vec3 side = edge * (.24 + 1.15 * pow(lamp, 1.7));
                vec3 flat_ = face * (.30 + .62 * lamp);
                // What glows close by lights the stone.
                vec3 lit = vec3(0.);
                for (int i = 0; i < 4; i++) {
                    vec3 to = glows[i].xyz - spot; float d = dot(to, to);
                    lit += glows[i].w * vec3(.42, .13, 1.) * max(0., .2 + .8 * dot(normalize(way), to / sqrt(d + .001))) * 4. / (2. + d * d * .3);
                }
                // Where somebody nearly touched it: a ring that leaves from there, and a second one after it.
                vec3 rings = vec3(0.);
                for (int i = 0; i < 3; i++) if (taps[i].age < 1.3) {
                    float d = distance(taps[i].at, spot), age = taps[i].age, left = (1. - age / 1.3) * taps[i].hard, r = .25 + 3.4 * (1. - exp(-age * 1.5));
                    rings += vec3(.50, .17, 1.15) * left * (smoothstep(.16, 0., abs(d - r)) + .45 * smoothstep(.10, 0., abs(d - r * .62)) + .5 * exp(-d * d * 2.2) * exp(-age * 5.));
                }
                gl_FragColor = vec4(rings + (mix(side, flat_, smoothstep(.55, .98, abs(facing.z))) + lit * .5) * (1. - smoothstep(near, far, away)), 1.);
                #include <colorspace_fragment>
            }`,
    });
}

/** The way he runs: a string pulled tight round the sign. Between the sign's own corners it leaves the stone, and there is a bridge. Same
 *  form as `outline`, and the way up turns slowly, so nobody is tipped over at a corner. */
export function ringOf(points, n = 420, soft = 16) {
    const all = points.map(([x, y]) => [x, y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => { const out = []; for (const p of list) { while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); } out.pop(); return out; };
    const hull = [...half(all), ...half([...all].reverse())], along = [0];
    hull.forEach((p, i) => { const q = hull[(i + 1) % hull.length]; along.push(along[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); });
    const whole = along.at(-1), even = Array.from({ length: n }, (_, k) => { const s = k / n * whole; let i = 0; while (along[i + 1] < s) i++; const p = hull[i], q = hull[(i + 1) % hull.length], u = (s - along[i]) / (along[i + 1] - along[i]); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; });
    const out = even.map((_, i) => { const a = even[(i + n - 1) % n], b = even[(i + 1) % n], long = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / long, (a[0] - b[0]) / long]; });
    const ring = even.map(([x, y], i) => { let a = 0, b = 0; for (let k = -soft; k <= soft; k++) { const w = 1 - Math.abs(k) / (soft + 1), q = out[(i + k + n) % n]; a += q[0] * w; b += q[1] * w; } const long = Math.hypot(a, b); return [x, y, a / long, b / long]; });
    // It starts where the outline starts, in the middle of the top.
    let first = 0, least = 1; ring.forEach(([x, y], i) => { const d = Math.hypot(x - points[0][0], y - points[0][1]); if (d < least) { least = d; first = i; } });
    return [...ring.slice(first), ...ring.slice(0, first)];
}

/** What comes after the 3, one at a time and for as long as somebody asks (the spigot of Gibbons). */
export function* digits() {
    let q = 1n, r = 0n, t = 1n, k = 1n, n = 3n, l = 3n, first = true;
    for (;;) {
        if (4n * q + r - t < n * t) {
            if (first) first = false; else yield Number(n);
            const next = 10n * (r - n * t);
            n = 10n * (3n * q + r) / t - 10n * n; q *= 10n; r = next;
        } else {
            const next = (2n * q + r) * l;
            n = (q * (7n * k) + 2n + r * l) / (t * l); q *= k; t *= l; l += 2n; k += 1n; r = next;
        }
    }
}
