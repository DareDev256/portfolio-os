// The Nin corner of the Work room. The gold plaque goes up in smoke, the game's star spins in, and the ninja leaps out from
// behind the picture somebody picked, runs along the edge of the page as the sprite he is in the game, over his own stone and
// up the side of the window, turns over in the air, lands on the stone and stands there in the round: the hooded War Mantle and
// two eyes. Left alone he trains: signs with both hands that end in smoke and his other outfit, a flip, a round of blows. Tap
// him and he is a log in a puff of smoke, comes running back in that other outfit and kicks it off his stone. He leaves the
// same way.
//
// Everything is one unit tall and stands on y = 0; scene.js puts it where the plaque hangs. His body is in rogue.js.
import { makeTraining } from './ninja-moves.js';
import { CYCLE, RUN, course, straight } from './ninja.js';
import { makeSmoke } from './smoke.js';

const LOG_LIFE = .92, SIZE = .98, FACE = .20, COVER = .05, FLIGHT = .34, WAITS = 2.4;
/** How long after he is called he turns up, and how long the smoke has the floor to itself after a tap. */
export const COMES = .16, BACK = .42;
/** The moment in his signs when he is somebody else, behind the smoke. */
const CHANGES = .97;

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (value, from, to) => { const u = clamp01((value - from) / (to - from)); return u * u * (3 - 2 * u); };

/** What stands on this wall at a moment, so the timing can be read and tested without a graphics card. The stone
 *  goes down with the star, before the next picture is hung: it never stands in front of someone else's poster. */
export function beat(phase, age) {
    if (phase === 'away') return { star: 0, log: 0, stone: 0, plaque: 1 };
    if (phase === 'arrive') return { star: smooth(age, .06, .62), log: 0, stone: smooth(age, 0, .24), plaque: age < .07 ? 1 : 0 };
    return { star: 1 - smooth(age, .30, LOG_LIFE - .1), log: age < COVER ? 0 : 1 - smooth(age, LOG_LIFE - .16, LOG_LIFE), stone: 1 - smooth(age, LOG_LIFE - .26, LOG_LIFE), plaque: age > LOG_LIFE ? 1 : 0 };
}
/** The log he leaves behind, `age` seconds after the smoke: it tumbles once and lands standing. `kick` is how long ago he
 *  kicked it away, or null, and `waits` is how long it stands there for him. Heights are above whatever it fell on. */
export function fallenLog(age, kick = null, from = 0, waits = WAITS) {
    if (kick !== null) return { x: kick * 3.4, y: .31 + kick * 2.3 - kick * kick * 4.2, turn: .06 - kick * 15, gone: kick >= FLIGHT };
    const toss = clamp01((age - COVER) / .36);
    return { x: 0, y: .31 + Math.sin(Math.PI * toss) * .30 + from * (1 - toss), turn: (1 - toss) * -4.4 + .06, gone: age >= waits };
}

const canvasTexture = (T, w, h, paint) => {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    paint(canvas.getContext('2d'), w, h);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return map;
};

/* The star from the game's logo: four steel arms with a ridge down each one, a round bite between
 * them and a hollow hub. Flat facets, so each side catches the light by itself as it turns. */
function starGeometry(T) {
    const out = [], tone = [], hub = .27, high = .115, bite = .085, notch = .43;
    const at = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2;
        for (const side of [1, -1]) {
            const edge = a + side * Math.PI / 4, centre = at(notch, edge, 0);
            const arc = Array.from({ length: 6 }, (_, i) => {
                // From the arm's cutting edge, round the bite, to the hub side of it.
                const turn = edge - side * (.42 + i / 5 * 2.72);
                return [centre[0] + Math.cos(turn) * bite, centre[1] + Math.sin(turn) * bite, i / 5 * high * .42];
            });
            for (const face of [1, -1]) {
                const fan = [at(hub, a, high), at(1.02, a, 0), ...arc, at(hub, edge, high * .62)].map(([x, y, z]) => [x, y, z * face]);
                for (let i = 1; i < fan.length - 1; i++) {
                    const tri = [fan[0], fan[i], fan[i + 1]];
                    out.push(...(side * face > 0 ? tri : [tri[0], tri[2], tri[1]]).flat());
                    // One bright side and one grey side to every arm, as it is painted in the logo.
                    const shade = side > 0 ? 1 : .36;
                    for (let n = 0; n < 9; n++) tone.push(shade);
                }
            }
        }
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(out, 3));
    shape.setAttribute('color', new T.Float32BufferAttribute(tone, 3));
    shape.computeVertexNormals();
    return shape;
}

/* The painted ring behind the star: red at the sides, yellow at the top and bottom, thin brush lines. */
const ringPaint = (ctx, w, h) => {
    const run = ctx.createLinearGradient(0, 0, w, 0);
    for (const [stop, color] of [[0, '#ff4a12'], [.12, '#ff7a1c'], [.25, '#ffc93a'], [.40, '#ff8a20'], [.5, '#ff4a12'], [.63, '#ff8d22'], [.75, '#ffc93a'], [.88, '#ff7a1c'], [1, '#ff4a12']]) run.addColorStop(stop, color);
    ctx.fillStyle = run;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#7a2c0a66';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) ctx.lineTo(x, h * (.14 + i * .17) + Math.sin(x * .019 + i * 2.1) * h * .05);
        ctx.stroke();
    }
};

const barkPaint = (ctx, w, h) => {
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
        const x = (i * 37 + i * i * 5) % w, top = (i * 53) % h, tall = 24 + (i * 29) % 90;
        ctx.fillStyle = i % 3 ? '#4d2b14' : '#a06a3a';
        ctx.fillRect(x, top, 2 + i % 3, tall);
    }
};
const woodPaint = (ctx, w, h) => {
    ctx.fillStyle = '#e2b67a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#a8713b';
    ctx.lineWidth = 3;
    for (let r = 8; r < w * .5; r += 11) { ctx.beginPath(); ctx.arc(w / 2 + r * .05, h / 2, r, 0, Math.PI * 2); ctx.stroke(); }
};

/** The low stone everything on this wall stands on, with one thin line of the logo's orange let into its edge. */
export function makeStone(T, models, parent) {
    const base = new T.Group();
    parent.add(base);
    const stone = new T.Mesh(new T.CylinderGeometry(.33, .37, .10, 40), new T.MeshStandardMaterial({ color: '#3a3346' }));
    stone.position.y = .05;
    base.add(stone);
    models.style(stone, { width: .008, rim: .42, emission: .10 });
    const lip = new T.Mesh(new T.RingGeometry(.292, .306, 48), new T.MeshBasicMaterial({ color: '#ff8a20' }));
    lip.rotation.x = -Math.PI / 2;
    lip.position.y = .1015;
    base.add(lip);
    return { base, setTheme(gray) { lip.material.color.set(gray ? '#c65a10' : '#ff8a20'); } };
}

/** `rogue` is him, see rogue.js. He is only borrowed: when he is wanted in another room this one lets him go. */
export async function makeShrine(T, models, rogue, { reduce = false } = {}) {
    const { ninja, dust } = rogue, smoke = makeSmoke(T);
    const root = new T.Group();
    root.visible = false;
    const steel = new T.MeshStandardMaterial({ color: '#f3f3f6', metalness: .12, roughness: .40, flatShading: true, vertexColors: true });
    const mesh = (geometry, material, parent = root) => { const made = new T.Mesh(geometry, material); parent.add(made); return made; };
    const stone = makeStone(T, models, root);

    // The star leans the way it leans in the logo: one arm out over the ring, the opposite one behind it.
    const star = new T.Group(), blade = new T.Group();
    star.position.set(0, .66, -.20);
    root.add(star);
    const ring = mesh(new T.TorusGeometry(.40, .048, 10, 72), new T.MeshStandardMaterial({ map: canvasTexture(T, 1024, 64, ringPaint) }), star);
    ring.scale.z = .42;
    models.style(ring, { width: .012, rim: 0, emission: .62 });
    // Two brush flicks where the painter lifted the brush.
    for (const [turn, x, y] of [[2.62, -.20, .47], [-.52, .16, -.47]]) {
        const flick = mesh(new T.ConeGeometry(.030, .24, 4), new T.MeshBasicMaterial({ color: '#ffc93a' }), star);
        flick.position.set(x, y, 0);
        flick.rotation.z = turn - Math.PI / 2;
        flick.scale.z = .4;
    }
    star.add(blade);
    blade.scale.setScalar(.50);
    blade.rotation.set(-.34, .42, 0);
    const wheel = new T.Group();
    blade.add(wheel);
    const shape = starGeometry(T);
    mesh(shape, steel, wheel);
    // The logo's black outline: the same star, a little larger, just behind.
    const edge = mesh(shape, new T.MeshBasicMaterial({ color: '#0a080e' }), wheel);
    edge.scale.set(1.075, 1.075, .5);
    edge.position.z = -.075;
    const hub = mesh(new T.TorusGeometry(.245, .05, 8, 32), new T.MeshStandardMaterial({ color: '#c9cad1', metalness: .12, roughness: .4 }), wheel);
    hub.scale.z = 2.2;

    const log = new T.Group(), trunk = new T.Group();
    log.visible = false;
    root.add(log);
    log.add(trunk);
    const bark = new T.MeshStandardMaterial({ map: canvasTexture(T, 256, 256, barkPaint) });
    const wood = mesh(new T.CylinderGeometry(.115, .125, .62, 14, 1, true), bark, trunk);
    models.style(wood, { width: .010, rim: .25, emission: .34 });
    const cut = canvasTexture(T, 128, 128, woodPaint);
    for (const side of [1, -1]) {
        const end = mesh(new T.CircleGeometry(side > 0 ? .116 : .126, 14), new T.MeshBasicMaterial({ map: cut }), trunk);
        end.position.y = side * .311;
        end.rotation.x = -side * Math.PI / 2;
    }
    const stub = mesh(new T.CylinderGeometry(.028, .036, .13, 8), new T.MeshBasicMaterial({ color: '#8a5830' }), trunk);
    stub.position.set(.14, .10, .02);
    stub.rotation.z = -1.0;

    root.add(smoke.mesh);
    const burst = smoke.burst;

    // The soft shadow under him.
    const shade = mesh(new T.PlaneGeometry(.62, .40), new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uDark: { value: 0 } },
        vertexShader: 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform float uDark; varying vec2 vP; void main() { gl_FragColor = vec4(0., 0., 0., uDark * (1. - smoothstep(.10, 1., length(vP)))); }',
    }));
    shade.rotation.x = -Math.PI / 2;
    shade.visible = false;

    const perch = new T.Vector3(-.23, .10, .10), start = new T.Vector3(-3, 0, .20), here = new T.Vector3(), fell = new T.Vector3();
    let stops = null, tricks = null, fancy = true, path = null, ground = 0;
    let phase = 'away', since = 0, now = 0, turned = 0, spin = 0;
    // When he sets off, and what has happened on the way. He is nowhere until then.
    let off = null, seen = false, landed = false, risen = false, met = false, foot = 0, covered = null, hidden = null;
    // The log: when it fell, from how high, and when he kicked it.
    let dropped = null, height = 0, kicked = null, stood = false, waits = WAITS;
    // What he does on his stone, and whether he is about to change.
    const training = makeTraining();
    let changes = false;
    const other = () => { const name = ninja.outfit === 'ninja' ? 'raw' : 'ninja'; return ninja.has(name) ? name : null; };
    /** Into his other outfit, if it is there by now. Only ever where nobody can see him do it. */
    const change = () => { const name = changes && other(); changes = false; if (name) rogue.wear(name); };
    const look = [0, 0], own = (x, y, z) => [x / SIZE, y / SIZE, z / SIZE], mine = () => ninja.root.parent === root;
    const out = () => off !== null && now >= off && seen && mine() && (covered === null || now < covered);
    /** From his smoke to his mark, in his own units. */
    const way = () => path ??= stops ? course(own(...start), (fancy && tricks || stops).map(([x, y, z, ...how]) => [...own(x, y, z), ...how])) : straight(own(...start), own(...perch));
    function call(wait) { off = now + wait; seen = landed = risen = false; covered = path = null; foot = 0; training.stop(); }
    /** Smoke where he is, and a log in his place. */
    function substitute() {
        // One log at a time: the one he had not kicked away yet goes up in smoke.
        if (dropped !== null) burst(log.position.x, log.position.y, fell.z, 8, .8);
        fell.copy(here);
        // On his stone it lands on the stone, anywhere else on what he was running on.
        fell.y = Math.abs(here.x) < .34 ? perch.y : ground;
        // In the middle of a flip it falls from up there.
        const y = here.y + ninja.lift * SIZE;
        height = Math.max(0, y - fell.y);
        burst(here.x, y + .44, here.z, 14, 1.05);
        dropped = now;
        kicked = null;
        stood = false;
        waits = WAITS;
        covered = now + COVER;
    }
    /** What he does when nobody asks him for anything. The stone answers every beat of it. */
    function train(calm) {
        for (const hard of training.tick(now, calm)) {
            ninja.flash.value = Math.max(ninja.flash.value, hard);
            spin = Math.max(spin, hard * .62);
            burst(perch.x, perch.y + .02, perch.z, Math.round(3 + hard * 6), .40 + hard * .42);
            // The signs are for something: smoke, and he comes out of it in his other outfit.
            if (training.now(now).name === 'signs' && other()) { burst(here.x, here.y + .56, here.z, 13, 1.05); burst(here.x, here.y + .24, here.z, 9, .95); changes = true; }
        }
        if (changes && training.now(now)?.t >= CHANGES) change();
    }

    return {
        root,
        /** True while the plaque should hang on the wall. */
        plaque: () => beat(phase, now - since).plaque === 1,
        get here() { return phase === 'arrive'; },
        /** Somebody to tap, standing or running. If his model did not load, the star stands alone and nothing offers a trick. */
        get tappable() { return ninja.here && !reduce && phase === 'arrive' && out(); },
        /** His button stays up through a swap, so a keyboard keeps its place on it. */
        get offered() { return ninja.here && !reduce && phase === 'arrive' && met && mine(); },
        /** On his way: his button steps aside for him. */
        get running() { return !landed; },
        /** Where he is, in the statue's own units. */
        get at() { return here; },
        setTheme(useGray) { smoke.gray.value = Number(useGray); stone.setTheme(useGray); },
        /** His mark on the stone, where he turns up, the way between them if there is more to it than a run (see `course`), and the
         *  long way he takes when he makes an entrance, in the statue's own units. He keeps to one side of the stone so the star
         *  shows beside him. */
        setSpots(stand, from, along = null, show = null) { perch.set(...stand); start.set(...from); stops = along; tricks = show; path = null; },
        arrive(time) {
            now = time;
            if (phase === 'arrive') return;
            phase = 'arrive';
            since = now;
            spin = 1;
            met = false;
            dropped = null;
            rogue.enter(root, SIZE);
            ninja.root.visible = false;
            fancy = true;
            changes = false;
            training.reset();
            // His other outfit is on its way while he runs, and unpacked once he stands.
            if (!reduce) rogue.expect('raw');
            call(COMES);
            if (reduce) { since = now - 9; off = now - 9; return; }
            burst(0, .50, .12, 13, 1.25);
        },
        leave(time) {
            now = time;
            if (phase !== 'arrive') return;
            const was = out();
            phase = 'leave';
            since = now;
            training.stop();
            if (reduce) { phase = 'away'; off = null; return; }
            // If he is on his way he goes from there. If he is nowhere yet, only the star and the stone leave.
            if (was) substitute();
            else { dropped = null; off = null; }
        },
        /** Off at once, for when nobody is looking at this wall. */
        clear() {
            if (phase === 'away') return;
            phase = 'away';
            off = dropped = null;
            smoke.clear();
            if (mine()) { dust.clear(); ninja.root.visible = false; }
        },
        /** Tap: smoke, a log in his place, and he comes running from the far side of the picture with something else on. Every second
         *  time he takes the long way. Says how long until he lands. */
        swap(time) {
            now = time;
            if (phase !== 'arrive' || !out() || !ninja.here || reduce) return 0;
            substitute();
            const gone = covered;
            fancy = !fancy;
            changes = true;
            call(BACK);
            covered = null;
            hidden = gone;
            const lands = BACK + way().lands;
            // However far he has to run, the log is still there for him to kick.
            waits = Math.max(WAITS, lands + .3);
            return lands;
        },
        /** `gaze` is where the pointer is from him: to his side and above him, about -1 to 1. `calm` leaves him standing. */
        update(time, dt, gaze = null, calm = false) {
            now = time;
            const age = now - since;
            root.visible = phase !== 'away' || smoke.busy;
            if (!root.visible) return;
            if (phase === 'leave' && age > LOG_LIFE + .1) { burst(0, .5, .12, 9, 1.1); phase = 'away'; off = dropped = null; }
            const show = beat(phase, age);
            stone.base.visible = show.stone > .01;
            stone.base.scale.setScalar(Math.max(.001, show.stone));

            if (off !== null && now >= off && ninja.here && mine() && phase === 'arrive') {
                const run = way().at(now - off), side = Math.sign(Math.sin(run.heading)) || 1, along = run.heading - side * .24;
                const first = !seen;
                here.set(run.x, run.y, run.z).multiplyScalar(SIZE);
                ground = run.floor * SIZE;
                if (first) change();
                if (first && !reduce) dust.burst(here.x, here.y + .40, here.z, 13, 1);
                seen = true;
                if (run.done && !reduce) train(calm);
                for (const [k, goal] of [[0, gaze ? gaze[0] : 0], [1, gaze ? gaze[1] : 0]]) look[k] += (goal - look[k]) * (1 - Math.exp(-dt * 5));
                // On the way he is the sprite. The moment he lands he is there in the round.
                ninja.dots = !reduce && !run.landed;
                ninja.set({ x: run.x, y: run.y, z: run.z, yaw: along + (FACE - along) * run.turn, pitch: run.pitch, run: run.run, leap: run.leap, crouch: run.crouch, tuck: run.tuck, act: training.now(now), phase: run.gone / (RUN * CYCLE), speed: run.landed ? 0 : RUN, glance: -side },
                    { fresh: first, time, dt, look, floor: run.floor + .02 });
                // Dust under each foot, and a thump and a flash on the stone.
                const step = Math.floor(run.gone / (RUN * CYCLE) * 2);
                if (!reduce && step > foot) { foot = step; if (run.run > .4 && run.hop === 0) dust.burst(here.x - side * .10, here.y + .02, here.z, 2, .40); }
                if (run.landed && !landed) { landed = met = true; if (!reduce) { rogue.bring('raw'); ninja.flash.value = 1; burst(perch.x, perch.y + .02, perch.z, 8, .75); burst(perch.x, perch.y + .52, perch.z, 9, .85); } }
                if (run.turn > .82 && !risen) { risen = true; if (!reduce) ninja.flash.value = .8; }
                // Whatever is in his way he kicks out of it.
                if (dropped !== null && kicked === null && now - dropped > BACK && here.x > fell.x - .24 && Math.abs(here.x - fell.x) < .5) kicked = now;
            }
            if (mine()) ninja.root.visible = ninja.here && phase !== 'away' && (out() || (hidden !== null && now < hidden));
            if (hidden !== null && now >= hidden) hidden = null;
            // On the page's edges there is no floor to throw it on: only on his stone.
            shade.visible = mine() && ninja.root.visible && show.stone > .5 && Math.abs(here.x) < .36;
            shade.position.set(here.x, perch.y + .003, here.z + .10);
            shade.material.uniforms.uDark.value = .62 * (1 - clamp01((here.y + ninja.lift - perch.y) / .34));

            star.scale.setScalar(Math.max(.001, show.star));
            star.visible = show.star > .01;
            spin = Math.max(0, spin - dt * .75);
            turned += dt * (reduce ? 0 : .16 + spin ** 3 * 17);
            wheel.rotation.z = .98 + turned;

            log.visible = false;
            if (dropped !== null && now - dropped > COVER) {
                const at = fallenLog(now - dropped, kicked === null ? null : now - kicked, height, waits);
                log.visible = phase === 'arrive' || show.log > .01;
                log.position.set(fell.x + at.x, fell.y + at.y, fell.z);
                trunk.rotation.set(0, .5, at.turn);
                log.scale.setScalar(phase === 'leave' ? Math.max(.001, show.log) : 1);
                if (!stood && now - dropped > .41) { stood = true; burst(fell.x, fell.y + .04, fell.z, 5, .55); }
                if (at.gone && phase === 'arrive') { burst(log.position.x, log.position.y, fell.z, 8, .8); dropped = null; log.visible = false; }
            }

            smoke.update(dt);
        },
    };
}
