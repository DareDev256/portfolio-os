// Rogue's head is one skin. The cornrows are raised out of the same surface as his face, with a
// curved part between them, and the loose plaits carry on from the nape in the same material.
export const RADIUS = .37;
const FRONT = .74, NAPE = 3.78;         // where the rows start and leave the head, in radians over the top
const HALF = .088, RISE = .060, PITCH = .062;
const PART = (t) => .014 * Math.sin(t * 7.2 + .6);        // the part wanders a little, like a real one
const ROW = (t) => .104 + .030 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - .030 * t * t;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Overlapping strands leaning left, then right. u runs along the plait, v across it (-1 to 1).
function strands(u, v) {
    let best = 0;
    const first = Math.round(u / PITCH);
    for (let i = first - 2; i <= first + 2; i++) {
        const flip = i & 1 ? 1 : -1;
        const along = (u - i * PITCH) / (PITCH * 1.18), across = (v - flip * .36) / .66;
        const a = along * .84 + flip * across * .54, b = -flip * along * .54 + across * .84;
        best = Math.max(best, 1 - a * a * .92 - b * b * 1.02);
    }
    return Math.sqrt(Math.max(0, best));
}

// How far the skin is raised at a point, and how deep in a crease it sits (1 = fully open).
function hair(turn, x) {
    const t = (turn - FRONT) / (NAPE - FRONT);
    const off = x - PART(clamp(t)) * (1 - smooth(.05, .2, Math.abs(x)));
    const v = (Math.abs(off) - ROW(clamp(t))) / HALF;
    const start = smooth(-.035, .085, t), end = 1 - smooth(1.0, 1.05, t);
    const grow = start * end * (.90 + .10 * smooth(0, .3, t));
    const body = Math.max(0, 1 - v * v);
    const strand = strands(turn * RADIUS, v);
    const edge = smooth(0, .42, body);
    const raise = RISE * grow * edge * (.30 + .70 * strand);
    // The scalp hair that is combed into each row: a thin cap with a hairline, bare along the part.
    const cap = smooth(-.07, .02, t) * (1 - smooth(.98, 1.07, t)) * (1 - smooth(.235, .30, Math.abs(x)));
    const part = smooth(.004, .017, Math.abs(off));
    const foot = 1 - .45 * grow * smooth(1.45, 1, Math.abs(v)) * smooth(.5, 0, body);
    const crease = grow * edge > .02 ? foot * (1 - grow * edge * .62 * (1 - smooth(.12, .74, strand))) : foot;
    return { raise: raise + .008 * cap * part, crease, cap: cap * part, flow: clamp(v, -1.6, 1.6) };
}

export function rowEnd(side) {
    const x = side * ROW(1), ring = Math.sqrt(RADIUS * RADIUS - x * x), k = 1 + RISE * .45 / RADIUS;
    return [x * k, Math.sin(NAPE) * ring * k, Math.cos(NAPE) * ring * k];
}

const spread = (parts) => {
    const out = [];
    for (const [from, to, n] of parts) for (let i = 0; i < n; i++) out.push(from + (to - from) * i / n);
    out.push(parts.at(-1)[1]);
    return out;
};
export function headSurface() {
    // The grid's poles are at his ears, so its lines run along the rows and the detail lands on them.
    const turns = spread([[-Math.PI / 2, FRONT - .12, 22], [FRONT - .12, NAPE + .16, 176], [NAPE + .16, Math.PI * 1.5, 12]]);
    const tilts = spread([[-Math.PI / 2, -.72, 10], [-.72, .72, 76], [.72, Math.PI / 2, 10]]);
    const position = [], base = [], shade = [], index = [];
    for (const turn of turns) for (const tilt of tilts) {
        const x = RADIUS * Math.sin(tilt), ring = RADIUS * Math.cos(tilt);
        const { raise, crease, cap, flow } = hair(turn, x);
        const p = [x, Math.sin(turn) * ring, Math.cos(turn) * ring], k = 1 + raise / RADIUS;
        base.push(...p);
        position.push(...p.map((n) => n * k));
        shade.push(crease, cap, flow);
    }
    const w = tilts.length;
    for (let i = 0; i < turns.length - 1; i++) for (let j = 0; j < w - 1; j++) {
        const a = i * w + j, b = a + w;
        index.push(a, a + 1, b, b, a + 1, b + 1);
    }
    return { position, base, shade, index };
}
export function headGeometry(T) {
    const { position, base, shade, index } = headSurface(), shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    shape.setAttribute('base', new T.Float32BufferAttribute(base, 3));
    shape.setAttribute('shade', new T.Float32BufferAttribute(shade, 3));
    shape.setIndex(index);
    shape.computeVertexNormals();
    return shape;
}

// The loose ends. Rebuilt each frame around the swinging points, in the head's own space.
const RINGS = 46, SIDES = 12;
export function makeTail(T, length) {
    const count = (RINGS + 1) * SIDES;
    const shape = new T.BufferGeometry();
    const position = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
    const shade = new Float32Array(count * 3), reach = new Float32Array(count), index = [];
    shape.setAttribute('position', position);
    shape.setAttribute('base', position);
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SIDES; j++) {
        const k = i * SIDES + j, s = i / RINGS, phi = j / SIDES * Math.PI * 2;
        const v = Math.cos(phi), strand = strands(s * length + (Math.abs(Math.sin(phi)) * .3) * PITCH, v * .9);
        // Full width down to the tie, a pinch at the tie, then a short tuft.
        const tie = Math.exp(-(((s - .84) / .035) ** 2));
        const full = s < .84 ? 1 - .20 * s : .80 * (1 + .30 * Math.sin((s - .84) / .16 * Math.PI)) * Math.sqrt(Math.max(0, 1 - ((s - .84) / .16) ** 3));
        reach[k] = HALF * .80 * full * (1 - .34 * tie) * (.70 + .34 * strand);
        shade[k * 3] = .42 + .58 * smooth(.2, .8, strand);
        shade[k * 3 + 1] = 0;
        shade[k * 3 + 2] = 2 + s;
        if (i < RINGS) {
            const next = i * SIDES + (j + 1) % SIDES;
            index.push(k, next, k + SIDES, next, next + SIDES, k + SIDES);
        }
    }
    shape.setAttribute('shade', new T.Float32BufferAttribute(shade, 3));
    shape.setIndex(index);
    const curve = new T.CatmullRomCurve3([], false, 'catmullrom', .5);
    const here = new T.Vector3(), along = new T.Vector3(), out = new T.Vector3(), across = new T.Vector3(), point = new T.Vector3();
    return {
        shape,
        update(points) {
            curve.points = points;
            for (let i = 0; i <= RINGS; i++) {
                curve.getPoint(i / RINGS, here);
                curve.getTangent(i / RINGS, along);
                out.copy(here).addScaledVector(along, -here.dot(along));
                if (out.lengthSq() < 1e-8) out.set(0, 0, -1);
                out.normalize();
                across.crossVectors(along, out).normalize();
                for (let j = 0; j < SIDES; j++) {
                    const k = i * SIDES + j, phi = j / SIDES * Math.PI * 2;
                    point.copy(here).addScaledVector(across, Math.cos(phi) * reach[k]).addScaledVector(out, Math.sin(phi) * reach[k] * .78);
                    position.setXYZ(k, point.x, point.y, point.z);
                }
            }
            position.needsUpdate = true;
            shape.computeVertexNormals();
        },
    };
}
