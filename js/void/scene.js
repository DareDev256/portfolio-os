/* The void. One pi in the dark with ground all the way round it: James is on it, hood up, with PiKnight beside him, and nobody else stands on a
 * pi. The shadow bots run through space on light (runners.js), Rogue goes wherever he likes, and the ninja of Nin Online leaps from one place to
 * the next. James walks in himself, through two portals (`opening`). */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { makeModels } from '../gate/models.js';
import { makeKnight } from '../gate/knight.js';
import { makeSpirit } from '../gate/spirit.js';
import { makeNinja } from '../gate/ninja.js';
import { MOVES as FORMS, round as tumble } from '../gate/ninja-moves.js';
import { makeMotion } from '../gate/powers/motion.js';
import { makeGround as makeMarks, makeTrail } from '../gate/powers/world.js';
import { makeShadowBots } from './shadow-bots.js';
import { OPENING } from '../gate/powers/moves.js';
import { lifted, pocketed, STILL } from './still.js';
import { makeBefore, makeDeep, makeLens } from './deep.js';
import { makeBody, makeGround, makeStone, outline, ringOf } from './pi.js';
import { makeRunners, makeSteps } from './runners.js';
import { makeHall, PLACES } from './hall.js';
import { makeAura, makeGold, makeSign, makeSlab } from './things.js';

const LENS = 32, SIZE = 52, DEEP = .0115, TALL = 1.62, BIG = 1.5;
/** Every move, and which way along its own line it carries him. */
export const MOVES = { frontFlip: 1, backFlip: -1, doubleFlip: 1, corkscrew: -1, rises: 0, surges: 0 };
const NAMES = Object.keys(MOVES), QUARTER = Math.PI / 2;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const pop = (x) => { x = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.4 * x ** 3 + 1.4 * x * x; };
const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt));

export function makeVoid(canvas, { reduce = false, system = null, tell = () => {} } = {}) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setClearColor('#000000', 1);
    renderer.autoClear = false;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, 1, .1, 90), world = new T.Group();
    const white = new T.DirectionalLight('#fff1f6', 2.5), violet = new T.DirectionalLight('#a447ff', 3.4);
    white.position.set(-2, 4, 6); violet.position.set(-2, 3, -4);
    scene.add(white, violet, new T.HemisphereLight('#dbc9ef', '#4a1c6e', 1.9), world);

    const points = outline(), ground = makeGround(points, SIZE), deep = [16, 36], ring = makeGround(ringOf(points), SIZE);
    const stone = makeStone(T, '#290784', '#b06cff', [60, 90]), glows = stone.uniforms.glows.value;
    world.add(new T.Mesh(makeBody(T, points, SIZE, DEEP), stone));
    // Behind it all, and round it. He himself is on a layer of his own, so the dark can close behind him and not over him.
    const deep4 = makeDeep(T, points), before = makeBefore(T, deep4.u), lens = makeLens(T);
    scene.add(deep4.wall);
    world.add(deep4.hyper);
    for (const light of scene.children) if (light.isLight) light.layers.enable(1);
    // A few more, each with a down of its own. The pale one is Rogue's.
    const small = makeBody(T, points, 16, DEEP), others = Array.from({ length: 5 }, (_, i) => {
        const one = new T.Mesh(small, makeStone(T, '#2c0b86', '#7a3dee', deep)), turn = i * 2.39996 + .8;
        one.position.set(Math.cos(turn) * (6.4 + i * .9), Math.sin(turn) * (4.8 + i * .7), -6 - (i * 5 % 11) * 1.5);
        one.rotation.set(i * 1.1, i * 1.7, i * 2.9);
        one.scale.setScalar(.55 + (i * .37 % 1) * .9);
        world.add(one);
        return one;
    });
    // A pale one with nobody on it.
    const own = new T.Group(), pale = makeStone(T, '#a99bcb', '#ffffff', [60, 90]);
    own.add(new T.Mesh(makeBody(T, points, 29, .014), pale));
    scene.add(own);
    const dust = new T.BufferGeometry(), grains = new Float32Array(1100 * 3);
    for (let i = 0; i < grains.length; i++) grains[i] = (Math.random() - .5) * [40, 34, 36][i % 3];
    dust.setAttribute('position', new T.BufferAttribute(grains, 3));
    world.add(new T.Points(dust, new T.PointsMaterial({ color: '#b9a3e6', size: .022, transparent: true, opacity: .6, depthWrite: false })));

    const models = makeModels(T), rogue = makeSpirit(T), stealth = makeNinja(T, models, { reduce });
    scene.add(rogue.object);
    let him = null, motion = null, marks = null, trails = null, knight = null, ninja = false, bots = [], ready = false;
    const cast = [];

    /** Somebody with a place on the line: `s` is where, `reach` how far to either side is theirs. */
    function settle(kind, x, y, reach, scale = 1, { way = ground, size = SIZE, on = world, z = .30 } = {}) {
        const slot = new T.Group(), body = new T.Group(), s = way.find(x * size, y * size);
        slot.add(body);
        on.add(slot);
        const one = { way, on, z, grow: 1, kind, slot, body, stride: 1, home: s, s, reach, scale, face: 0, toward: 0, act: null, walk: null, step: 0, pace: 0, seed: cast.length * 1.7 };
        cast.push(one);
        return one;
    }
    function place(one, shift = 0) {
        const at = one.way.at(one.s - shift * one.scale);
        one.slot.position.set(at.x, at.y, one.z);
        one.slot.rotation.z = at.turn;
        one.slot.scale.setScalar(one.scale * Math.max(.001, one.grow));
    }

    // The studio's sign, the gold record and a dark screen hang out there too. Where on the page, and how deep.
    const HANGS = { wide: { gold: [-.60, .26, -5], back: [.33, -.70, -6] }, tall: { gold: [.06, -.43, -5], back: [-.80, .16, -6] } };
    const signStone = makeStone(T, '#d9cdf2', '#ffffff', [60, 90]), sign = makeSign(T, signStone), gold = makeGold(T), slab = makeSlab(T), aura = makeAura(T);
    scene.add(sign, gold, slab.object);
    let surge = 0, hips = null, signAt = null, lit = 0, warm = false;
    const steps = makeSteps(T, scene), runners = makeRunners(T, { steps, pageAt });
    const air = new T.Group();
    scene.add(air);
    const load = (async () => {
        const [man, knightFile, botFile] = await Promise.all([models.james('james-shadow', TALL, true, true), models.optional('/assets/gate/piknight.glb'), models.optional('/assets/void/shadowbot.glb'), stealth.ready]);
        him = man;
        him.wear(0, 0);
        him.reveal.value = 1;
        him.energy.value = 1.5;
        const me = settle('him', -.012, .06, .5, BIG, { way: ring });
        me.stride = .45;
        me.body.add(him.man); me.slot.add(aura.object);
        him.man.traverse((part) => { if (/Hips$/.test(part.name) && part.isBone) hips = part; });
        him.man.traverse((part) => part.layers.set(1));
        if (botFile) {
            bots = makeShadowBots(T, botFile.scene, 3, 1.45);
            bots.forEach((bot, i) => {
                const slot = new T.Group();
                slot.add(bot.root); scene.add(slot);
                cast.push({ kind: 'bot', bot, nth: i, slot, body: slot, grow: 1, face: 0, step: 0, seed: i * 1.7, run: runners.begin(i) });
            });
        }
        if (knightFile) {
            knight = makeKnight(T, knightFile.scene, .88, models.style);
            const one = settle('knight', .030, .06, 0, BIG * 1.45, { way: ring, z: .34 });
            one.body.add(knight.root);
        }
        if (stealth.here) {
            air.add(stealth.root);
            stealth.root.visible = true;
            ninja = true;
        }
        // The dust he kicks up and the line his fists draw belong to where he stands.
        marks = makeMarks(T, me.slot);
        marks.ink('#9b6bff', '#7a3dff');
        trails = [makeTrail(T, me.slot), makeTrail(T, me.slot)];
        cast.forEach((one) => { if (!one.bot) place(one); });
    })();

    /** Behind the pale pi there is more (hall.js). Rogue goes first and the eye goes after him; `trip` is how far along the way in or out. */
    const IN = 1.15, OUT = 1.1;
    let trip = null;
    const hall = makeHall(T, { points, wall: deep4.wall, rogue, lens, reduce, tell, people: {
        him: () => him,
        bots: () => bots.map((bot, i) => Object.assign(bot, { slot: cast.find(({ nth }) => nth === i).slot })),
        ninja(parent, { x, y, size, time, dt }) {
            if (!ninja) return;
            if (air.parent !== parent) { parent.add(air); hop.act = null; }
            air.visible = true; air.scale.setScalar(size);
            // Without motion he keeps to his own middle, so it is moved for him.
            if (reduce) { air.position.set(x, y, .15); x = y = 0; }
            if (hop.act && (hop.act.t += dt) >= FORMS[hop.act.name].ends) hop.act = null;
            if (!reduce && !hop.act && Math.floor(time / 6) !== hop.turn) { hop.turn = Math.floor(time / 6); hop.act = { name: FORM[hop.turn % FORM.length], t: 0 }; }
            stealth.set({ x: x / size, y: y / size, z: .12, yaw: -.3, crouch: 0, act: hop.act }, { time, dt, look: [Math.sin(time * .4) * .3, -.1], floor: y / size + .02 });
        },
    } });
    function visit(id) {
        const i = PLACES.findIndex((one) => one.id === id);
        if (i < 0 || opening || trip) return false;
        if (hall.on) return hall.go(i);
        if (!him) return false;
        system?.clear();
        if (reduce) { hall.enter(i); return true; }
        trip = { t: 0, to: i, way: 1 };
        rogue.twirl();
        tell('go', PLACES[i]);
        return true;
    }
    function through() {
        const me = cast[0];
        me.act = me.walk = null; him.hands(null);
        trip = null; camera.fov = LENS; camera.rotation.set(0, 0, 0); camera.updateProjectionMatrix();
    }
    function home() {
        hall.exit();
        scene.add(deep4.wall, rogue.object, air);
        air.position.set(0, 0, 0);
        for (const one of cast) if (one.bot) { scene.add(one.slot); one.run.fresh = true; }
        hop.act = null; hop.at = 1; hop.to = null; hop.wait = 1.5;
        rogue.position.copy(own.position);
        if (!reduce) trip = { t: 0, way: -1 };
        nextAct = 2.5; held.idle = 99;
        tell('home');
    }
    /** The eye on its way into the pale pi or out of it. */
    function follow(dt) {
        const k = Math.min(1, (trip.t += dt) / (trip.way > 0 ? IN : OUT)), u = trip.way > 0 ? smooth(k) ** 1.5 : (1 - k) ** 3;
        own.localToWorld(aimAt.set(-.004 * 29, -.021 * 29, .7));
        camera.fov = LENS + 34 * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 2; camera.updateProjectionMatrix();
        camera.position.set(aimAt.x * u, aimAt.y * u, hold * back + (aimAt.z - hold * back) * u);
        camera.rotation.set(0, 0, trip.way * 1.2 * u * u);
        bend += dt * 2.2 * u;
        if (k < 1) return;
        if (trip.way > 0) { const { to } = trip; lens.ring(0, 0, .16, .7, 2.2); through(); hall.enter(to); } else { trip = null; camera.fov = LENS; camera.rotation.set(0, 0, 0); camera.updateProjectionMatrix(); }
    }

    /** One move at a time, between frames, so the page never stands still while it learns them. */
    async function learn() {
        if (reduce || !him) return;
        const aside = (work) => { const { parent } = him.man; him.man.removeFromParent(); him.man.position.set(0, 0, 0); him.man.quaternion.identity(); try { work(); } finally { parent.add(him.man); } };
        aside(() => { motion = makeMotion(T, him); });
        Object.assign(motion.moves, STILL);
        for (const name of ['opening', 'looks']) aside(() => pocketed(him, motion, name));
        for (const name of NAMES) {
            await new Promise((done) => setTimeout(done, 30));
            aside(() => pocketed(him, motion, name));
        }
        // Being cut in two is another way of drawing him, and it is tried once in the dark so it does not stutter later.
        camera.layers.set(1); renderer.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), 99)]; renderer.render(scene, camera); renderer.clippingPlanes = []; camera.layers.enableAll(); renderer.clear();
        ready = true;
    }

    /** Which way to go so that they stay on their own stretch: 1 is to their left as we see them upright. */
    const inward = (one) => { const off = one.home - one.s; return Math.abs(off) > .12 ? -Math.sign(off) : (Math.random() < .5 ? -1 : 1); };
    let order = 0;
    function start(one, name, wait = 0, way = inward(one)) {
        if (!ready || one.act || one.bot) return false;
        one.walk = null;
        one.act = { name, t: -wait, reach: 1, way: way * MOVES[name], beat: 0, hold: 0 };
        return true;
    }
    /** The ninja never stays. He leaps from one place to the next and does something of his own where he lands; there is light under him while he
     *  is there, and the sign of the studio will do as well. */
    const FORM = ['signs', 'blows', 'perch'], hop = { at: 1, to: null, t: 0, long: 1, wait: 2.2, n: 0, over: false, act: null, land: 9, yaw: 0, from: new T.Vector3(), here: new T.Vector3(), goal: new T.Vector3(), sign: null, beat: 0 };
    const AIR = { wide: [null, [-.60, .46], [.40, .70], [.90, .02], [.54, -.66], [-.30, -.72]], tall: [null, [-.72, .42], [.70, .30], [.74, -.16], [-.74, -.24], [.10, -.62]] }, flat = new T.Quaternion();
    let form = 0;
    function perch(i, out) {
        if (i === 'him') return cast[0].slot.parent.localToWorld(out.copy(cast[0].slot.position).add(up.set(1.5, 0, .1)));
        // One of his places is the top of the gold record.
        if (i === 1 && wide && gold.visible) { out.copy(gold.position).y += .74 * gold.scale.y; return out; }
        const [x, y] = i ? AIR[wide ? 'wide' : 'tall'][i] : hop.sign;
        return pageAt(out, x, y, -5);
    }
    function train(name = FORM[form++ % FORM.length]) { if (reduce || !ninja || hop.act || hop.to !== null) return false; hop.act = { name, t: 0 }; hop.wait = FORMS[name].ends + .5; return true; }
    function leap(to) { if (hop.to !== null) return false; Object.assign(hop, { to, t: -.16, act: null, n: hop.n + 1 }); hop.over = hop.n % 4 === 0 && !cast[0].act; hop.from.copy(hop.here); hop.long = .62 + .05 * hop.from.distanceTo(perch(to, hop.goal)); return true; }
    function roam(dt, time, size) {
        const look = [Math.sin(time * .41) * .2, Math.sin(time * .29) * .06];
        hop.land += dt;
        air.scale.setScalar(size);
        if (hop.to !== null) {
            hop.t += dt;
            perch(hop.to, hop.goal);
            const u = Math.min(1, Math.max(0, hop.t / hop.long)), far = hop.goal.x - hop.from.x, over = hop.over ? Math.sin(Math.PI * u) ** .5 : 0;
            hop.here.lerpVectors(hop.from, hop.goal, u);
            hop.here.y += 4 * u * (1 - u) * (1.1 + Math.abs(far) * .12);
            hop.yaw = ease(hop.yaw, Math.sign(far) * 1.25, 12, dt);
            stealth.set({ x: hop.here.x / size, y: hop.here.y / size, z: hop.here.z / size, yaw: hop.yaw, crouch: hop.t < 0 ? 1 : 0, leap: u > 0 ? 1 - over : 0, tuck: over, pitch: hop.over ? -Math.PI * 2 * tumble(u) : 0, speed: u > 0 ? Math.abs(far) / hop.long / size : 0 }, { time, dt, look, floor: -99 });
            if (u >= 1) { steps.put(hop.goal, flat, .95 * size, 1.5); hop.beat = .5; hop.at = hop.to; hop.to = null; hop.land = 0; hop.wait = hop.at === 'him' ? 4 : 1.2 + Math.random() * 1.6; if (hop.at === 'him') train('blows'); else if (Math.random() < .55) hop.todo = true; }
            return;
        }
        perch(hop.at, hop.here);
        hop.wait -= dt;
        if (!reduce && hop.at && hop.at !== 'him' && (hop.beat -= dt) < 0) { hop.beat = .6; steps.put(hop.here, flat, .6 * size, .6); }
        if (hop.todo && hop.land > .5) { hop.todo = false; train(); }
        if (hop.act && (hop.act.t += dt) >= FORMS[hop.act.name].ends) hop.act = null;
        if (!reduce && hop.wait < 0 && !opening) { let to; do to = Math.floor(Math.random() * 6); while (to === hop.at || (!to && !hop.sign)); leap(to); }
        hop.yaw = ease(hop.yaw, hop.at === 'him' ? -1.1 : -.12, 7, dt);
        stealth.set({ x: hop.here.x / size, y: hop.here.y / size, z: hop.here.z / size, yaw: hop.yaw, crouch: Math.max(0, 1 - hop.land * 3.2), act: hop.act }, { time, dt, look, floor: hop.here.y / size + .02 });
    }
    /** He does one, for himself. */
    function perform(name = NAMES[order++ % NAMES.length]) {
        const me = cast[0];
        if (!me || !start(me, name)) return false;
        knight?.ask(order % 3 ? 'cheer' : 'salute');
        return true;
    }
    /** The system wants something from him. He sees to it, facing us; nobody copies that. */
    let wish = null, rounds = 0;
    function bother() {
        const me = cast[0];
        if (!ready || !system || me.act || system.open || !upright()) return false;
        me.walk = null;
        system.next(); since = 0;
        me.act = { name: 'looks', t: 0, reach: 0, way: 0, beat: 0, hold: 0 };
        return true;
    }
    /** Where the system hangs its window: beside his hood, or over it where the page is narrow. -1 to 1 on the page. */
    function reached() {
        cast[0].slot.localToWorld(wide ? spot.set(-.78, 1.36, .2) : spot.set(-.16, 1.92, .2)).project(camera);
        return [spot.x, spot.y];
    }
    /** Whether he is the right way up for whoever is looking. */
    const upright = () => up.set(0, 1, 0).applyQuaternion(world.quaternion).y > .93;
    function stroll() {
        const one = cast[0];
        if (one.act || one.walk) return;
        const way = inward(one);
        one.walk = { to: one.home - way * one.reach * (.45 + Math.random() * .5), wait: 0 };
    }

    const moment = new T.Vector3(), eye = { position: new T.Vector3() };
    function act(one, dt, time) {
        const { act } = one;
        act.hold -= dt;
        act.t += act.hold > 0 ? dt * .04 : dt;
        if (act.t < 0) return false;
        const made = motion.bake(act.name), t = Math.min(act.t, made.ends), inside = act.name === 'opening', heading = one.from = inside ? QUARTER * smooth((t - .12) / .36) * (1 - smooth((t - 3.16) / .5)) : act.way * QUARTER * smooth(act.t / .34);
        // The way along his own line becomes the way along the ground, so he comes down on the surface wherever it has turned to.
        const root = him.man;
        motion.show(made, t, undefined, heading);
        root.position.y += lifted(motion.moves[act.name], t);
        const shift = root.position.x;
        root.position.x = 0;
        // Out of the second portal he is where he was before the first one.
        if (inside) { root.position.x = Math.hypot(shift, root.position.z) * pace + (t > OPENING.sign ? between(pace) : 0); root.position.z = 0; }
        place(one, shift * one.stride * act.reach);
        if (one.kind === 'him') {
            while (act.beat < made.hits.length && t >= made.hits[act.beat][0]) {
                if (made.hits[act.beat][2] === 'touch') { act.beat++; if (system?.open) { const [x, y] = reached(); system.touch(); lens.ring(x, y, .05, .7, .7); } surge = 1.1; continue; }
                const [when, hard, what, limb = 'Hips'] = made.hits[act.beat++], spot = motion.point(made, when, what === 'land' || what === 'jump' ? 'LeftToeBase' : limb, undefined, heading);
                spot.x -= shift;
                if (what === 'surge') {
                    surge = 1 + hard; bend += hard * .5; marks.dust(motion.point(made, when, 'LeftToeBase', undefined, heading), hard, time, 18);
                    one.slot.localToWorld(moment.set(0, .9, 0)).project(camera); lens.ring(moment.x, moment.y, .05 + hard * .05, 1.2, 2.2);
                    continue;
                }
                if (what !== 'hit') marks.dust(spot, what === 'jump' ? hard * .9 : hard, time, what === 'jump' ? 7 : 13);
                else act.hold = .055 + hard * .02;
                if (what === 'slam') act.hold = .10;
                // Space gives where he comes down.
                if (what === 'land' || what === 'slam') { one.slot.localToWorld(moment.copy(spot)).project(camera); lens.ring(moment.x, moment.y, .05 + hard * .05, 1.0, 1.3); bend += .5; }
            }
            let n = 0;
            one.slot.worldToLocal(eye.position.copy(camera.position));
            for (const [limb, from, to] of made.trails ?? []) if (t > from && t < to && n < 2) trails[n++].draw((s, out) => { out.copy(motion.point(made, Math.max(from, Math.min(s, to)), limb, undefined, heading)); out.x -= shift; }, t, .09, .05, eye);
        }
        if (act.t >= made.ends) {
            // He ends facing along the line and turns back to us from there.
            one.s -= shift * one.scale * one.stride * act.reach;
            one.face = heading;
            one.act = null;
            if (one.kind === 'him') him.hands(null);
            root.position.set(0, 0, 0);
            root.quaternion.identity();
        }
        return true;
    }

    function stand(one, dt, time) {
        let speed = 0;
        if (one.walk) {
            one.walk.wait -= dt;
            const left = one.walk.to - one.s;
            if (one.walk.wait <= 0) {
                speed = Math.min(.95, .25 + Math.abs(left) * 1.6) * Math.sign(left);
                if (Math.abs(left) < .03) { one.walk = null; speed = 0; }
            }
        }
        one.pace = ease(one.pace, speed, 6, dt);
        one.s += one.pace * dt;
        const moving = Math.min(1, Math.abs(one.pace) / .7);
        one.step += Math.abs(one.pace) * dt / one.scale;
        one.toward = moving > .15 ? -Math.sign(one.pace) * QUARTER * .92 : .06;
        one.face = ease(one.face, one.toward, 5, dt);
        place(one);
        if (one.kind === 'him') {
            // He is worked out alone in an empty world, then put back where he stands.
            him.man.removeFromParent();
            him.man.position.set(0, 0, 0); him.man.quaternion.identity(); him.man.updateMatrixWorld(true);
            him.pose('stand');
            if (moving > .02) him.walk(one.step, moving);
            else if (!reduce) { him.breathe(time); him.settle(time, Math.sin(time * .31) * .18, Math.sin(time * .23) * .05); }
            him.man.rotation.y = one.face;
            one.body.add(him.man);
        }
    }

    // How space is turned. Somebody can take hold of it; left alone it finds a side to rest on, and after a while another.
    const held = { on: false, x: 0, y: 0, idle: 99 }, rest = new T.Quaternion(), turn = new T.Quaternion(), tilt = new T.Euler();
    let quarter = 0, since = 0, far = 17, back = 1, hold = 0, span = 1, clock = 0, nextAct = 2.2, wide = true;
    function orient(dt) {
        if (held.on || held.idle < 4.5) {
            held.idle += held.on ? 0 : dt;
            if (!held.on) { held.x *= Math.exp(-dt * 1.5); held.y *= Math.exp(-dt * 1.5); }
            turn.setFromEuler(tilt.set(held.y * dt, held.x * dt, 0));
            world.quaternion.premultiply(turn);
            if (held.on) { held.x *= Math.exp(-dt * 14); held.y *= Math.exp(-dt * 14); }
            since = 0;
            return;
        }
        // The right way up is where he has his dealings, so it lasts the longest.
        if (!reduce && (since += dt) > (quarter % 4 ? 8 : 24)) { quarter++; since = 0; }
        rest.setFromEuler(tilt.set(.10 + Math.sin(clock * .21) * .10, -.30 + Math.sin(clock * .27) * .26, quarter * QUARTER - .16 + Math.sin(clock * .17) * .07, 'XYZ'));
        world.quaternion.slerp(rest, reduce ? 1 : 1 - Math.exp(-dt * 1.35));
    }

    const spot = new T.Vector3(), aimAt = new T.Vector3(), look = new T.Vector3(0, 0, 8);

    // He walks in. The world before this one is the same one in white: everything that is black here is light there.
    let opening = null, bend = 0, lap = 0;
    /** His two portals stand at an angle, both open to us: he goes in at the right and comes out at the left. `pace` is how long his steps are. */
    const SLANT = .82, doors = [0, 1].map((i) => ({ at: new T.Vector3(), side: new T.Vector3(), plane: new T.Plane(), face: new T.Vector3(i ? Math.sin(SLANT) : -Math.sin(SLANT), 0, Math.cos(SLANT)) })), between = (k) => (OPENING.way[1] - OPENING.way[0]) * k;
    let pace = 1;
    const from = new T.Vector3(), aim = new T.Vector3(), eyeAt = new T.Vector3(), DONE = OPENING.ends;
    const COMES = { bot: .35, knight: .45 };
    function open() {
        const me = cast[0];
        if (reduce || !me || !motion) return false;
        opening = { t: 0, said: 0 }; pace = wide ? 1 : .60;
        me.act = { name: 'opening', t: 0, reach: 0, way: 0, beat: 9, hold: 0 };
        me.walk = null; me.s = me.home; me.face = 0;
        quarter = 0; since = 0; held.idle = 99; hop.at = 1; hop.to = null; hop.wait = 1;
        rest.setFromEuler(tilt.set(.06, -.06, .02)); world.quaternion.copy(rest);
        place(me);
        world.updateMatrixWorld(true);
        me.slot.localToWorld(aim.set(0, .82, 0)); eyeAt.copy(aim);
        return true;
    }
    function expand(dt) {
        const k = opening, t = k.t += dt, { sign, burst, way } = OPENING, gone = t - burst, { u } = before, me = cast[0];
        for (const one of cast) if (one !== me) { one.grow = pop((gone - COMES[one.kind] - (one.nth ?? 0) * .14) / .5); if (one.kind === 'knight') place(one); }
        him.energy.value = 1.5 + 2.2 * Math.exp(-(((t - sign) / .3) ** 2)) + 2.4 * (gone > 0 ? Math.exp(-gone * 2.4) : 0);
        // All of him and both portals, then out, with the lens as wide as it goes in between.
        const near = (wide ? 1.84 : 2.9) / span * (1 - .08 * smooth(t / burst)), away = Math.max(0, gone - .16), out = 1 - (1 - Math.min(1, away / 1.65)) ** 3, full = hold * back || far;
        from.set(eyeAt.x, eyeAt.y, eyeAt.z + near);
        camera.position.lerpVectors(from, aim.set(0, 0, full), out);
        aim.copy(eyeAt).multiplyScalar(1 - out);
        camera.fov = LENS + 40 * Math.sin(Math.PI * Math.min(1, away / 1.3) ** .5) ** 2;
        camera.up.set(0, 1, 0);
        camera.lookAt(aim);
        camera.rotateZ(-Math.PI * 2 * smooth(away / 1.6));
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        u.born.value = smooth(t / .45);
        u.near.value = 1.06 + .05 * smooth(t / burst);
        u.time.value = t;
        doors.forEach((door, i) => {
            // Where it stands, and what that is on the page: its middle, and a step to its side and to its top.
            me.slot.localToWorld(door.at.set(way[i] * pace, .86, 0));
            door.plane.setFromNormalAndCoplanarPoint(door.face, door.at);
            const g = u.gate.value[i], w = u.to.value[i], ar = camera.aspect, wideIt = (wide ? .78 : .62) * BIG, high = 1.02 * BIG;
            spot.copy(door.at).project(camera); const cx = spot.x, cy = spot.y;
            spot.copy(door.at).add(door.side.set(door.face.z, 0, -door.face.x).multiplyScalar(wideIt)).project(camera); const ax = (spot.x - cx) * ar, ay = spot.y - cy;
            spot.copy(door.at).add(door.side.set(0, high, 0)).project(camera); const bx = (spot.x - cx) * ar, by = spot.y - cy, d = ax * by - ay * bx || 1e-6;
            // Once he is through, the portal stays where it was on the page: the camera leaves, and it only grows.
            if (gone < 0) { w.set(by / d, -bx / d, -ay / d, ax / d); g.x = cx; g.y = cy; }
            // The first shuts behind him. The second one does not stop opening.
            const open = pop((t - (i ? .95 : .42)) / .42) * (i ? 1 : 1 - smooth((t - sign - .30) / .32)), more = i && gone > -.12 ? 14 * Math.min(1, (gone + .12) / .72) ** 2.2 : 0;
            g.z = Math.max(0, open + more);
        });
        bend += dt * (gone < 0 ? 0 : 5 * Math.exp(-gone * 1.8));
        const say = (i, hard, life, far_) => lens.ring(u.gate.value[i].x, u.gate.value[i].y, hard, life, far_);
        if (!k.said && t > .42) { k.said = 1; say(0, .06, .6, .9); }
        if (k.said === 1 && t > .95) { k.said = 2; say(1, .06, .6, .9); }
        if (k.said === 2 && gone > 0) { k.said = 3; say(1, .14, 1.1, 2.6); }
        if (t >= DONE) shut();
    }
    /** He is through: everything as it is from now on. */
    function shut() {
        opening = null;
        him.energy.value = 1.5;
        for (const one of cast) { one.grow = 1; if (one.kind === 'knight') place(one); }
        camera.fov = LENS;
        camera.position.set(0, 0, hold * back || far);
        camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        nextAct = 1.2;
    }
    /** How far in it is: 'sign' while the old world is there, 'open' while it goes, and nothing when it is over. */
    const stage = () => (!opening ? '' : opening.t < OPENING.burst ? 'sign' : 'open');
    function update(dt) {
        clock += dt;
        if (hall.on) {
            const done = hall.update(dt, clock), { u } = deep4;
            past += dt * (1 + hall.speed * 9); u.time.value = past; u.roll.value = -hall.roll; u.shift.value.set(0, 0); u.bend.value = hall.speed * .5;
            lens.update(dt);
            if (done) home();
            return;
        }
        if (!opening) orient(dt);
        for (const one of others) {
            one.rotation.x += dt * .06; one.rotation.y += dt * .09;
            // Nothing drifts behind the words: those corners stay black.
            const at = one.getWorldPosition(spot).project(camera);
            one.visible = wide ? !((at.x < -.4 && at.y > .58) || (Math.abs(at.x) > .4 && at.y < -.68)) : at.y > -.62 && at.y < .66;
        }
        trails?.forEach(({ mesh }) => { mesh.visible = false; });
        if (him) {
            if (!reduce && ready && !opening && !trip && (nextAct -= dt) < 0) {
                // What somebody asked for comes first. Otherwise: the system, a move, the system, a move or a walk.
                if (cast[0].act) nextAct = .1;
                else if (wish) { if (wish === 'surges') leap('him'); perform(wish); wish = null; nextAct = 7; } else {
                    if (++rounds % 2 && bother()) nextAct = 5.6;
                    else { if (rounds % 4 === 0 && Math.random() < .6) stroll(); else perform(); nextAct = 6.5 + Math.random() * 2; }
                }
            }
            for (const one of cast) {
                if (one.kind === 'knight') { knight.root.rotation.y = .1; knight.update(dt, { time: clock, wait: 1, reduce }); continue; }
                if (one.bot) runners.move(one.run, one.bot, one.slot, { dt, time: clock, wide, size: (wide ? 1.15 : 1.25) * same(), grow: one.grow, reduce });
                else if (!one.act || !act(one, dt, clock)) stand(one, dt, clock);
                if (one.bot) {
                    const beat = ((clock + one.seed) % 5.6) / .17;
                    one.bot.blink(!reduce && beat < 1 ? 1 - .97 * Math.sin(Math.PI * beat) ** .65 : 1);
                }
            }
            world.updateMatrixWorld(true);
            bots.forEach((bot) => bot.dress({ light: .30, camera }));
            marks.update(clock);
            // Room for a jump: everything steps back while he is in the air.
            back = ease(back, cast[0].act ? 1.17 : 1, 2.6, dt);
            // Nobody is cut off: it stands as far away as the one who sticks out the most needs, whichever way space has turned.
            let need = far;
            for (const { slot, kind } of cast) {
                if (kind === 'bot') continue;
                slot.localToWorld(spot.set(0, kind === 'him' ? TALL : 1.2, 0));
                need = Math.max(need, spot.z + Math.max((Math.abs(spot.x) + .75) / span / camera.aspect, (Math.abs(spot.y) + .45) / span));
            }
            hold = ease(hold || need, need, 3.2, dt);
            if (!opening && !trip) camera.position.set(0, 0, hold * back);
        }
        if (opening) expand(dt);
        bend = ease(bend, 0, .8, dt);
        beyond(dt);
        lamps();
        if (trip) follow(dt);
    }
    let hurry = 0, past = 0;
    const up = new T.Vector3();
    /** A place on the page (-1 to 1) at some depth, wherever the eye is. */
    function pageAt(out, x, y, depth) { const mid = opening || trip ? out.set(0, 0, hold * back || far) : out.copy(camera.position), reach = span * (mid.z - depth); return out.set(mid.x + x * reach * camera.aspect, mid.y + y * reach, depth); }
    /** How much larger something at the back has to be to look the same while the eye comes and goes. */
    const same = () => (((opening || trip ? hold * back || far : camera.position.z) + 5) / (far + 5)) * far / (wide ? 19.9 : 27.5);
    function beyond(dt) {
        const t = clock, k = opening ? pop((opening.t - OPENING.burst - .8) / .6) : 1;
        own.visible = k > .01;
        // Where he is on the page, whatever the distance: to the right of the sign, or over it where the page is narrow.
        const depth = -5, near = same();
        own.scale.setScalar(Math.max(.001, k) * (wide ? .8 : .8) * near);
        pageAt(own.position, wide ? .775 : .56, (wide ? .30 : .735), depth).y += Math.sin(t * .5) * .12 * near;
        if (ninja) { air.visible = !opening || opening.t > OPENING.burst + .5; roam(dt, t, (wide ? 1.5 : 1.35) * near); }
        const calm = trip ? 1 - smooth(trip.way > 0 ? trip.t / .5 : 1 - trip.t / OUT) : 1;
        own.rotation.set((.12 + Math.sin(t * .31) * .12) * calm, (-.34 + Math.sin(t * .23) * .22) * calm, (.10 + Math.sin(t * .19) * .10) * calm);
        own.updateMatrixWorld(true);
        hurry = ease(hurry, 0, .9, dt);
        // Rogue has all of it to himself: round, behind and through the big one. He slows down to look at things.
        if (!reduce) lap += dt * (.55 + .45 * Math.sin(t * .5) + hurry);
        const size = (wide ? 1.53 : 1.56) * near * Math.max(.01, k), deep = -3.5 + 5.5 * Math.sin(lap * .61);
        pageAt(spot, (wide ? .46 : .55) * Math.sin(lap * .47 + .9) + .20 * Math.sin(lap * 1.13), .10 + (wide ? .38 : .34) * Math.sin(lap * .71 + 1.2) + .05 * Math.sin(lap * 2.3), deep);
        if (trip?.way > 0) { own.localToWorld(aimAt.set(-.004 * 29, -.021 * 29 + Math.sin(Math.min(1, trip.t / IN) * Math.PI) * 1.2, 0)); spot.copy(aimAt).z -= 3 * smooth(trip.t / IN); }
        rogue.update({ target: spot, look: look.set(0, 0, 12), rate: trip ? 7 : 5, most: trip ? 26 : 7, excite: .35, size, visible: k > .3, flaring: hurry > .4, time: clock, dt, reduce });
        pale.uniforms.glows.value[0].set(rogue.position.x, rogue.position.y, rogue.position.z + .3, 1.5);
        // The wall turns as space turns, and runs when it is bent.
        up.set(0, 1, 0).applyQuaternion(world.quaternion);
        const roll = Math.atan2(up.x, up.y), { u, v } = deep4;
        up.set(0, 0, 1).applyQuaternion(world.quaternion);
        u.roll.value = roll; u.shift.value.set(up.x * .22, up.y * .22); u.bend.value = bend;
        past += dt * (1 + bend * 1.5);
        u.time.value = past;
        v.one.value = past * .17; v.two.value = past * .11 + .6;
        v.show.value = 1;
        // What hangs there. Each drifts a little, and turns enough to show that it is solid.
        const hangs = HANGS[wide ? 'wide' : 'tall'], drift = (one, [x, y, z], size, n) => { pageAt(one.position, x, y, z).y += Math.sin(t * .43 + n * 2) * .10 * near; one.scale.setScalar(Math.max(.001, size * near * k)); one.rotation.set(Math.sin(t * .31 + n) * .14, Math.sin(t * .37 + n * 1.7) * (n === 3 ? .26 : .5), Math.sin(t * .23 + n * 3) * .07); one.rotation.y -= Math.atan2(one.position.x, (hold * back || far) - one.position.z); one.visible = k > .01; };
        drift(gold, hangs.gold, wide ? 1.15 : .82, 1); drift(slab.object, hangs.back, wide ? 1.15 : 1.0, 2);
        slab.time.value = t;
        if (signAt) { drift(sign, [signAt.x, signAt.y, -5], signAt.w * 2 * span * ((hold * back || far) + 5) * camera.aspect / near, 3); lit = ease(lit, warm ? 1 : 0, 9, dt); signStone.uniforms.face.value.setRGB(.70 - .25 * lit, .62 - .46 * lit, .90 + .1 * lit); signStone.uniforms.edge.value.setRGB(1, 1 - .35 * lit, 1); sign.scale.multiplyScalar(1 + .07 * lit); }
        // It stays behind him, whichever way space has turned.
        if (hips) { hips.getWorldPosition(aura.object.position); cast[0].slot.worldToLocal(aura.object.position).y += 1.10; cast[0].slot.localToWorld(aura.object.position).z -= .55; cast[0].slot.worldToLocal(aura.object.position); }
        // It is on him from the first step. While he is in two places at once it has nobody to hold on to.
        const torn = opening && Math.abs(opening.t - OPENING.sign) < .74;
        surge *= Math.exp(-dt * 1.5);
        aura.u.time.value = t; aura.u.surge.value = ease(aura.u.surge.value, surge, 14, dt); aura.u.power.value = ease(aura.u.power.value, torn ? 0 : opening && opening.t < .3 ? 0 : 1, torn ? 16 : 5, dt);
        steps.update(clock);
        lens.update(dt);
    }
    /** Rogue and the bots' eyes are lamps: the stone beside them takes their light. */
    function lamps() {
        glows[0].set(rogue.position.x, rogue.position.y, rogue.position.z + .3, 1.1);
        cast.filter(({ bot }) => bot).forEach((one, i) => { one.slot.localToWorld(spot.set(0, .9, .5)); glows[i + 1].set(spot.x, spot.y, spot.z, one.grow * .5); });
    }
    function resize(width, height, ratio) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        wide = camera.aspect > .9;
        // Where the page is narrow there are words over his head, so all of it hangs a little lower.
        if (wide) camera.clearViewOffset(); else camera.setViewOffset(width, height, 0, -height * .095, width, height);
        span = Math.tan(LENS * Math.PI / 360);
        hold = 0;
        // All of the sign and everybody on it, whichever way it has turned.
        const room = wide ? 11.4 : 7.6;
        far = Math.max(room / 2 / span, (wide ? 9 : 7.3) / 2 / span / camera.aspect);
        camera.position.set(0, 0, far);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        deep4.u.ar.value = before.u.ar.value = lens.u.ar.value = camera.aspect;
        deep4.u.tall.value = height * ratio;
        deep4.u.wide.value = wide ? 1 : 0;
        hall.resize(camera.aspect);
    }
    /** Who is under a point of the page, in parts of it from -1 to 1. */
    function who(x, y) {
        let best = null, least = .16;
        const near = (at, name) => { const p = at.project(camera), d = Math.hypot((p.x - x) * camera.aspect, p.y - y) / 2; if (d < least) { least = d; best = name; } };
        for (const one of cast) near(one.slot.localToWorld(new T.Vector3(0, one.kind === 'knight' ? .5 : .85, 0)), one);
        near(rogue.position.clone(), 'rogue');
        near(gold.position.clone(), 'gold'); near(slab.object.position.clone(), 'back');
        if (ninja) near(hop.here.clone().add(new T.Vector3(0, .6, 0)), 'ninja');
        return best;
    }
    return {
        load, learn, update, resize, perform,
        open, stage, bother,
        /** Somebody answered for him. */
        ask(name) { if (name === 'rogue') { visit(PLACES[0].id); return; } wish = name; nextAct = .2; },
        /** Where his head is on the page, -1 to 1. */
        head() { cast[0].slot.localToWorld(spot.set(0, 1.36, .1)).project(camera); return [spot.x, spot.y]; },
        /** Where the window has to be for him to reach it. */
        reached,
        /** Where the sign of his studio hangs on the page, so the ninja can land on it. */
        sign({ x, y, w, perch: on }) { const low = wide ? 0 : .19; hop.sign = [on[0], on[1] + low]; signAt = { x, y: y + low, w }; },
        /** Somebody points at it. */
        warm(on) { warm = on; },
        visit, hall, places: PLACES,
        leave: () => hall.leave() && reduce ? (home(), true) : hall.on,
        skip() { if (opening) { opening.t = DONE; cast[0].act = null; him.hands(null); shut(); } },
        draw() {
            renderer.clear();
            if (hall.on) { renderer.render(hall.scene, hall.camera); lens.draw(renderer); return; }
            const now = stage();
            camera.layers.enableAll(); if (now) camera.layers.disable(1);
            renderer.render(scene, camera);
            if (now) {
                before.draw(renderer);
                renderer.clearDepth();
                camera.layers.set(1);
                const { t } = opening, { sign } = OPENING, { man } = him, step = between(pace);
                if (Math.abs(t - sign) < .62) {
                    // One render for each portal, with everything behind it left away. The second time he is where the other one is.
                    const late = t > sign;
                    doors.forEach(({ plane }, i) => {
                        const by = i === +late ? 0 : late ? -step : step;
                        man.position.x += by; man.updateMatrixWorld(true);
                        renderer.clippingPlanes = [plane]; renderer.render(scene, camera);
                        man.position.x -= by;
                    });
                    man.updateMatrixWorld(true); renderer.clippingPlanes = [];
                } else renderer.render(scene, camera);
                camera.layers.enableAll();
            }
            lens.draw(renderer);
        },
        compile: () => { camera.layers.enableAll(); hall.places[0].screen.ready(); return Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(hall.scene, hall.camera)]); },
        grab() { if (hall.on) { hall.grab(); return; } held.on = true; held.x = held.y = 0; },
        drag(x, y, dx, dy) { if (hall.on) { hall.drag(dx * 6, dy * 6); return; } held.x = held.x * .4 + x * .6; held.y = held.y * .4 + y * .6; },
        drop() { if (hall.on) { hall.drop(); return; } held.on = false; held.idle = 0; },
        get away() { return held.idle < 4.5 || held.on; },
        tap(x, y) {
            if (trip) return false;
            if (hall.on) return hall.rogue(x, y) && tell('next');
            const one = who(x, y);
            if (!one) return false;
            nextAct = 8;
            if (one === 'rogue') return visit(PLACES[0].id);
            if (one === 'gold' || one === 'back') return visit(one);
            if (one === 'ninja') return leap(hop.at === 'him' ? 2 : 'him');
            if (one.kind === 'knight') return knight.ask('salute', true);
            return one.bot ? runners.jump(one.run) : perform();
        },
        /** Who is there, by name: for the page's own checks. */
        at: (x, y) => { const one = who(x, y); return one?.kind ?? one; },
        over: (x, y) => (hall.on ? hall.rogue(x, y) : !!who(x, y)),
        get ready() { return ready; },
    };
}
