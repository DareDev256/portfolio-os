// The ninja, whole: the hooded War Mantle with nothing but two eyes in the dark of it, and one of two outfits under it. The
// mantle is real cloth. He runs the way he runs in the game, bent far forward with both arms thrown back, leaps onto his
// mark, lands low and stands up while the mantle falls shut around him. What he does once he stands is in ninja-moves.js.
//
// He is built like his sprite: 44 dots tall, 20 of them hood, and one dot is `DOT`. +z is where he faces, his feet are on
// y = 0 and he is about one unit tall. `root` is the floor he runs on, in the same units.
import { makeCloth, smoothCloth } from './cloth.js';
import { finer } from './finer.js';
import { AIR, FALLS, LOW, MOVES, REST, TUCK, moveAt, round as turnsOver } from './ninja-moves.js';
import { solver } from './rig.js';
import { COLOURS, RAW, SPRITE, held } from './sprite.js';

export const RUN = 2.35, CYCLE = .40, LEAP = .40, RISE = .74, HOP = .72;
const HIGH = .25, SLIDE = .10, DOT = .0236, MIDDLE = .118, FALL = FALLS, HALF = RUN * CYCLE / 2, QUARTER = Math.PI / 2, WHOLE = Math.PI * 2;
/** How tall he is, in his own units. */
export const TALL = 1.034;
/** What he turns round when he turns over, above his feet, and how long he sits against a wall before he leaves it. */
export const WAIST = .46;
const GRIP = .09, TUMBLE = 40;
/** How long he takes to have his mantle in order again, how firm his hand on it is then, and which of the shapes it lies on are his arms. */
const DRAWN = .7, KEEP = .05, LOOSE = 4, EDGE = .45;
/** How far he leans back as he comes down in front of a wall: feet first, so his head never goes through it. */
const LEAN = .62;
/** His outfits: the file, the colours of him as a sprite, and his eyes: iris and its rim, and how much of a pupil there is. */
export const OUTFITS = {
    ninja: { model: '/assets/gate/rogue-hooded.glb', colours: COLOURS, eyes: { iris: [.60, .63, .68], rim: [.34, .36, .40], pupil: 1 } },
    raw: { model: '/assets/gate/raw-hooded.glb', colours: RAW, eyes: { iris: [.97, .97, .98], rim: [.80, .81, .84], pupil: 0 } },
};
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (value, from, to) => { const u = clamp01((value - from) / (to - from)); return u * u * (3 - 2 * u); };
const mix = (a, b, u) => a + (b - a) * u;

/** The way he takes. `stops` are [x, y, z, how, clear, turns]: 'run' there along the ground, 'hop' there and run on, 'land'
 *  there and stand up, 'dive' there and be gone, or run up a 'wall' that stands at x, as high as y. `clear` is how high over
 *  the higher end a jump goes; a hop that does not say so goes as high as it must to keep his pace. `turns` is how often he
 *  turns over in it, backwards; off a wall he is a quarter round already. It is all worked out before he sets off, so it can
 *  be read and tested by itself. */
export function course(from, stops) {
    const legs = [];
    let t = 0, gone = 0, last = from, tilt = 0;
    for (const [i, [x, y, z, how, height, turns = 0]] of stops.entries()) {
        const to = [x, y, z], [dx, dy, dz] = to.map((v, i) => v - last[i]), far = Math.hypot(dx, dz), clear = height ?? (how === 'hop' ? Math.max(.14, (far / RUN) ** 2 * FALL / 8) : HIGH);
        // Off a wall he goes backwards, and still looks the way he came.
        const leg = { how, from: last, to, far, t, gone, heading: far && !tilt ? Math.atan2(dx, dz) : legs.at(-1)?.heading ?? 0, tilt };
        if (how === 'run') Object.assign(leg, { span: far / RUN, adds: far });
        else if (how === 'wall') {
            // A quarter of a circle, as wide as he is away from it, takes him off the floor. Then it is straight up, slower and
            // slower, and he sits against it for a moment.
            const wide = Math.abs(dx), bend = wide * QUARTER, high = Math.max(.01, dy - wide);
            Object.assign(leg, { wide, bend: bend / RUN, climb: high / (RUN * .72), high, adds: bend + high });
            leg.span = leg.bend + leg.climb + GRIP;
        } else {
            // A jump is the way his middle takes. He turns over round it.
            leg.over = !!(tilt || turns);
            leg.ends = leg.over ? WHOLE * Math.sign(turns || 1) * Math.max(1, Math.abs(turns)) : stops[i + 1]?.[3] === 'wall' ? LEAN : 0;
            leg.starts = middle(last, leg.heading, tilt);
            leg.lands = middle(to, leg.heading, leg.ends);
            const rise = leg.lands[1] - leg.starts[1];
            leg.up = Math.sqrt(2 * FALL * (clear + Math.max(0, rise)));
            leg.span = leg.up / FALL + Math.sqrt(2 * (clear + Math.max(0, -rise)) / FALL);
            leg.slide = how === 'land' ? Math.min(SLIDE, far) : 0;
            // He comes down on the foot whose turn it is.
            leg.adds = how === 'hop' ? Math.max(Math.floor(gone / HALF) + 1, Math.round((gone + far) / HALF)) * HALF - gone : far;
        }
        legs.push(leg);
        t += leg.span;
        gone += leg.adds;
        last = to;
        tilt = how === 'wall' ? QUARTER : leg.over ? 0 : leg.ends ?? 0;
    }
    const end = legs.at(-1), stands = end.how === 'land';
    return {
        /** When he is there, and when he has stood up. */
        lands: t, lasts: t + (stands ? RISE : 0), legs,
        at(age) {
            let i = 0;
            while (i < legs.length - 1 && age >= legs[i + 1].t) i++;
            const leg = legs[i], { how, from: a, to: b, far, t: began, span, up, slide = 0, gone: before, adds, heading: way, tilt } = leg, since = age - began, u = span ? clamp01(since / span) : 1;
            const pose = { hop: 0, run: 1, leap: 0, crouch: 0, tuck: 0, turn: 0, pitch: 0, landed: false, done: false, over: false };
            if (how === 'run') {
                // He goes down a little into the first step after a jump.
                pose.crouch = i ? .5 * Math.sin(Math.PI * clamp01(since / .17)) : 0;
                pose.run = 1 - pose.crouch;
                return { ...pose, x: mix(a[0], b[0], u), y: mix(a[1], b[1], u), z: mix(a[2], b[2], u), gone: before + adds * u, heading: way, floor: mix(a[1], b[1], u) };
            }
            if (how === 'wall') {
                const side = Math.sign(b[0] - a[0]) || 1, bent = clamp01(since / leg.bend), v = clamp01((since - leg.bend) / leg.climb), up_ = v + .389 * v * (1 - v), round = bent * QUARTER;
                pose.crouch = .85 * smooth(since, leg.bend + leg.climb * .62, leg.bend + leg.climb + GRIP * .5);
                pose.run = 1 - pose.crouch;
                return { ...pose, x: b[0] - side * leg.wide * (1 - Math.sin(round)), y: a[1] + leg.wide * (1 - Math.cos(round)) + leg.high * up_, z: mix(a[2], b[2], u), pitch: mix(tilt, QUARTER, bent), gone: before + leg.wide * round + leg.high * up_, heading: way, floor: -9 };
            }
            const down = since - span, was = legs[i - 1]?.heading ?? way, next = legs[i + 1]?.heading ?? way;
            const glide = far ? (1 - (1 - clamp01(down / .22)) ** 3) * slide : 0, along = far ? (u * (far - slide) + glide) / far : u;
            pose.hop = u;
            pose.pitch = u < 1 ? tilt + (leg.ends - tilt) * (leg.ends ? turnsOver(u) : 0) : 0;
            // If a jump is the first thing he does, he is in the air already when he turns up.
            const off = i ? smooth(u, 0, .30) : 1, small = leg.over ? smooth(u, .10, .32) * (1 - smooth(u, .60, .86)) : 0;
            pose.tuck = down < 0 ? small * off : 0;
            pose.leap = off * (how === 'hop' ? 1 - smooth(u, .80, 1) : down < 0 ? 1 : 0) - pose.tuck;
            // He pushes himself off a wall from where he sat against it.
            pose.run = tilt ? .15 * (1 - off) : how === 'hop' ? 1 - pose.leap - pose.tuck : 1 - off;
            if (tilt) pose.crouch = .85 * (1 - off);
            if (how === 'land') Object.assign(pose, { crouch: down < 0 ? pose.crouch : 1 - smooth(down, .16, RISE), turn: smooth(down, .10, RISE * .9), landed: down >= 0, done: down >= RISE });
            const heading = mix(mix(was, way, smooth(u, 0, .34)), next, how === 'hop' ? smooth(u, .60, 1) : 0);
            const [x, y, z] = feet([0, 1, 2].map((k) => k !== 1 ? mix(leg.starts[k], leg.lands[k], along) : u < 1 ? leg.starts[1] + up * since - FALL * since * since / 2 : leg.lands[1]), way, pose.pitch);
            // Another way round than he came: he turns in the air, and shows his face doing it.
            return { ...pose, x, y, z, gone: before + adds * u, over: how === 'dive' && down >= 0, heading, floor: Math.min(y, b[1]) };
        },
    };
}
/** Where his middle is when his feet are at `p` and he has turned over by `pitch`, and the other way round. */
const lever = (heading, pitch) => { const c = Math.cos(pitch), s = Math.sin(pitch), ahead = MIDDLE * c - WAIST * s; return [Math.sin(heading) * ahead, WAIST * c + MIDDLE * s, Math.cos(heading) * ahead]; };
const middle = (p, heading, pitch) => lever(heading, pitch).map((v, k) => p[k] + v);
const feet = (p, heading, pitch) => lever(heading, pitch).map((v, k) => p[k] - v);
/** Straight to his mark: he runs flat out, leaves the ground one stride short of it and comes down on it. */
export function straight(from, to) {
    const dx = to[0] - from[0], dz = to[2] - from[2], far = Math.hypot(dx, dz), ground = far - HOP;
    return course(from, ground > 0 ? [[from[0] + dx * ground / far, from[1], from[2] + dz * ground / far, 'run'], [...to, 'land']] : [[...to, 'land']]);
}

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
const COLS = 25, ROWS = 9, SHUT = 3.12, OPEN = 1.30, PLEATS = 6;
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

const CLOTH = '#373a3f', FOLD = '#25282b', SHEEN = '#424549', TRIM = '#4b4e52', LINING = '#202226';

// His eyes, in dots: how far from the middle, how high above his chin, and how wide. The rest of his face stays dark.
const EYES = `
    varying vec2 vDot;
    uniform vec2 uLook;
    uniform vec3 uIris, uRim;
    uniform float uShut, uShine, uDots, uPupil;
    void main() {
        float way = sign(vDot.x), open = 1. - uShut;
        vec2 p = vec2(abs(vDot.x) - 2.55, vDot.y - 6.35);
        // As a sprite: three dots a side, the outer one white, the other two the colour of his eyes.
        if (uDots > .5) {
            p.y += .05;
            if (abs(p.x) > 1.55 || abs(p.y) > mix(.30, .78, step(.5, open))) discard;
            gl_FragColor = vec4(open < .5 ? vec3(.05) : p.x + uLook.x * way * .9 > .62 ? vec3(.95, .95, .945) : uIris + uShine * .3, 1.);
            return;
        }
        p = vec2(p.x * .985 + p.y * .174, p.y * .985 - p.x * .174);
        float u = p.x / 1.62;
        float top = mix(-.30, .46 - .30 * max(0., -u) * max(0., -u), open), low = -.30 - .36 * open * sqrt(max(0., 1. - u * u));
        vec2 soft = vec2(fwidth(p.x) / 1.62, fwidth(p.y)) * .8 + .0001;
        float eye = smoothstep(1. + soft.x, 1. - soft.x, abs(u)) * smoothstep(-soft.y, soft.y, top - p.y) * smoothstep(-soft.y, soft.y, p.y - low) * step(.06, open);
        vec2 c = p - vec2(-.34 + uLook.x * way * .62, -.06 + uLook.y * .22);
        float r = length(c), iris = smoothstep(.80 + soft.y, .80 - soft.y, r), rim = smoothstep(.60 - soft.y, .60 + soft.y, r), pupil = smoothstep(.23 + soft.y, .23 - soft.y, r);
        vec3 color = mix(vec3(.90, .90, .92), mix(uIris, uRim, rim * .7), iris);
        color = mix(color, vec3(.07, .075, .085), pupil * uPupil);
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
    const flash = { value: 0 }, energy = { value: 0 };
    {
        const { hull } = models.style(mantle, { width: .0062, rim: .46, emission: 0, black: true, plain: true, energy });
        hull.frustumCulled = false;
        mantle.userData.line = hull;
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
                // His hood throws its shadow on his shoulders, lower on the side the lamp does not reach.
                float under = .150 + .050 * cos((vHem.x - .80) * 6.2832) + .010 * sin(vHem.x * 44.);
                diffuseColor.rgb *= mix(.52, 1., smoothstep(under - .010, under + .010, vHem.y));
                // Inside it is dark, but it is cloth: the folds are there too, and it gets darker towards his neck.
                if (!gl_FrontFacing) diffuseColor.rgb = ${c(LINING)} * smoothstep(.0030, .0050, hem) * mix(1., .62, wedge) * mix(.45, 1., smoothstep(.10, .70, vHem.y));`)
                .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * .46;')}`;
        };
        const key = material.customProgramCacheKey();
        material.customProgramCacheKey = () => `${key}-mantle`;
    }

    // --- his eyes lie on his face, two dots inside the hood
    const eyes = new T.Mesh(new T.PlaneGeometry(9.6, 3.4, 8, 3).translate(0, 6.3, 0), new T.ShaderMaterial({
        uniforms: { uLook: { value: new T.Vector2() }, uShut: { value: 0 }, uShine: flash, uDots: { value: 0 }, uIris: { value: V(.6, .63, .68) }, uRim: { value: V(.34, .36, .4) }, uPupil: { value: 1 } }, transparent: true, depthWrite: false, fragmentShader: EYES,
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

    // --- his bodies, one for each outfit: the joints live outside the room, in his own space, so a pose is the same wherever
    // he is running. The mantle, the hood's eyes and every pose are shared, because every body is built on the same joints.
    const bodies = {}, loads = {};
    let B = {}, rest = [], body = null, skin = null, rig = null, aim, reach, chestBack = null, headBack = null, soles = null, dots = false;
    /** Fetches an outfit. He goes on wearing the one he has until he is told to change. */
    const bring = (name) => loads[name] ??= models.optional(OUTFITS[name].model).then((gl) => {
        if (!gl) return null;
        const made = { name, rig: new T.Group(), B: {}, rest: [], skin: null };
        made.rig.add(gl.scene);
        gl.scene.traverse((node) => {
            if (node.name.startsWith('mixamorig')) made.B[node.name.replace(/^mixamorig:?/, '')] = node;
            if (node.isSkinnedMesh) made.skin = node;
        });
        made.rig.updateMatrixWorld(true);
        const { skin: mesh } = made;
        mesh.removeFromParent();
        mesh.position.set(0, 0, 0);
        mesh.quaternion.identity();
        mesh.scale.setScalar(1);
        man.add(mesh);
        mesh.bindMode = 'detached';
        mesh.updateMatrixWorld(true);
        // Seen this close the round of his hood had corners.
        finer(T, mesh, { bone: made.B.Head, longest: DOT * 1.05 });
        made.line = models.style(mesh, { width: .0062, rim: .46, emission: .46, black: true, plain: true, energy }).hull;
        mesh.frustumCulled = false;
        mesh.visible = made.line.visible = false;
        for (const bone of Object.values(made.B)) made.rest.push([bone, bone.quaternion.clone(), bone.position.clone()]);
        made.chestBack = made.B.Spine2.matrixWorld.clone().invert();
        made.headBack = made.B.Head.matrixWorld.clone().invert();
        // Which way is across his foot while he stands flat on it, as the foot itself sees it.
        made.soles = Object.fromEntries(['Left', 'Right'].map((side) => {
            const foot = made.B[side + 'Foot'], way = made.B[side + 'ToeBase'].getWorldPosition(V()).sub(foot.getWorldPosition(V()));
            return [side, V(way.z, 0, -way.x).normalize().applyQuaternion(foot.getWorldQuaternion(new T.Quaternion()).invert())];
        }));
        Object.assign(made, solver(T, made.B));
        return bodies[name] = made;
    });
    /** Puts an outfit on that has been fetched. The mantle stays as it hangs. */
    function dress(name) {
        const next = bodies[name];
        if (!next || next === body) return false;
        if (body) body.skin.visible = body.line.visible = false;
        ({ B, rest, rig, skin, aim, reach, chestBack, headBack, soles } = body = next);
        const { eyes: { iris, rim, pupil } } = OUTFITS[name], { uIris, uRim, uPupil } = eyes.material.uniforms;
        uIris.value.set(...iris);
        uRim.value.set(...rim);
        uPupil.value = pupil;
        skin.visible = true;
        skin.layers.set(dots ? SPRITE : 0);
        body.line.visible = !dots;
        tick = -1;
        return true;
    }
    const ready = bring('ninja').then(() => { if (dress('ninja')) settle(); });

    const wp = (name) => B[name].getWorldPosition(V()), euler = new T.Euler(), spin = new T.Quaternion(), above = new T.Quaternion();
    /** Turns a joint about the room's own axes, whatever way the joint itself points. */
    function swing(bone, [x, y, z]) {
        spin.setFromEuler(euler.set(x, y, z, 'YXZ'));
        bone.parent.getWorldQuaternion(above);
        bone.quaternion.premultiply(above).premultiply(spin).premultiply(above.invert());
    }
    const toe = V(), flat = V(), side = V(), tipped = V();
    /** A foot that is set down lies flat, whichever way it points: the leg above it leans, and took it onto its edge. */
    function level(foot, sole, way) {
        toe.set(...way).normalize();
        const down = smooth(Math.hypot(toe.x, toe.z), .55, .80);
        if (!down) return;
        side.copy(sole).applyQuaternion(foot.getWorldQuaternion(spin));
        side.addScaledVector(toe, -side.dot(toe));
        flat.set(toe.z, 0, -toe.x);
        spin.setFromAxisAngle(toe, Math.atan2(tipped.crossVectors(side, flat).dot(toe), side.dot(flat)) * down);
        foot.parent.getWorldQuaternion(above);
        foot.quaternion.premultiply(above).premultiply(spin).premultiply(above.invert());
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
            level(B[side + 'Foot'], soles[side], p['toe' + s]);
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
    // Where every point of it hangs while he stands there, and how firmly he has it in hand: nothing while it flies, all of it a
    // moment after he has drawn it shut. Left to itself it stayed where a flip had thrown it, inside out or behind his arm.
    const home = new Float32Array(COLS * ROWS * 3);
    let hand = 0;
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
            rod(() => body(x * .056, .500, MIDDLE + .004), () => joint('Hips', x * .052, .02, 0), .096, .124);
            const leg = x > 0 ? 'Left' : 'Right';
            rod(() => joint(leg + 'UpLeg', x * .012), () => joint(leg + 'Leg', x * .010, .02), .128, .110);
        }
        // His arms are inside it while it is shut and in front of it once it is open. In between it slips past them.
        const arms = Math.max(1 - open * 6, open * 6 - 5, 0);
        for (const leg of ['Left', 'Right']) {
            rod(() => joint(leg + 'Arm'), () => joint(leg + 'ForeArm'), .054 * arms, .064 * arms);
            rod(() => joint(leg + 'ForeArm'), () => joint(leg + 'Hand'), .064 * arms, .058 * arms);
            rod(() => joint(leg + 'Hand'), () => joint(leg + 'HandMiddle1'), .056 * arms, .054 * arms);
        }
        if (fresh) { pinsWas.set(pins); roundWas.set(round); fresh = false; }
        if (hand) for (let i = 0; i < home.length; i += 3) spot.fromArray(cloth.pattern, i).applyMatrix4(chest).toArray(home, i);
    }
    let fast = 0, brake = 0, gust = 0, tumble = 0, neat = true;
    // From his head to his feet, whatever way up he is.
    const along = V();
    // A light draught while he stands, and a flutter that runs down the cloth when he is fast.
    const air = (x, y, z, i, push) => {
        const c = i % COLS, r = (i / COLS) | 0;
        push[0] = Math.sin(clock * 1.3 + y * 5) * .55;
        push[1] = Math.sin(clock * 1.9 + c) * .15 + Math.sin(clock * 31 - r * 1.05 + c * .55) * fast * 16;
        push[2] = Math.sin(clock * 1.7 + x * 4) * .7 + Math.cos(clock * 23 + c * .9) * fast * 6;
        // Now and then a gust that goes across him from one side to the other.
        const blow = hand * Math.max(0, Math.sin(clock * .74 - (x - man.position.x) * 2.2)) ** 6 * r / ROWS;
        push[0] += blow * (4.6 + 2 * Math.sin(clock * 9 - c * .7));
        push[1] += blow * (2 + 2.4 * Math.sin(clock * 11 + c * .9 - r));
        // Turning over he takes the mantle round with him. Left to itself it comes down over his head.
        for (let k = 0; tumble && k < 3; k++) push[k] += along.getComponent(k) * TUMBLE * tumble;
        if (!gust) return;
        // It comes up from the ground, and out, in waves.
        const wave = .75 + .25 * Math.sin(clock * 27 - r * .8 + c * 1.1), ax = x - man.position.x, az = z - man.position.z, far = Math.hypot(ax, az) || 1;
        push[0] += ax / far * 7 * gust * wave;
        push[1] += 19 * gust * wave * Math.min(1, r / 4);
        push[2] += az / far * 7 * gust * wave;
    };
    function drape(dt, floor, show = true) {
        // In a quick turn he has it by the edge. Thrown open it is on its own.
        const firm = open > .5 || gust ? 0 : neat ? 1 : EDGE;
        hand = firm > hand ? Math.min(firm, hand + dt / DRAWN) : firm;
        wear(open);
        const steps = Math.min(5, Math.max(1, Math.ceil(dt * 100))), h = dt / steps, goal = clamp01(state.speed / RUN);
        // It lets out behind him as he gets up to speed and comes back as he stops.
        fast += (goal - fast) * (1 - Math.exp(-dt * 9));
        brake = state.crouch;
        along.set(0, -1, 0).applyQuaternion(man.quaternion);
        tumble = (1 + along.y) / 2;
        for (let s = 1; s <= steps; s++) {
            const u = s / steps;
            clock += h;
            for (let i = 0; i < round.length; i++) roundNow[i] = roundWas[i] + (round[i] - roundWas[i]) * u;
            cloth.step(h, {
                pins, pinsWas, u, round: roundNow, floor, gravity: mix(8.5, 2.2, fast) * (1 - gust * .8) * (1 - tumble), drag: mix(6.4, 15, brake), gather: open * .34, long: 1 + fast * .42,
                shut: 1 - Math.min(1, open * 3), air, home, keep: KEEP * hand * hand, loose: LOOSE,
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
    const STILL = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, run: 0, leap: 0, crouch: 0, tuck: 0, phase: 0, speed: 0, glance: 0, act: null };
    let state = { ...STILL }, open = 0, tick = -1;
    const waist = V(0, WAIST, MIDDLE), over = new T.Quaternion(), upright = V(0, 1, 0), across = V(1, 0, 0);
    function hold(time, look) {
        const act = state.act && moveAt(state.act.name, state.act.t), stands = Math.max(0, 1 - state.run - state.leap - state.crouch - state.tuck), breath = reduce ? 0 : Math.sin(time * 1.7);
        const p = act ? act.pose : blend([[REST, stands], [LOW, state.crouch], [AIR, state.leap], [TUCK, state.tuck], [stride(state.phase), state.run]]);
        // In a move he has eyes for nothing else, but he goes into it and comes out of it breathing.
        const still = act ? 1 - smooth(state.act.t, 0, .15) * (1 - smooth(state.act.t, MOVES[state.act.name].ends - .3, MOVES[state.act.name].ends)) : stands;
        gust = act?.wind ?? 0;
        neat = act?.neat ?? true;
        p.hip[1] += breath * .0035 * still;
        p.spine[0] += breath * .010 * still;
        // His weight goes from one leg to the other and back, never quite the same way, and his shoulders make up for it.
        const lean = reduce ? 0 : (Math.sin(time * .47) * .7 + Math.sin(time * 1.13 + 1) * .3) * still;
        p.hip[0] += lean * .011;
        p.bend[2] += lean * .024;
        p.spine[2] -= lean * .013;
        p.head[2] += lean * .018;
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
        eyes.material.uniforms.uShut.value = reduce ? 0 : Math.max(blink(1.2), Math.floor(time / 4.1) % 3 === 1 ? blink(1.46) : 0, (state.run + state.leap) * .30, state.crouch * .22, act ? .28 * (1 - still) : 0);
        // He turns over round his middle, not round his feet. On the way that is counted in already (see `course`).
        man.quaternion.setFromAxisAngle(upright, state.yaw + (act?.yaw ?? 0));
        man.position.set(state.x, state.y + (act?.lift ?? 0), state.z);
        if (act?.pitch) man.position.add(spot.copy(waist).applyQuaternion(man.quaternion));
        man.quaternion.multiply(over.setFromAxisAngle(across, -(state.pitch + (act?.pitch ?? 0))));
        if (act?.pitch) man.position.sub(spot.copy(waist).applyQuaternion(man.quaternion));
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
        root, ready, man, cloth, flash, eyes, bring, dress,
        get here() { return !!skin; },
        /** How far he is off the ground in a move. */
        get lift() { return state.act ? moveAt(state.act.name, state.act.t).lift : 0; },
        /** What he is wearing, and whether he has something else to wear. */
        get outfit() { return body?.name; },
        has: (name) => !!bodies[name],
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
            mantle.userData.line.visible = body.line.visible = !on;
            for (const mesh of [mantle, skin, eyes]) mesh.layers.set(on ? SPRITE : 0);
        },
        /** `fresh` is for when he turns up out of nowhere: the mantle is already flying the way it would be. */
        set(next, { fresh = false, time = 0, dt = 1 / 60, look = null, floor = .02 } = {}) {
            state = { ...STILL, ...next };
            if (!skin) return;
            if (fresh) { settle(floor); return; }
            if (reduce) return;
            // Off his shoulders in a stride, and drawn shut again as he stands up.
            const wanted = Number(state.act ? moveAt(state.act.name, state.act.t).open : state.run > .3 || state.leap + state.tuck > .3 || state.crouch > .72);
            open += Math.sign(wanted - open) * Math.min(Math.abs(wanted - open), dt / (wanted ? .16 : .42));
            flash.value *= Math.exp(-dt * 4.2);
            const turned = !dots || held(time) !== tick;
            tick = held(time);
            if (turned) hold(time, look);
            else {
                // Between two pictures he goes on, but his picture does not turn: his middle is what goes on.
                man.position.set(state.x, state.y, state.z);
                if (state.pitch || man.quaternion.x) {
                    across.set(1, 0, 0);
                    man.position.add(spot.copy(waist).applyAxisAngle(across, -state.pitch).applyAxisAngle(upright, state.yaw)).sub(spot.copy(waist).applyQuaternion(man.quaternion));
                }
            }
            drape(Math.min(dt, .05), floor, turned);
            if (!turned) mantle.position.subVectors(man.position, pictured);
        },
    };
}
