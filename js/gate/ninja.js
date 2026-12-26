// Rogue, whole: his body, his hat over his hood with only the glasses showing, his fan, and a War Mantle that is real
// cloth. He runs the way he runs in the game, bent far forward with both arms thrown back, leaps onto his mark, lands low
// and stands up while the mantle falls shut around him.
//
// He is drawn from the front: +z is where he faces, his feet are on y = 0 and he is about one unit tall. `root` is the
// floor he runs on, in the same units.
import { makeCloth, smoothCloth } from './cloth.js';
import { solver } from './rig.js';

export const RUN = 2.35, CYCLE = .40, LEAP = .40, RISE = .74, HOP = .72;
const HIGH = .25, SLIDE = .10;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (value, from, to) => { const u = clamp01((value - from) / (to - from)); return u * u * (3 - 2 * u); };
const mix = (a, b, u) => a + (b - a) * u;

/** Where he is and how he holds himself, `age` seconds after he set off. He runs flat out, leaves the floor one stride
 *  short of his mark and comes down on it. All of it is here, so the timing can be read and tested by itself. */
export function dash(age, from, to) {
    const dx = to[0] - from[0], dz = to[2] - from[2], far = Math.hypot(dx, dz), ground = Math.max(0, far - HOP), off = ground / RUN;
    const hop = clamp01((age - off) / LEAP), since = age - off - LEAP, slide = Math.min(SLIDE, far - ground);
    const gone = age < off ? age * RUN : ground + hop * (far - ground - slide) + (1 - (1 - clamp01(since / .22)) ** 3) * slide, u = far ? gone / far : 1;
    return {
        x: from[0] + dx * u, y: mix(from[1], to[1], hop) + 4 * HIGH * hop * (1 - hop), z: from[2] + dz * u,
        gone, heading: Math.atan2(dx, dz), hop,
        run: 1 - smooth(hop, 0, .30),
        leap: smooth(hop, 0, .30) * (since < 0 ? 1 : 0),
        crouch: since < 0 ? 0 : 1 - smooth(since, .16, RISE),
        turn: smooth(since, .10, RISE * .9), landed: since >= 0, done: since >= RISE,
    };
}

// --- the poses: numbers only, so any two can be mixed. Hands are measured from the shoulder, everything else from the floor.
const REST = {
    hip: [.014, -.012, 0], bend: [0, .06, .035], spine: [-.012, -.03, -.022], neck: [.02, .02, .01], head: [.05, .03, -.02],
    footL: [.086, .076, .118], footR: [-.116, .076, .150], toeL: [.10, -.49, .87], toeR: [-.34, -.49, .80], kneeL: [.14, 0, 1], kneeR: [-.30, 0, 1],
    handL: [.060, -.236, .014], handR: [-.064, -.230, .036], elbowL: [.7, 0, -1], elbowR: [-.7, 0, -1],
};
const LOW = {
    hip: [0, -.196, -.035], bend: [.34, .10, .02], spine: [.13, .03, 0], neck: [-.22, 0, 0], head: [-.34, -.04, 0],
    footL: [.120, .076, .250], footR: [-.128, .112, .018], toeL: [.16, -.49, .87], toeR: [-.12, -.86, .50], kneeL: [.42, .45, 1], kneeR: [-.75, .10, 1],
    handL: [.150, -.095, -.180], handR: [.030, -.248, .030], elbowL: [.8, .3, .1], elbowR: [-1, .1, .2],
};
const AIR = {
    hip: [0, .010, 0], bend: [.30, -.16, 0], spine: [.10, .06, 0], neck: [-.20, 0, 0], head: [-.26, 0, 0],
    footL: [.074, .262, .268], footR: [-.076, .205, -.200], toeL: [0, -.62, .78], toeR: [0, -.80, -.60], kneeL: [.10, .3, 1], kneeR: [-.10, 0, 1],
    handL: [.165, .035, -.180], handR: [-.165, .035, -.180], elbowL: [.7, -.5, 0], elbowR: [-.7, -.5, 0],
};
// One foot through one stride: on the floor under him, up behind him, past his knee and down again. [share of the stride, z, y, toe y, toe z]
const STEP = [[0, .120, .076, -.42, .90], [.16, -.030, .076, -.49, .87], [.32, -.178, .100, -.86, .50], [.50, -.245, .262, -.88, -.48], [.68, -.060, .286, -.98, .10], [.86, .150, .190, -.55, .83], [1, .120, .076, -.42, .90]];
function step(p) {
    let i = 0;
    while (p > STEP[i + 1][0]) i++;
    const n = STEP.length - 1, at = (k) => STEP[k < 0 ? n - 1 : k > n ? 1 : k], [a, b, c, d] = [at(i - 1), STEP[i], STEP[i + 1], at(i + 2)], u = (p - b[0]) / (c[0] - b[0]);
    // His foot stays flat while it carries him: that part is straight, the rest is a curve through the marks.
    return [1, 2, 3, 4].map((k) => p < .16 ? mix(b[k], c[k], u) : .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3));
}
/** Both feet and the sway of his body at one moment of the run. */
export function stride(phase) {
    const turn = phase * Math.PI * 2, sway = Math.sin(turn), [l, r] = [step(((phase % 1) + 1) % 1), step(((phase + .5) % 1 + 1) % 1)], flap = Math.cos(turn * 2) * .022;
    return {
        hip: [0, -.052 - .021 * Math.cos(turn * 2 - .9), 0], bend: [.44, sway * .17, .03 * sway], spine: [.175, -sway * .085, 0], neck: [-.28, 0, 0], head: [-.32, sway * .05, 0],
        footL: [.062, l[1], l[0]], footR: [-.062, r[1], r[0]], toeL: [.02, l[2], l[3]], toeR: [-.02, r[2], r[3]], kneeL: [.16, 0, 1], kneeR: [-.16, 0, 1],
        handL: [.135, -.030 + flap, -.215], handR: [-.135, -.030 - flap, -.215], elbowL: [.7, -.5, .1], elbowR: [-.7, -.5, .1],
    };
}
const KEYS = Object.keys(REST);
export function blend(parts) {
    const out = {};
    for (const key of KEYS) out[key] = [0, 1, 2].map((a) => parts.reduce((sum, [pose, w]) => sum + pose[key][a] * w, 0));
    return out;
}

// The mantle: closed it goes all the way round him and meets in front, open it hangs from shoulder to shoulder.
const COLS = 25, ROWS = 9, SHUT = 3.12, OPEN = 1.30, MIDDLE = .118, PLEATS = 6;
const ring = (angle, row) => {
    const u = row / (ROWS - 1), y = row === 0 ? .602 : row === 1 ? .572 : mix(.572, .232, (row - 1) / (ROWS - 2));
    const down = Math.max(0, (row - 1) / (ROWS - 2)), pleat = 1 + .11 * down * Math.cos(angle * PLEATS + .5);
    const wide = (row === 0 ? .165 : mix(.204, .272, down ** .85)) * pleat, deep = (row === 0 ? .088 : mix(.110, .190, down ** .85)) * pleat;
    return [Math.sin(angle) * wide, y - .010 * Math.cos(angle * PLEATS + .5) * u, MIDDLE - Math.cos(angle) * deep];
};
const around = (c, reach) => (c / (COLS - 1) * 2 - 1) * reach;
// His fan lies over it, across his back, and holds it down along one line.
const FAN = { y: .455, along: [.581, .814], half: .445, wide: .088, inner: -.060, tilt: .04 };

const CLOTH = '#3a3344', FOLD = '#211c29', SHEEN = '#4c445a', TRIM = '#6b6078', LINING = '#17131c';

export function makeNinja(T, models, { reduce = false } = {}) {
    const root = new T.Group(), man = new T.Group(), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    root.visible = false;
    root.add(man);
    const cloth = makeCloth({ cols: COLS, rows: ROWS, cut: (c, r) => ring(around(c, SHUT), r) });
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
    const flash = { value: 0 }, energy = { value: 0 };
    {
        const { ink, hull } = models.style(mantle, { width: .0062, rim: .62, emission: 0, black: true, energy });
        hull.frustumCulled = false;
        ink.side = T.BackSide;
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
                .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * .42;')}`;
        };
        const key = material.customProgramCacheKey();
        material.customProgramCacheKey = () => `${key}-mantle`;
    }

    // --- his body: the joints live outside the room, in his own space, so a pose is the same wherever he is running
    const B = {}, rig = new T.Group(), rest = [], binds = {};
    let aim, reach, skin = null, chestBack = null;
    const ready = models.optional('/assets/gate/rogue-war.glb').then((gl) => {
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
        const { ink } = models.style(skin, { width: .0062, rim: .62, emission: .42, black: true, energy });
        ink.needsUpdate = true;
        const { material } = skin, before = material.onBeforeCompile;
        material.onBeforeCompile = (shader, renderer) => {
            before(shader, renderer);
            shader.uniforms.uFlash = flash;
            // The two lenses are the only thing on him that shines by itself.
            shader.fragmentShader = `uniform float uFlash;\n${shader.fragmentShader.replace('#include <emissivemap_fragment>', `
                #include <emissivemap_fragment>
                float lens = smoothstep(.10, .20, diffuseColor.b - diffuseColor.r) * smoothstep(.25, .40, diffuseColor.b);
                totalEmissiveRadiance += lens * (vec3(.30, .24, .52) + vec3(.9, .9, 1.) * uFlash);`)}`;
        };
        const key = material.customProgramCacheKey();
        material.customProgramCacheKey = () => `${key}-lens`;
        for (const [name, bone] of Object.entries(B)) { rest.push([bone, bone.quaternion.clone(), bone.position.clone()]); binds[name] = bone.matrixWorld.clone(); }
        chestBack = binds.Spine2.clone().invert();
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
    }

    // --- the mantle on him
    const chest = new T.Matrix4(), unchest = new T.Matrix4(), seat = new T.Matrix4(), spot = V(), sewn = COLS * 2;
    const pins = new Float32Array(sewn * 3), pinsWas = new Float32Array(sewn * 3), round = new Float32Array(10 * 8), roundWas = new Float32Array(10 * 8), roundNow = new Float32Array(10 * 8);
    let clock = 0, fresh = true;
    /** Where the cloth is sewn to him and which parts of him it lies on, in the room, for the pose he is in. */
    function wear(open) {
        man.updateMatrix();
        chest.multiplyMatrices(man.matrix, seat.multiplyMatrices(B.Spine2.matrixWorld, chestBack));
        unchest.copy(chest).invert();
        const side = mix(SHUT, OPEN, open);
        for (let r = 0; r < 2; r++) for (let c = 0; c < COLS; c++) spot.set(...ring(around(c, side), r)).applyMatrix4(chest).toArray(pins, (r * COLS + c) * 3);
        let n = 0;
        const joint = (name, x = 0, y = 0, z = 0) => { spot.setFromMatrixPosition(B[name].matrixWorld); spot.x += x; spot.y += y; spot.z += z; return spot.applyMatrix4(man.matrix); };
        const body = (x, y, z) => spot.set(x, y, z).applyMatrix4(chest);
        const rod = (a, b, ra, rb) => { a().toArray(round, n); b().toArray(round, n + 3); round[n + 6] = ra; round[n + 7] = rb; n += 8; };
        for (const x of [-1, 1]) {
            rod(() => body(x * .052, .57, MIDDLE + .012), () => joint('Hips', x * .046, .01, -.012), .108, .122);
            const leg = x > 0 ? 'Left' : 'Right';
            rod(() => joint(leg + 'UpLeg'), () => joint(leg + 'Leg', 0, .02), .112, .110);
        }
        // His arms are inside it while it is shut and in front of it once it is open. In between it slips past them.
        const arms = Math.max(1 - open * 6, open * 6 - 5, 0);
        for (const leg of ['Left', 'Right']) {
            rod(() => joint(leg + 'Arm'), () => joint(leg + 'ForeArm'), .056 * arms, .048 * arms);
            rod(() => joint(leg + 'ForeArm'), () => joint(leg + 'Hand'), .048 * arms, .046 * arms);
            rod(() => joint(leg + 'Hand'), () => joint(leg + 'HandMiddle1'), .048 * arms, .040 * arms);
        }
        if (fresh) { pinsWas.set(pins); roundWas.set(round); fresh = false; }
    }
    /** His fan is slung over it: it never comes through from underneath. When he runs it flies up over the fan. */
    function underFan(now, k) {
        spot.set(now[k], now[k + 1], now[k + 2]).applyMatrix4(unchest);
        const y = spot.y - FAN.y, along = spot.x * FAN.along[0] + y * FAN.along[1], across = spot.x * FAN.along[1] - y * FAN.along[0], inner = FAN.inner + along * FAN.tilt;
        if (Math.abs(along) > FAN.half || Math.abs(across) > FAN.wide || spot.z > inner || spot.z < inner - .34) return;
        spot.z = inner;
        spot.applyMatrix4(chest).toArray(now, k);
    }
    let fast = 0, brake = 0;
    // A light draught while he stands, and a flutter that runs down the cloth when he is fast.
    const air = (x, y, z, i, push) => {
        const c = i % COLS, r = (i / COLS) | 0;
        push[0] = Math.sin(clock * 1.3 + y * 5) * .55;
        push[1] = Math.sin(clock * 1.9 + c) * .15 + Math.sin(clock * 31 - r * 1.05 + c * .55) * fast * 16;
        push[2] = Math.sin(clock * 1.7 + x * 4) * .7 + Math.cos(clock * 23 + c * .9) * fast * 6;
    };
    function drape(dt, floor) {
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
                shut: 1 - Math.min(1, open * 3), air, keep: fast < .35 ? underFan : undefined,
            });
        }
        pinsWas.set(pins);
        roundWas.set(round);
        smoothCloth(cloth, places, facing);
        shape.attributes.position.needsUpdate = shape.attributes.normal.needsUpdate = true;
    }

    // --- him, moment by moment
    let state = { x: 0, y: 0, z: 0, yaw: 0, run: 0, leap: 0, crouch: 0, phase: 0, speed: 0, glance: 0 }, open = 0;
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
        root, ready, man, cloth, flash,
        get here() { return !!skin; },
        get at() { return man.position; },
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
            hold(time, look);
            drape(Math.min(dt, .05), floor);
        },
    };
}
