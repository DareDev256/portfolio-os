// Rogue, whole: the hooded War Mantle with nothing but two grey eyes in the dark of it, fur trousers, split-toed shoes. The
// mantle is real cloth. He runs the way he runs in the game, bent far forward with both arms thrown back, leaps onto his
// mark, lands low and stands up while the mantle falls shut around him.
//
// He is built like his sprite: 44 dots tall, 20 of them hood, and one dot is `DOT`. +z is where he faces, his feet are on
// y = 0 and he is about one unit tall. `root` is the floor he runs on, in the same units.
import { makeCloth, smoothCloth } from './cloth.js';
import { solver } from './rig.js';
import { SPRITE, held } from './sprite.js';

export const RUN = 2.35, CYCLE = .40, LEAP = .40, RISE = .74, HOP = .72;
const HIGH = .25, SLIDE = .10, DOT = .0236, FALL = 8 * HIGH / LEAP ** 2, HALF = RUN * CYCLE / 2;
/** How tall he is, in his own units. */
export const TALL = 1.034;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (value, from, to) => { const u = clamp01((value - from) / (to - from)); return u * u * (3 - 2 * u); };
const mix = (a, b, u) => a + (b - a) * u;

/** The way he takes. `stops` are [x, y, z, how, clear]: 'run' there along the ground, 'hop' there and run on, 'land' there
 *  and stand up, or 'dive' there and be gone. `clear` is how high over the higher end a jump goes; a hop that does not say so
 *  goes as high as it must to keep his pace. It is all worked out before he sets off, so it can be read and tested by itself. */
export function course(from, stops) {
    const legs = [];
    let t = 0, gone = 0, last = from;
    for (const [x, y, z, how, height] of stops) {
        const to = [x, y, z], [dx, dy, dz] = to.map((v, i) => v - last[i]), far = Math.hypot(dx, dz), clear = height ?? (how === 'hop' ? Math.max(.14, (far / RUN) ** 2 * FALL / 8) : HIGH), leg = { how, from: last, to, far, t, gone, heading: far ? Math.atan2(dx, dz) : legs.at(-1)?.heading ?? 0 };
        if (how === 'run') Object.assign(leg, { span: far / RUN, adds: far });
        else {
            leg.up = Math.sqrt(2 * FALL * (clear + Math.max(0, dy)));
            leg.span = leg.up / FALL + Math.sqrt(2 * (clear + Math.max(0, -dy)) / FALL);
            leg.slide = how === 'land' ? Math.min(SLIDE, far) : 0;
            // He comes down on the foot whose turn it is.
            leg.adds = how === 'hop' ? Math.max(Math.floor(gone / HALF) + 1, Math.round((gone + far) / HALF)) * HALF - gone : far;
        }
        legs.push(leg);
        t += leg.span;
        gone += leg.adds;
        last = to;
    }
    const end = legs.at(-1), stands = end.how === 'land';
    return {
        /** When he is there, and when he has stood up. */
        lands: t, lasts: t + (stands ? RISE : 0), legs,
        at(age) {
            let i = 0;
            while (i < legs.length - 1 && age >= legs[i + 1].t) i++;
            const { how, from: a, to: b, far, t: began, span, up, slide = 0, gone: before, adds, heading: way } = legs[i], since = age - began, u = span ? clamp01(since / span) : 1;
            const pose = { hop: 0, run: 1, leap: 0, crouch: 0, turn: 0, landed: false, done: false, over: false };
            if (how === 'run') {
                // He goes down a little into the first step after a jump.
                pose.crouch = i ? .5 * Math.sin(Math.PI * clamp01(since / .17)) : 0;
                pose.run = 1 - pose.crouch;
                return { ...pose, x: mix(a[0], b[0], u), y: mix(a[1], b[1], u), z: mix(a[2], b[2], u), gone: before + adds * u, heading: way, floor: mix(a[1], b[1], u) };
            }
            const down = since - span, was = legs[i - 1]?.heading ?? way, next = legs[i + 1]?.heading ?? way;
            const along = far ? (u * (far - slide) + (1 - (1 - clamp01(down / .22)) ** 3) * slide) / far : u, y = u < 1 ? a[1] + up * since - FALL * since * since / 2 : b[1];
            pose.hop = u;
            // If a jump is the first thing he does, he is in the air already when he turns up.
            const off = i ? smooth(u, 0, .30) : 1;
            pose.leap = off * (how === 'hop' ? 1 - smooth(u, .80, 1) : down < 0 ? 1 : 0);
            pose.run = how === 'hop' ? 1 - pose.leap : 1 - off;
            if (how === 'land') Object.assign(pose, { crouch: down < 0 ? 0 : 1 - smooth(down, .16, RISE), turn: smooth(down, .10, RISE * .9), landed: down >= 0, done: down >= RISE });
            // Another way round than he came: he turns in the air, and shows his face doing it.
            return { ...pose, x: mix(a[0], b[0], along), y, z: mix(a[2], b[2], along), gone: before + adds * u, over: how === 'dive' && down >= 0,
                heading: mix(mix(was, way, smooth(u, 0, .34)), next, how === 'hop' ? smooth(u, .60, 1) : 0), floor: Math.min(y, b[1]) };
        },
    };
}
/** Straight to his mark: he runs flat out, leaves the ground one stride short of it and comes down on it. */
export function straight(from, to) {
    const dx = to[0] - from[0], dz = to[2] - from[2], far = Math.hypot(dx, dz), ground = far - HOP;
    return course(from, ground > 0 ? [[from[0] + dx * ground / far, from[1], from[2] + dz * ground / far, 'run'], [...to, 'land']] : [[...to, 'land']]);
}

// --- the poses: numbers only, so any two can be mixed. Hands are measured from the shoulder, everything else from the floor.
const REST = {
    hip: [.012, -.008, 0], bend: [0, .06, .035], spine: [-.012, -.03, -.022], neck: [.02, .02, .01], head: [.05, .03, -.02],
    footL: [.090, .052, .110], footR: [-.112, .052, .136], toeL: [.10, -.47, .88], toeR: [-.34, -.47, .81], kneeL: [.14, 0, 1], kneeR: [-.30, 0, 1],
    handL: [.100, -.232, .020], handR: [-.104, -.228, .036], elbowL: [1, .1, -.35], elbowR: [-1, .1, -.35],
};
const LOW = {
    hip: [0, -.112, -.024], bend: [.34, .10, .02], spine: [.13, .03, 0], neck: [-.22, 0, 0], head: [-.34, -.04, 0],
    footL: [.124, .052, .194], footR: [-.130, .078, .038], toeL: [.16, -.47, .88], toeR: [-.12, -.86, .50], kneeL: [.42, .45, 1], kneeR: [-.75, .10, 1],
    handL: [.150, -.095, -.180], handR: [.030, -.230, .040], elbowL: [.8, .3, .1], elbowR: [-1, .1, .2],
};
const AIR = {
    hip: [0, .010, 0], bend: [.30, -.16, 0], spine: [.10, .06, 0], neck: [-.20, 0, 0], head: [-.26, 0, 0],
    footL: [.078, .174, .206], footR: [-.080, .136, -.092], toeL: [0, -.62, .78], toeR: [0, -.80, -.60], kneeL: [.10, .3, 1], kneeR: [-.10, 0, 1],
    handL: [.170, .035, -.188], handR: [-.170, .035, -.188], elbowL: [.7, -.5, 0], elbowR: [-.7, -.5, 0],
};
// One foot through one stride: on the floor under him, up behind him, past his knee and down again. [share of the stride, z, y, toe y, toe z]
// It carries him for TREAD of the stride, and in that time it goes back exactly as fast as he goes forward.
const TREAD = .106;
const STEP = [[0, .108, .052, -.42, .90], [TREAD, .108 - TREAD * RUN * CYCLE, .052, -.49, .87], [.27, -.088, .070, -.86, .50], [.47, -.134, .170, -.88, -.48], [.67, -.012, .186, -.98, .10], [.86, .126, .124, -.55, .83], [1, .108, .052, -.42, .90]];
function step(p) {
    let i = 0;
    while (p > STEP[i + 1][0]) i++;
    const n = STEP.length - 1, at = (k) => STEP[k < 0 ? n - 1 : k > n ? 1 : k], [a, b, c, d] = [at(i - 1), STEP[i], STEP[i + 1], at(i + 2)], u = (p - b[0]) / (c[0] - b[0]);
    // His foot stays flat while it carries him: that part is straight, the rest is a curve through the marks.
    return [1, 2, 3, 4].map((k) => p < TREAD ? mix(b[k], c[k], u) : .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3));
}
/** Both feet and the sway of his body at one moment of the run. */
export function stride(phase) {
    const turn = phase * Math.PI * 2, sway = Math.sin(turn), [l, r] = [step(((phase % 1) + 1) % 1), step(((phase + .5) % 1 + 1) % 1)], flap = Math.cos(turn * 2) * .022;
    return {
        hip: [0, -.030 - .014 * Math.cos(turn * 2 - .6), 0], bend: [.44, sway * .17, .03 * sway], spine: [.175, -sway * .085, 0], neck: [-.28, 0, 0], head: [-.32, sway * .05, 0],
        footL: [.066, l[1], l[0]], footR: [-.066, r[1], r[0]], toeL: [.02, l[2], l[3]], toeR: [-.02, r[2], r[3]], kneeL: [.16, 0, 1], kneeR: [-.16, 0, 1],
        handL: [.142, -.030 + flap, -.224], handR: [-.142, -.030 - flap, -.224], elbowL: [.7, -.5, .1], elbowR: [-.7, -.5, .1],
    };
}
const KEYS = Object.keys(REST);
export function blend(parts) {
    const out = {};
    for (const key of KEYS) out[key] = [0, 1, 2].map((a) => parts.reduce((sum, [pose, w]) => sum + pose[key][a] * w, 0));
    return out;
}

// The mantle: closed it goes all the way round him and its edges part below his waist, open it hangs from shoulder to
// shoulder. It begins under the hood, 24 dots up, and ends 6 dots above the floor.
const COLS = 25, ROWS = 9, SHUT = 3.12, OPEN = 1.30, MIDDLE = .118, PLEATS = 6;
// Round at the shoulders, widest where his forearms are, and a little narrower again at the hem, as the sprite has it.
const wideAt = (down) => 8.3 + 3.5 * Math.sin(Math.min(1, down / .56) * Math.PI / 2) - .9 * smooth(down, .56, 1);
const ring = (angle, row) => {
    const down = Math.max(0, (row - 1) / (ROWS - 2)), y = row === 0 ? 24.3 : mix(22.4, 6.2, down), pleat = 1 + .11 * down * Math.cos(angle * PLEATS + .5);
    const wide = (row === 0 ? 6.9 : wideAt(down)) * pleat, deep = (row === 0 ? 6.4 : mix(6.7, 7.9, down ** .85)) * pleat;
    return [Math.sin(angle) * wide * DOT, (y - .42 * Math.cos(angle * PLEATS + .5) * down) * DOT, MIDDLE - Math.cos(angle) * deep * DOT];
};
const around = (c, reach) => (c / (COLS - 1) * 2 - 1) * reach;
/** The cut of it: from his waist down the two front edges lie apart, wider and wider. */
const cut = (c, r) => ring(around(c, SHUT - .17 * smooth(r / (ROWS - 1), .42, 1)), r);

const CLOTH = '#373a3f', FOLD = '#25282b', SHEEN = '#424549', TRIM = '#4b4e52', LINING = '#17181a';

// His eyes, in dots: how far from the middle, how high above his chin, and how wide. The rest of his face stays dark.
const EYES = `
    varying vec2 vDot;
    uniform vec2 uLook;
    uniform float uShut, uShine, uDots;
    void main() {
        float way = sign(vDot.x), open = 1. - uShut;
        vec2 p = vec2(abs(vDot.x) - 2.55, vDot.y - 6.35);
        // As a sprite: three dots a side, the outer one white, the other two gray.
        if (uDots > .5) {
            p.y += .05;
            if (abs(p.x) > 1.55 || abs(p.y) > mix(.30, .78, step(.5, open))) discard;
            gl_FragColor = vec4(open < .5 ? vec3(.05) : p.x + uLook.x * way * .9 > .62 ? vec3(.95, .95, .945) : vec3(.604, .624, .659) + uShine * .3, 1.);
            return;
        }
        p = vec2(p.x * .985 + p.y * .174, p.y * .985 - p.x * .174);
        float u = p.x / 1.62;
        float top = mix(-.30, .46 - .30 * max(0., -u) * max(0., -u), open), low = -.30 - .36 * open * sqrt(max(0., 1. - u * u));
        vec2 soft = vec2(fwidth(p.x) / 1.62, fwidth(p.y)) * .8 + .0001;
        float eye = smoothstep(1. + soft.x, 1. - soft.x, abs(u)) * smoothstep(-soft.y, soft.y, top - p.y) * smoothstep(-soft.y, soft.y, p.y - low) * step(.06, open);
        vec2 c = p - vec2(-.34 + uLook.x * way * .62, -.06 + uLook.y * .22);
        float r = length(c), iris = smoothstep(.80 + soft.y, .80 - soft.y, r), rim = smoothstep(.60 - soft.y, .60 + soft.y, r), pupil = smoothstep(.23 + soft.y, .23 - soft.y, r);
        vec3 color = mix(vec3(.90, .90, .92), mix(vec3(.60, .63, .68), vec3(.34, .36, .40), rim * .7), iris);
        color = mix(color, vec3(.07, .075, .085), pupil);
        // The hood throws its shadow over the top of them.
        color *= mix(.62, 1., smoothstep(.02, .40, top - p.y));
        gl_FragColor = vec4(color * (1. + uShine * .5) + uShine * .25, eye);
        if (gl_FragColor.a < .02) discard;
    }`;

export function makeNinja(T, models, { reduce = false } = {}) {
    const root = new T.Group(), man = new T.Group(), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    root.visible = false;
    root.add(man);
    const cloth = makeCloth({ cols: COLS, rows: ROWS, cut });
    const W = COLS * 2 - 1, H = ROWS * 2 - 1, shape = new T.BufferGeometry(), places = new Float32Array(W * H * 3), facing = new Float32Array(W * H * 3), edge = new Float32Array(W * H * 2), index = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        edge.set([x / (W - 1), y / (H - 1)], (y * W + x) * 2);
        if (x < W - 1 && y < H - 1) { const a = y * W + x; index.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    }
    shape.setAttribute('position', new T.BufferAttribute(places, 3).setUsage(T.DynamicDrawUsage));
    shape.setAttribute('normal', new T.BufferAttribute(facing, 3).setUsage(T.DynamicDrawUsage));
    shape.setAttribute('uv', new T.BufferAttribute(edge, 2));
    shape.setIndex(index);
    const mantle = new T.Mesh(shape, new T.MeshStandardMaterial({ color: '#ffffff' }));
    mantle.frustumCulled = false;
    root.add(mantle);
    const flash = { value: 0 }, energy = { value: 0 }, lines = [];
    {
        const { hull } = models.style(mantle, { width: .0062, rim: .46, emission: 0, black: true, plain: true, energy });
        hull.frustumCulled = false;
        lines.push(hull);
        const { material } = mantle, before = material.onBeforeCompile;
        material.side = T.DoubleSide;
        const c = (hex) => { const { r, g, b } = new T.Color(hex); return `vec3(${[r, g, b].map((v) => v.toFixed(5)).join(', ')})`; };
        material.onBeforeCompile = (shader, renderer) => {
            before(shader, renderer);
            shader.vertexShader = `varying vec2 vHem;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHem = uv;')}`;
            shader.fragmentShader = `varying vec2 vHem;\n${shader.fragmentShader.replace('#include <map_fragment>', `
                // How far this spot is from the free edge of the cloth: the two front edges and the hem.
                float hem = min(min(vHem.x, 1. - vHem.x) * 1.5, (1. - vHem.y) * .37);
                float band = smoothstep(.0045, .0065, hem) * (1. - smoothstep(.0205, .0225, hem));
                // Folds the way they are drawn: long dark wedges that start under his collar and open towards the hem.
                float lane = vHem.x * 11. + .42 * sin(vHem.x * 31.) + vHem.y * .35, seed = fract(sin(floor(lane) * 91.7) * 437.5);
                float wedge = smoothstep(.0, .035, smoothstep(.08 + seed * .42, 1.25, vHem.y) * (.34 + seed * .30) - abs(fract(lane) - .5));
                float sheen = smoothstep(.0, .03, smoothstep(.30, 1.5, vHem.y) * .20 - abs(fract(lane + .36) - .5));
                diffuseColor.rgb = mix(mix(mix(${c(CLOTH)}, ${c(SHEEN)}, sheen), ${c(FOLD)}, wedge), ${c(TRIM)}, band);
                diffuseColor.rgb *= smoothstep(.0030, .0050, hem) * mix(.35, 1., smoothstep(.0225, .0265, hem) + band);
                if (!gl_FrontFacing) diffuseColor.rgb = ${c(LINING)} * smoothstep(.0030, .0050, hem);`)
                .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * .46;')}`;
        };
        const key = material.customProgramCacheKey();
        material.customProgramCacheKey = () => `${key}-mantle`;
    }

    // --- his eyes lie on his face, two dots inside the hood
    const eyes = new T.Mesh(new T.PlaneGeometry(9.6, 3.4, 8, 3).translate(0, 6.3, 0), new T.ShaderMaterial({
        uniforms: { uLook: { value: new T.Vector2() }, uShut: { value: 0 }, uShine: flash, uDots: { value: 0 } }, transparent: true, depthWrite: false, fragmentShader: EYES,
        vertexShader: 'varying vec2 vDot; void main() { vDot = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    }));
    {
        const at = eyes.geometry.attributes.position;
        for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i); at.setZ(i, 6.55 - x * x / 17 - (y - 5) ** 2 / 26); }
        eyes.matrixAutoUpdate = false;
        eyes.frustumCulled = false;
        eyes.visible = false;
        man.add(eyes);
    }
    const inHead = new T.Matrix4().makeScale(DOT, DOT, DOT).setPosition(0, 24 * DOT, MIDDLE);

    // --- his body: the joints live outside the room, in his own space, so a pose is the same wherever he is running
    const B = {}, rig = new T.Group(), rest = [], binds = {};
    let aim, reach, skin = null, chestBack = null, headBack = null;
    const ready = models.optional('/assets/gate/rogue-hooded.glb').then((gl) => {
        if (!gl) return;
        rig.add(gl.scene);
        gl.scene.traverse((node) => {
            if (node.name.startsWith('mixamorig')) B[node.name.replace(/^mixamorig:?/, '')] = node;
            if (node.isSkinnedMesh) skin = node;
        });
        rig.updateMatrixWorld(true);
        skin.removeFromParent();
        skin.position.set(0, 0, 0);
        skin.quaternion.identity();
        skin.scale.setScalar(1);
        man.add(skin);
        skin.bindMode = 'detached';
        skin.updateMatrixWorld(true);
        lines.push(models.style(skin, { width: .0062, rim: .46, emission: .46, black: true, plain: true, energy }).hull);
        skin.frustumCulled = false;
        for (const [name, bone] of Object.entries(B)) { rest.push([bone, bone.quaternion.clone(), bone.position.clone()]); binds[name] = bone.matrixWorld.clone(); }
        chestBack = binds.Spine2.clone().invert();
        headBack = binds.Head.clone().invert();
        ({ aim, reach } = solver(T, B));
        settle();
    });

    const wp = (name) => B[name].getWorldPosition(V()), euler = new T.Euler(), spin = new T.Quaternion(), above = new T.Quaternion();
    /** Turns a joint about the room's own axes, whatever way the joint itself points. */
    function swing(bone, [x, y, z]) {
        spin.setFromEuler(euler.set(x, y, z, 'YXZ'));
        bone.parent.getWorldQuaternion(above);
        bone.quaternion.premultiply(above).premultiply(spin).premultiply(above.invert());
    }
    function strike(p) {
        for (const [bone, q, at] of rest) { bone.quaternion.copy(q); bone.position.copy(at); }
        B.Hips.position.copy(B.Hips.parent.worldToLocal(wp('Hips').add(V(...p.hip))));
        swing(B.Hips, p.bend);
        for (const name of ['Spine', 'Spine1', 'Spine2']) swing(B[name], p.spine);
        swing(B.Neck, p.neck);
        swing(B.Head, p.head);
        for (const [side, s] of [['Left', 'L'], ['Right', 'R']]) {
            reach(B[side + 'UpLeg'], B[side + 'Leg'], B[side + 'Foot'], V(...p['foot' + s]), V(...p['knee' + s]));
            aim(B[side + 'Foot'], B[side + 'ToeBase'], V(...p['toe' + s]));
            const shoulder = wp(side + 'Arm');
            reach(B[side + 'Arm'], B[side + 'ForeArm'], B[side + 'Hand'], shoulder.add(V(...p['hand' + s])), V(...p['elbow' + s]));
        }
        rig.updateMatrixWorld(true);
        eyes.matrix.multiplyMatrices(B.Head.matrixWorld, headBack).multiply(inHead);
        eyes.visible = true;
    }

    // --- the mantle on him
    const chest = new T.Matrix4(), seat = new T.Matrix4(), spot = V(), sewn = COLS * 2;
    const pins = new Float32Array(sewn * 3), pinsWas = new Float32Array(sewn * 3), round = new Float32Array(10 * 8), roundWas = new Float32Array(10 * 8), roundNow = new Float32Array(10 * 8);
    let clock = 0, fresh = true;
    /** Where the cloth is sewn to him and which parts of him it lies on, in the room, for the pose he is in. */
    function wear(open) {
        man.updateMatrix();
        chest.multiplyMatrices(man.matrix, seat.multiplyMatrices(B.Spine2.matrixWorld, chestBack));
        const side = mix(SHUT, OPEN, open);
        for (let r = 0; r < 2; r++) for (let c = 0; c < COLS; c++) spot.set(...ring(around(c, side), r)).applyMatrix4(chest).toArray(pins, (r * COLS + c) * 3);
        let n = 0;
        const joint = (name, x = 0, y = 0, z = 0) => { spot.setFromMatrixPosition(B[name].matrixWorld); spot.x += x; spot.y += y; spot.z += z; return spot.applyMatrix4(man.matrix); };
        const body = (x, y, z) => spot.set(x, y, z).applyMatrix4(chest);
        const rod = (a, b, ra, rb) => { a().toArray(round, n); b().toArray(round, n + 3); round[n + 6] = ra; round[n + 7] = rb; n += 8; };
        for (const x of [-1, 1]) {
            rod(() => body(x * .056, .500, MIDDLE + .004), () => joint('Hips', x * .052, .02, 0), .096, .112);
            const leg = x > 0 ? 'Left' : 'Right';
            rod(() => joint(leg + 'UpLeg', x * .012), () => joint(leg + 'Leg', x * .010, .02), .112, .108);
        }
        // His arms are inside it while it is shut and in front of it once it is open. In between it slips past them.
        const arms = Math.max(1 - open * 6, open * 6 - 5, 0);
        for (const leg of ['Left', 'Right']) {
            rod(() => joint(leg + 'Arm'), () => joint(leg + 'ForeArm'), .052 * arms, .046 * arms);
            rod(() => joint(leg + 'ForeArm'), () => joint(leg + 'Hand'), .048 * arms, .056 * arms);
            rod(() => joint(leg + 'Hand'), () => joint(leg + 'HandMiddle1'), .056 * arms, .054 * arms);
        }
        if (fresh) { pinsWas.set(pins); roundWas.set(round); fresh = false; }
    }
    let fast = 0, brake = 0;
    // A light draught while he stands, and a flutter that runs down the cloth when he is fast.
    const air = (x, y, z, i, push) => {
        const c = i % COLS, r = (i / COLS) | 0;
        push[0] = Math.sin(clock * 1.3 + y * 5) * .55;
        push[1] = Math.sin(clock * 1.9 + c) * .15 + Math.sin(clock * 31 - r * 1.05 + c * .55) * fast * 16;
        push[2] = Math.sin(clock * 1.7 + x * 4) * .7 + Math.cos(clock * 23 + c * .9) * fast * 6;
    };
    function drape(dt, floor, show = true) {
        wear(open);
        const steps = Math.min(5, Math.max(1, Math.ceil(dt * 100))), h = dt / steps, goal = clamp01(state.speed / RUN);
        // It lets out behind him as he gets up to speed and comes back as he stops.
        fast += (goal - fast) * (1 - Math.exp(-dt * 9));
        brake = state.crouch;
        for (let s = 1; s <= steps; s++) {
            const u = s / steps;
            clock += h;
            for (let i = 0; i < round.length; i++) roundNow[i] = roundWas[i] + (round[i] - roundWas[i]) * u;
            cloth.step(h, {
                pins, pinsWas, u, round: roundNow, floor, gravity: mix(8.5, 2.2, fast), drag: mix(6.4, 15, brake), gather: open * .34, long: 1 + fast * .42,
                shut: 1 - Math.min(1, open * 3), air,
            });
        }
        pinsWas.set(pins);
        roundWas.set(round);
        if (show) picture();
    }
    /** What the cloth is doing now goes into the picture. Between two pictures it only comes along with him. */
    const pictured = V();
    function picture() {
        smoothCloth(cloth, places, facing);
        shape.attributes.position.needsUpdate = shape.attributes.normal.needsUpdate = true;
        pictured.copy(man.position);
        mantle.position.set(0, 0, 0);
    }

    // --- him, moment by moment
    let state = { x: 0, y: 0, z: 0, yaw: 0, run: 0, leap: 0, crouch: 0, phase: 0, speed: 0, glance: 0 }, open = 0, tick = -1, dots = false;
    function hold(time, look) {
        const still = Math.max(0, 1 - state.run - state.leap - state.crouch), breath = reduce ? 0 : Math.sin(time * 1.7), p = blend([[REST, still], [LOW, state.crouch], [AIR, state.leap], [stride(state.phase), state.run]]);
        p.hip[1] += breath * .0035 * still;
        p.spine[0] += breath * .010 * still;
        p.hip[0] += (reduce ? 0 : Math.sin(time * .52) * .006) * still;
        // He looks where he is going, and at you.
        const glance = (state.run + state.leap) * state.glance;
        p.neck[1] += glance * .30;
        p.head[1] += glance * .62;
        p.head[0] += (look?.[1] ?? 0) * (still + state.crouch * .4);
        p.head[1] += (look?.[0] ?? 0) * (still + state.crouch * .4) + (reduce ? 0 : Math.sin(time * .43) * .07 * still);
        strike(p);
        // His eyes go first, his head follows. He blinks every four seconds, now and then twice, and narrows them when he moves.
        const beat = time % 4.1, blink = (from) => beat > from && beat < from + .17 ? Math.sin((beat - from) / .17 * Math.PI) : 0;
        eyes.material.uniforms.uLook.value.set(Math.max(-1, Math.min(1, (look?.[0] ?? 0) * 2.4 + glance * .5)), Math.max(-1, Math.min(1, -(look?.[1] ?? 0) * 3)));
        eyes.material.uniforms.uShut.value = reduce ? 0 : Math.max(blink(1.2), Math.floor(time / 4.1) % 3 === 1 ? blink(1.46) : 0, (state.run + state.leap) * .30, state.crouch * .22);
        man.position.set(state.x, state.y, state.z);
        man.rotation.y = state.yaw;
    }
    /** Puts the mantle on him as it would hang if he had been doing this for a while. */
    function settle(floor = .02) {
        if (!skin) return;
        open = state.run > .5 || state.leap > .5 ? 1 : 0;
        fast = clamp01(state.speed / RUN);
        const x = state.x, z = state.z, back = state.speed / 60, sx = Math.sin(state.yaw) * back, sz = Math.cos(state.yaw) * back, turns = state.speed ? 26 : 130;
        hold(0);
        fresh = true;
        wear(open);
        cloth.put((px, py, pz) => spot.set(px, py, pz).applyMatrix4(chest).addScaledVector(V(sx, 0, sz), -turns).toArray());
        for (let i = turns; i >= 0; i--) {
            man.position.set(x - sx * i, state.y, z - sz * i);
            if (i === turns) fresh = true;
            drape(1 / 60, floor);
        }
    }

    return {
        root, ready, man, cloth, flash, eyes,
        get here() { return !!skin; },
        get at() { return man.position; },
        /** Drawn dot by dot as the game draws him (sprite.js): no line of his own, hardly any light on his edges, and every pose
         *  is held for as long as one picture of the game is. */
        get dots() { return dots; },
        set dots(on) {
            if (on === dots || !skin) return;
            dots = on;
            tick = -1;
            energy.value = on ? -.63 : 0;
            eyes.material.uniforms.uDots.value = Number(on);
            for (const line of lines) line.visible = !on;
            for (const mesh of [mantle, skin, eyes]) mesh.layers.set(on ? SPRITE : 0);
        },
        /** `fresh` is for when he turns up out of nowhere: the mantle is already flying the way it would be. */
        set(next, { fresh = false, time = 0, dt = 1 / 60, look = null, floor = .02 } = {}) {
            state = { ...state, ...next };
            if (!skin) return;
            if (fresh) { settle(floor); return; }
            if (reduce) return;
            // Off his shoulders in a stride, and drawn shut again as he stands up.
            const wanted = state.run > .3 || state.leap > .3 ? 1 : state.crouch > .72 ? 1 : 0;
            open += Math.sign(wanted - open) * Math.min(Math.abs(wanted - open), dt / (wanted ? .16 : .42));
            flash.value *= Math.exp(-dt * 4.2);
            const turned = !dots || held(time) !== tick;
            tick = held(time);
            if (turned) hold(time, look);
            else man.position.set(state.x, state.y, state.z);
            drape(Math.min(dt, .05), floor, turned);
            if (!turned) mantle.position.subVectors(man.position, pictured);
        },
    };
}
