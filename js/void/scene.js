/* The void. One pi in the dark with ground all the way round it: James is on it, hood up, with PiKnight beside him, and nobody else stands on a
 * pi. The shadow bots run through space on light (runners.js), Rogue goes wherever he likes, and the ninja of Nin Online leaps from one place to
 * the next. James cuts his way in himself (`opening`), and whoever is looking can take over from there (play.js). */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { makeModels } from '../gate/models.js';
import { makeKnight } from '../gate/knight.js';
import { makeSpirit } from '../gate/spirit.js';
import { makeNinja } from '../gate/ninja.js';
import { MOVES as FORMS, round as tumble } from '../gate/ninja-moves.js';
import { makeMotion } from '../gate/powers/motion.js';
import { makeGround as makeMarks, makeTrail } from '../gate/powers/world.js';
import { makeShadowBots } from './shadow-bots.js';
import { makeEcho } from './echo.js';
import { DEALS, OPENING, PLAYS } from '../gate/powers/moves.js';
import { makeBefore, makeDeep, makeLens } from './deep.js';
import { makeBody, makeGround, makeStone, outline, ringOf } from './pi.js';
import { makePlay } from './play.js';
import { BLOWS } from './rules.js';
import { makeRunners, makeSteps } from './runners.js';

const LENS = 32, SIZE = 52, DEEP = .0115, TALL = 1.62, BIG = 1.5;
/** Every move, and which way along its own line it carries him. */
export const MOVES = { frontFlip: 1, backFlip: -1, doubleFlip: 1, corkscrew: -1, combo: 1 };
const NAMES = Object.keys(MOVES), QUARTER = Math.PI / 2;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const pop = (x) => { x = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.4 * x ** 3 + 1.4 * x * x; };
const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt));

export function makeVoid(canvas, { reduce = false, system = null, save = () => {} } = {}) {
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
    const deep4 = makeDeep(T, points), before = makeBefore(T), lens = makeLens(T);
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
    let play = null, shaking = 0, under = 0;
    let him = null, motion = null, echo = null, marks = null, trails = null, knight = null, ninja = false, bots = [], ready = false;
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

    const steps = makeSteps(T, scene), runners = makeRunners(T, { steps, pageAt });
    const air = new T.Group();
    scene.add(air);
    const load = (async () => {
        const [man, knightFile, botFile] = await Promise.all([models.james('james-j5', TALL, true, true), models.optional('/assets/gate/piknight.glb'), models.optional('/assets/void/shadowbot.glb'), stealth.ready, reduce ? null : before.load(innerWidth / innerHeight > .9 ? '/assets/void/before.webp' : '/assets/void/before-tall.webp')]);
        him = man;
        him.wear(0, 0);
        him.reveal.value = 1;
        him.energy.value = 1.5;
        const me = settle('him', -.012, .06, .5, BIG, { way: ring });
        me.stride = .45;
        me.body.add(him.man);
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

    /** One move at a time, between frames, so the page never stands still while it learns them. */
    async function learn() {
        if (reduce || !him) return;
        const aside = (work) => { const { parent } = him.man; him.man.removeFromParent(); him.man.position.set(0, 0, 0); him.man.quaternion.identity(); try { work(); } finally { parent.add(him.man); } };
        const bot = bots[0], park = (work) => { if (!bot) { work(); return; } const { parent } = bot.root; bot.root.removeFromParent(); bot.root.position.set(0, 0, 0); bot.root.quaternion.identity(); try { work(); } finally { parent.add(bot.root); } };
        aside(() => { motion = makeMotion(T, him); if (bot) park(() => { echo = makeEcho(T, him, bot); }); });
        motion.moves.opening = OPENING;
        aside(() => motion.bake('opening'));
        Object.assign(motion.moves, DEALS);
        Object.assign(motion.moves, PLAYS);
        for (const name of Object.keys(DEALS)) aside(() => motion.bake(name));
        for (const name of Object.keys(PLAYS)) aside(() => { motion.bake(name); if (bot && BLOWS.includes(name)) park(() => echo.learn(name, motion)); });
        play = makePlay(T, { world, ring, points, size: SIZE, me: cast[0], him, motion, trails, lens, camera, system, knight, save, shake: (hard) => { shaking = Math.max(shaking, hard); },
            bots: { come() { for (const one of cast) if (one.bot) raid(one); } }, ninja: { come() { hop.raid = { t: 0 }; } } });
        for (const name of NAMES) {
            await new Promise((done) => setTimeout(done, 30));
            aside(() => motion.bake(name));
        }
        ready = true;
    }

    /** Which way to go so that they stay on their own stretch: 1 is to their left as we see them upright. */
    const inward = (one) => { const off = one.home - one.s; return Math.abs(off) > .12 ? -Math.sign(off) : (Math.random() < .5 ? -1 : 1); };
    let order = 0;
    function start(one, name, wait = 0, way = inward(one)) {
        if (!ready || one.act || one.bot) return false;
        one.walk = null;
        one.act = { name, t: -wait, reach: name === 'combo' ? .3 : 1, way: way * MOVES[name], beat: 0, hold: 0 };
        return true;
    }
    /** The ninja never stays. He leaps from one place to the next and does something of his own where he lands; there is light under him while he
     *  is there, and the sign of the studio will do as well. */
    const FORM = ['signs', 'blows', 'perch'], hop = { at: 1, to: null, t: 0, long: 1, wait: 2.2, n: 0, over: false, act: null, land: 9, raid: null, yaw: 0, from: new T.Vector3(), here: new T.Vector3(), goal: new T.Vector3(), sign: null, beat: 0 };
    const AIR = { wide: [null, [-.56, .30], [.40, .70], [.90, .02], [.54, -.66], [-.30, -.72]], tall: [null, [-.72, .42], [.70, .30], [.74, -.16], [-.74, -.24], [.10, -.62]] }, flat = new T.Quaternion();
    let form = 0;
    function perch(i, out) {
        if (i === 'him') return cast[0].slot.parent.localToWorld(out.copy(cast[0].slot.position).add(up.set(1.5, 0, .1)));
        const [x, y] = i ? AIR[wide ? 'wide' : 'tall'][i] : hop.sign;
        return pageAt(out, x, y, -5);
    }
    function train(name = FORM[form++ % FORM.length]) { if (reduce || !ninja || hop.act || hop.to !== null) return false; hop.act = { name, t: 0 }; hop.wait = FORMS[name].ends + .5; return true; }
    function leap(to) { if (hop.to !== null || hop.raid) return false; Object.assign(hop, { to, t: -.16, act: null, n: hop.n + 1 }); hop.over = hop.n % 4 === 0 && !cast[0].act; hop.from.copy(hop.here); hop.long = .62 + .05 * hop.from.distanceTo(perch(to, hop.goal)); return true; }
    function roam(dt, time, size) {
        const look = [Math.sin(time * .41) * .2, Math.sin(time * .29) * .06];
        hop.land += dt;
        if (hop.raid) {
            // Called: he comes down beside somebody and goes from one to the next.
            const ally = play.game?.allies.find(({ who }) => who === 'ninja'), k = hop.raid;
            k.t += dt;
            if (!ally) { air.getWorldPosition(hop.here); scene.attach(air); hop.raid = null; air.rotation.set(0, 0, 0); hop.to = null; leap(1); return; }
            if (air.parent !== world) world.add(air);
            const at = ring.at(-ally.x), runs = Math.min(1, Math.abs(ally.speed) / 3);
            air.position.set(at.x, at.y, .30); air.rotation.set(0, 0, at.turn); air.scale.setScalar(1.35);
            k.phase = (k.phase ?? 0) + Math.abs(ally.speed) * dt * .9;
            stealth.set({ y: Math.max(0, 3.4 - k.t * 14), yaw: ally.way * 1.35, run: runs, leap: k.t < .24 ? 1 : 0, phase: k.phase, speed: Math.abs(ally.speed), act: runs < .2 && k.t > .3 ? { name: 'blows', t: .35 + (k.t * 1.5) % .68 } : null }, { time, dt, look, fresh: k.t === dt });
            return;
        }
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
        if (!me || !start(me, name, 0, name === 'combo' ? -1 : undefined)) return false;
        knight?.ask(order % 3 ? 'cheer' : 'salute');
        return true;
    }
    /** A bot leaves what it was doing and comes down on the big pi, while it is needed there. */
    function raid(one) { one.act = one.walk = null; one.raid = { t: -.16 * one.nth }; world.add(one.slot); }
    function fight(one, dt) {
        const ally = play.game?.allies.find(({ who, n }) => who === 'bot' && n === one.nth), { bot, raid: k } = one;
        if (!ally) { one.raid = null; one.run.fresh = true; scene.add(one.slot); return; }
        k.t += dt;
        const at = ring.at(-ally.x), high = Math.max(0, 4.5 - Math.max(0, k.t) * 13);
        one.slot.position.set(at.x - Math.sin(at.turn) * high, at.y + Math.cos(at.turn) * high, .30); one.slot.rotation.set(0, 0, at.turn); one.slot.scale.setScalar(.86);
        one.face = ease(one.face, ally.way * QUARTER * .85, 14, dt);
        bot.root.position.set(0, 0, 0); bot.root.quaternion.identity();
        if (ally.blow > 0) echo.show(bot, BLOWS[ally.n2 % 3], .3 - ally.blow); else { one.step += Math.abs(ally.speed) * dt; bot.begin(); bot.stand(clock, one.seed, .3); bot.walk(one.step / 1.5, Math.min(1, Math.abs(ally.speed) / 1.5)); }
        bot.root.position.x = 0;
        bot.root.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(moment.set(0, 1, 0), one.face));
    }
    /** The system wants something from him. He sees to it, facing us; nobody copies that. */
    let wish = null, rounds = 0;
    function bother() {
        const me = cast[0];
        if (!ready || !system || me.act || system.open || !upright()) return false;
        me.walk = null;
        system.next(); since = 0;
        me.act = { name: wide ? 'deal' : 'raise', t: 0, reach: 0, way: 0, beat: 0, hold: 0 };
        return true;
    }
    /** Where his fingertip is, or will be, when he touches what the system put there. -1 to 1 on the page. */
    function reached() {
        const me = cast[0], made = motion.bake(wide ? 'deal' : 'raise');
        me.slot.localToWorld(spot.copy(motion.point(made, DEALS.deal.touch, 'RightHandIndex4', undefined, 0))).project(camera);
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
        const made = motion.bake(act.name), t = Math.min(act.t, made.ends), heading = one.from = act.way * QUARTER * smooth(act.t / .34);
        // The way along his own line becomes the way along the ground, so he comes down on the surface wherever it has turned to.
        const root = him.man;
        him.hands('both'); motion.show(made, t, undefined, heading);
        const shift = root.position.x;
        root.position.x = 0;
        place(one, shift * one.stride * act.reach);
        if (one.kind === 'him') {
            while (act.beat < made.hits.length && t >= made.hits[act.beat][0]) {
                if (made.hits[act.beat][2] === 'touch') { act.beat++; if (system?.open) { const [x, y] = reached(); system.touch(); lens.ring(x, y, .035, .6, .5); } continue; }
                const [when, hard, what, limb = 'Hips'] = made.hits[act.beat++], spot = motion.point(made, when, what === 'land' || what === 'jump' ? 'LeftToeBase' : limb, undefined, heading);
                spot.x -= shift;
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
        if (play?.on) {
            // Wherever he runs, that is the top of the world. In one part of it, the bottom.
            const { him: h } = play.game;
            under = play.game.realm() === 'under' ? Math.PI : 0;
            rest.setFromEuler(tilt.set(.05, -.12 + Math.sin(clock * .3) * .05, -ring.at(-h.x).turn + under, 'XYZ'));
            world.quaternion.slerp(rest, 1 - Math.exp(-dt * 6.5));
            held.idle = 99; since = 0; quarter = 0;
            return;
        }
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

    const spot = new T.Vector3(), look = new T.Vector3(0, 0, 8);

    // He cuts his way in. The world before this one is a picture of his first site, and he stands in it, then between it and here.
    let opening = null, bend = 0, lap = 0;
    const from = new T.Vector3(), aim = new T.Vector3(), eyeAt = new T.Vector3(), DONE = OPENING.ends;
    const COMES = { bot: .35, knight: .45 };
    function open() {
        const me = cast[0];
        if (reduce || !me || !motion) return false;
        opening = { t: 0, said: 0 };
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
        const k = opening, t = k.t += dt, { sign, burst } = OPENING, gone = t - burst, apart = smooth((t - sign) / .75), { u } = before;
        for (const one of cast) if (one !== cast[0]) { one.grow = pop((gone - COMES[one.kind] - (one.nth ?? 0) * .14) / .5); if (one.kind === 'knight') place(one); }
        him.energy.value = 1.5 + 1.8 * Math.exp(-Math.max(0, t - sign) * 3) * (t > sign ? 1 : 0) + 2.4 * (gone > 0 ? Math.exp(-gone * 2.4) : 0);
        // All of him, then out, with the lens as wide as it goes in between.
        const near = (wide ? 1.72 : 2.0) / span * (1 - .07 * smooth(t / burst)), out = gone < 0 ? 0 : 1 - (1 - Math.min(1, gone / 1.65)) ** 3, full = hold * back || far;
        from.set(eyeAt.x, eyeAt.y, eyeAt.z + near);
        camera.position.lerpVectors(from, aim.set(0, 0, full), out);
        aim.copy(eyeAt).multiplyScalar(1 - out);
        camera.fov = LENS + 40 * (gone < 0 ? 0 : Math.sin(Math.PI * Math.min(1, gone / 1.3) ** .5) ** 2);
        camera.up.set(0, 1, 0);
        camera.lookAt(aim);
        camera.rotateZ(-Math.PI * 2 * (gone < 0 ? 0 : smooth(gone / 1.6)));
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        spot.copy(eyeAt).project(camera);
        u.at.value.set(gone < 0 ? spot.x : u.at.value.x, gone < 0 ? spot.y : u.at.value.y);
        u.born.value = smooth(t / .55);
        u.gap.value = t > sign ? .012 + apart * Math.min(.50, camera.aspect * .62) : 0;
        u.near.value = 1.06 + .05 * smooth(t / burst);
        u.fall.value = Math.max(0, gone / 1.15);
        bend += dt * (gone < 0 ? 0 : 5 * Math.exp(-gone * 1.8));
        if (!k.said && t > sign) { k.said = 1; lens.ring(spot.x, spot.y, .09, .7, 2.2); }
        if (k.said === 1 && gone > 0) { k.said = 2; lens.ring(spot.x, spot.y, .13, 1.1, 2.6); }
        if (t >= DONE) shut();
    }
    /** He is through: everything as it is from now on. */
    function shut() {
        opening = null;
        him.energy.value = 1.5;
        for (const one of cast) { one.grow = 1; if (one.kind === 'knight') place(one); }
        before.free();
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
        if (!opening) orient(dt);
        for (const one of others) {
            one.rotation.x += dt * .06; one.rotation.y += dt * .09;
            // Nothing drifts behind the words: those corners stay black.
            const at = one.getWorldPosition(spot).project(camera);
            one.visible = wide ? !((at.x < -.4 && at.y > .58) || (Math.abs(at.x) > .4 && at.y < -.68)) : at.y > -.62 && at.y < .66;
        }
        trails?.forEach(({ mesh }) => { mesh.visible = false; });
        if (him) {
            play?.update(dt);
            if (!reduce && ready && !opening && !play?.on && (nextAct -= dt) < 0) {
                // What somebody asked for comes first. Otherwise: the system, a move, the system, a move or a walk.
                if (cast[0].act) nextAct = .1;
                else if (wish) { if (wish === 'combo') leap('him'); perform(wish); wish = null; nextAct = 7; } else {
                    if (++rounds % 2 && bother()) nextAct = 5.6;
                    else { if (rounds % 4 === 0 && Math.random() < .6) stroll(); else perform(); nextAct = 6.5 + Math.random() * 2; }
                }
            }
            for (const one of cast) {
                if (one.kind === 'knight') { one.scale = ease(one.scale, play?.on ? BIG * .66 : BIG * 1.45, 5, dt); one.z = ease(one.z, play?.on ? -.06 : .34, 5, dt); if (!opening) place(one); knight.root.rotation.y = .1; knight.update(dt, { time: clock, wait: 1, reduce }); continue; }
                if (one.kind === 'him' && play?.on) continue;
                if (one.raid) { fight(one, dt); one.bot.blink(1); continue; }
                if (one.bot) runners.move(one.run, one.bot, one.slot, { dt, time: clock, wide, near: front, size: (wide ? 1.15 : 1.25) * same(), grow: one.grow, reduce });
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
            if (!opening) {
                // Playing, the eye goes with him. Otherwise it is where all of the sign can be seen.
                shaking *= Math.exp(-7 * dt);
                const on = play?.on, k = 1 - Math.exp(-dt * (on ? 5 : 3));
                if (on) cast[0].slot.localToWorld(aim.set(0, .7, 0)); else aim.set(0, 0, 0);
                if (on) { aim.y += wide ? .75 : -.55; aim.z = wide ? 9.4 : 11.2; } else aim.z = hold * back;
                if (on || eyeAt.on) { camera.position.lerp(aim, k); eyeAt.on = on || Math.abs(camera.position.z - aim.z) > .05; } else camera.position.copy(aim);
                if (shaking > .01) { camera.position.x += Math.sin(clock * 91) * shaking * .16; camera.position.y += Math.sin(clock * 77) * shaking * .16; }
            }
        }
        if (opening) expand(dt);
        bend = ease(bend, 0, .8, dt);
        beyond(dt);
        lamps();
    }
    let hurry = 0, past = 0, aside = 1, front = 1;
    const up = new T.Vector3();
    /** A place on the page (-1 to 1) at some depth, wherever the eye is. */
    function pageAt(out, x, y, depth) { const mid = opening ? out.set(0, 0, hold * back || far) : out.copy(camera.position), reach = span * (mid.z - depth); return out.set(mid.x + x * reach * camera.aspect, mid.y + y * reach, depth); }
    /** How much larger something at the back has to be to look the same while the eye comes and goes. */
    const same = () => (((opening ? hold * back || far : camera.position.z) + 5) / (far + 5)) * far / (wide ? 19.9 : 27.5);
    function beyond(dt) {
        const t = clock, k = opening ? pop((opening.t - OPENING.burst - .8) / .6) : 1;
        // Where the page is narrow there is only room for one thing at a time.
        aside = ease(aside, play?.on && !wide ? 0 : 1, 5, dt);
        own.visible = k * aside > .01;
        // Where he is on the page, whatever the distance: to the right of the sign, or over it where the page is narrow.
        const depth = -5, near = same();
        front = ease(front, play?.on ? 0 : 1, 3, dt);
        own.scale.setScalar(Math.max(.001, k * aside) * (wide ? .8 : .8) * near);
        pageAt(own.position, wide ? .775 : .56, (wide ? .30 : .735), depth).y += Math.sin(t * .5) * .12 * near;
        if (ninja) { air.visible = (hop.raid || aside > .3) && (!opening || opening.t > OPENING.burst + .5); roam(dt, t, (wide ? 1.5 : 1.35) * near); }
        own.rotation.set(.12 + Math.sin(t * .31) * .12, -.34 + Math.sin(t * .23) * .22, .10 + Math.sin(t * .19) * .10);
        own.updateMatrixWorld(true);
        hurry = ease(hurry, 0, .9, dt);
        // Rogue has all of it to himself: round, behind and through the big one. He slows down to look at things.
        if (!reduce) lap += dt * (.55 + .45 * Math.sin(t * .5) + hurry);
        const size = (wide ? 1.53 : 1.56) * near * Math.max(.01, k), deep = -3.5 + 5.5 * Math.sin(lap * .61);
        pageAt(spot, (wide ? .46 : .55) * Math.sin(lap * .47 + .9) + .20 * Math.sin(lap * 1.13), .10 + (wide ? .38 : .34) * Math.sin(lap * .71 + 1.2) + .05 * Math.sin(lap * 2.3), deep > -5 ? -5 + (deep + 5) * front : deep);
        rogue.update({ target: spot, look: look.set(0, 0, 12), rate: 5, excite: .35, size, visible: k > .3, flaring: hurry > .4, time: clock, dt, reduce });
        pale.uniforms.glows.value[0].set(rogue.position.x, rogue.position.y, rogue.position.z + .3, 1.5);
        // The wall turns as space turns, and runs when it is bent.
        up.set(0, 1, 0).applyQuaternion(world.quaternion);
        const roll = Math.atan2(up.x, up.y), { u, v } = deep4;
        up.set(0, 0, 1).applyQuaternion(world.quaternion);
        u.roll.value = roll; u.shift.value.set(up.x * .22, up.y * .22); u.bend.value = bend;
        past += dt * (1 + bend * 1.5);
        u.time.value = past;
        v.one.value = past * .17; v.two.value = past * .11 + .6;
        v.show.value = ease(v.show.value, play?.on ? .25 : 1, 2, dt);
        steps.update(clock);
        lens.update(dt);
    }
    /** Rogue and the bots' eyes are lamps: the stone beside them takes their light. */
    function lamps() {
        glows[0].set(rogue.position.x, rogue.position.y, rogue.position.z + .3, 1.1);
        if (play?.on) { cast[0].slot.localToWorld(spot.set(0, .8, .9)); glows[0].set(spot.x, spot.y, spot.z, .55); }
        cast.filter(({ bot }) => bot).forEach((one, i) => { one.slot.localToWorld(spot.set(0, .9, .5)); glows[i + 1].set(spot.x, spot.y, spot.z, one.raid ? .8 : .5); });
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
    }
    /** Who is under a point of the page, in parts of it from -1 to 1. */
    function who(x, y) {
        let best = null, least = .16;
        const near = (at, name) => { const p = at.project(camera), d = Math.hypot((p.x - x) * camera.aspect, p.y - y) / 2; if (d < least) { least = d; best = name; } };
        for (const one of cast) near(one.slot.localToWorld(new T.Vector3(0, one.kind === 'knight' ? .5 : .85, 0)), one);
        near(rogue.position.clone(), 'rogue');
        if (ninja && !hop.raid) near(hop.here.clone().add(new T.Vector3(0, .6, 0)), 'ninja');
        return best;
    }
    return {
        load, learn, update, resize, perform,
        open, stage, bother,
        /** Somebody answered for him. */
        ask(name) { wish = name; nextAct = .2; },
        /** Where his head is on the page, -1 to 1. */
        head() { cast[0].slot.localToWorld(spot.set(0, 1.36, .1)).project(camera); return [spot.x, spot.y]; },
        /** Where the window has to be for him to reach it. */
        reached,
        /** Where the sign of his studio hangs on the page, so the ninja can land on it. */
        sign(x, y) { hop.sign = [x, y]; },
        /** Somebody takes over, from this many digits on. */
        begin(count, tells) { if (!ready || opening || play.on) return false; cast[0].act = cast[0].walk = null; system?.clear(); play.begin(count, tells); return true; },
        leave() { if (!play?.on) return; for (const one of cast) if (one.raid) fight(one, 0); play.end(); const me = cast[0]; me.s = me.home; me.face = 0; me.act = null; place(me); nextAct = 3; under = 0; },
        get input() { return play.input; },
        get game() { return play?.game ?? null; },
        get under() { return under > 0; },
        skip() { if (opening) { opening.t = DONE; cast[0].act = null; him.hands(null); shut(); } },
        draw() {
            renderer.clear();
            const now = stage();
            camera.layers.enableAll(); if (now) camera.layers.disable(1);
            renderer.render(scene, camera);
            if (now) {
                before.draw(renderer);
                renderer.clearDepth();
                camera.layers.set(1); renderer.render(scene, camera); camera.layers.enableAll();
            }
            lens.draw(renderer);
        },
        compile: () => { camera.layers.enableAll(); return renderer.compileAsync(scene, camera); },
        grab() { held.on = true; held.x = held.y = 0; },
        drag(x, y) { held.x = held.x * .4 + x * .6; held.y = held.y * .4 + y * .6; },
        drop() { held.on = false; held.idle = 0; },
        get away() { return held.idle < 4.5 || held.on; },
        tap(x, y) {
            const one = who(x, y);
            if (!one) return false;
            nextAct = 8;
            if (one === 'rogue') { rogue.twirl(); hurry = 4; return true; }
            if (one === 'ninja') return leap(hop.at === 'him' ? 2 : 'him');
            if (one.kind === 'knight') return knight.ask('salute', true);
            return one.bot ? !one.raid && runners.jump(one.run) : perform();
        },
        over: (x, y) => !!who(x, y),
        get ready() { return ready; },
    };
}
