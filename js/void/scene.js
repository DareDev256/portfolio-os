/* The void. One pi in the dark with ground all the way round it: James is on it, hood up, with PiKnight beside him, and nobody else stands on a
 * pi. The shadow bots run through space on light (runners.js), Rogue goes wherever he likes, and the ninja of Nin Online leaps from one place to
 * the next. James walks in himself, through two portals (`opening`). */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { makeModels } from '../gate/models.js';
import { makeKnight } from '../gate/knight.js';
import { makeSpirit } from '../gate/spirit.js';
import { makeFlames, makeTricks } from './rogue.js';
import { makeSolids } from './solid.js';
import { makeWander } from './wander.js';
import { makeNinja } from '../gate/ninja.js';
import { MOVES as FORMS, round as tumble } from '../gate/ninja-moves.js';
import { makeMotion } from '../gate/powers/motion.js';
import { makeGround as makeMarks, makeTrail } from '../gate/powers/world.js';
import { makeShadowBots } from './shadow-bots.js';
import { OPENING, OPENING_TALL } from '../gate/powers/moves.js';
import { makeGhosts } from '../gate/powers/world.js';
import { lifted, pocketed, STILL } from './still.js';
import { makeBefore, makeDeep, makeLens } from './deep.js';
import { makeBody, makeGround, makeStone, outline, ringOf } from './pi.js';
import { makeRunners, makeSteps } from './runners.js';
import { makeArmy } from './army.js';
import { makeHall, PLACES } from './hall.js';
import { makeSelect } from './select.js';
import { makeSkills } from './skills.js';
import { makeStorm } from './storm.js';
import { makeFilm, WAIT } from './film.js';
import { GRACE, makeDark, moment as dueAt } from './dark.js';
import { makeAura, makeGold, makeSign, makeSlab } from './things.js';

const LENS = 32, SIZE = 52, DEEP = .0115, TALL = 1.62, BIG = 1.5;
/** Every move, and which way along its own line it carries him. */
export const MOVES = { frontFlip: 1, backFlip: -1, doubleFlip: 1, corkscrew: -1, rises: 0, surges: 0 };
/** What he does by himself, one after the other. He does not turn over in the air for nothing: he is everywhere at once (James, 1 January 2027). */
export const ALONE = ['everywhere', 'surges', 'everywhere', 'rises'];
const NAMES = Object.keys(MOVES), QUARTER = Math.PI / 2;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const pop = (x) => { x = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.4 * x ** 3 + 1.4 * x * x; };
const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt));

export function makeVoid(canvas, { reduce = false, system = null, desk = null, tell = () => {} } = {}) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setClearColor('#000000', 1);
    renderer.autoClear = false;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, 1, .1, 90), world = new T.Group();
    const white = new T.DirectionalLight('#fff1f6', 2.5), violet = new T.DirectionalLight('#a447ff', 3.4);
    white.position.set(-2, 4, 6); violet.position.set(-2, 3, -4);
    scene.add(white, violet, new T.HemisphereLight('#dbc9ef', '#4a1c6e', 1.9), world);

    const points = outline(), ground = makeGround(points, SIZE), deep = [16, 36], ring = makeGround(ringOf(points), SIZE);
    const stone = makeStone(T, '#290784', '#b06cff', [60, 90]), glows = stone.uniforms.glows.value;
    const big = new T.Mesh(makeBody(T, points, SIZE, DEEP), stone);
    world.add(big);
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
    const solids = makeSolids(T, [{ object: big, size: SIZE, deep: DEEP, stone }, { object: own, size: 29, deep: .014, stone: pale }, ...others.map((object) => ({ object, size: 16, deep: DEEP, stone: object.material }))]);
    const dust = new T.BufferGeometry(), grains = new Float32Array(1100 * 3);
    for (let i = 0; i < grains.length; i++) grains[i] = (Math.random() - .5) * [40, 34, 36][i % 3];
    dust.setAttribute('position', new T.BufferAttribute(grains, 3));
    world.add(new T.Points(dust, new T.PointsMaterial({ color: '#b9a3e6', size: .022, transparent: true, opacity: .6, depthWrite: false })));

    const models = makeModels(T), rogue = makeSpirit(T), stealth = makeNinja(T, models, { reduce });
    const flames = makeFlames(T);
    scene.add(rogue.object, flames.object);
    let him = null, ghosts = null, motion = null, marks = null, trails = null, knight = null, ninja = false, bots = [], ready = false;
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
    const steps = makeSteps(T, scene), runners = makeRunners(T, { steps, pageAt, clear: solids.clear, near: (one, at) => solids.touch(one, at, .8) });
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
        const known = new Set(scene.children);
        ghosts = makeGhosts(T, him, scene, 10);
        for (const part of scene.children) if (!known.has(part)) part.layers.set(3);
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
    let trip = null, army = null;
    const hall = makeHall(T, { points, wall: deep4.wall, rogue, lens, reduce, tell, people: {
        him: () => him,
        bots: () => bots.map((bot, i) => Object.assign(bot, { slot: cast.find(({ nth }) => nth === i).slot })),
        ninja(parent, { x, y, size, time, dt, form: asked = false, quiet = false, yaw = -.3 }) {
            if (!ninja) return;
            if (air.parent !== parent) { parent.add(air); hop.act = null; }
            air.visible = true; air.scale.setScalar(size);
            // Without motion he keeps to his own middle, so it is moved for him.
            if (reduce) { air.position.set(x, y, .15); x = y = 0; }
            if (hop.act && (hop.act.t += dt) >= FORMS[hop.act.name].ends) hop.act = null;
            if (asked && !reduce) hop.act = { name: FORM[form++ % FORM.length], t: 0 };
            else if (!quiet && !reduce && !hop.act && Math.floor(time / 6) !== hop.turn) { hop.turn = Math.floor(time / 6); hop.act = { name: FORM[hop.turn % FORM.length], t: 0 }; }
            stealth.set({ x: x / size, y: y / size, z: .12, yaw, crouch: 0, act: hop.act }, { time, dt, look: [Math.sin(time * .4) * .3, -.1], floor: y / size + .02 });
        },
    } });
    /** PiKnight runs the system. Ask him and he opens it: a line goes down the page, and under it is what all of this is made of. */
    const wires = new T.MeshBasicMaterial({ color: '#8b4dff', wireframe: true, transparent: true, opacity: .24, depthWrite: false, toneMapped: false }), opened = { t: 9, long: 0 }, size_ = new T.Vector2(), INK = new T.Color('#e9dcff');
    let beat = 1 / 60, drawn = 0;
    function xray(long = 3.2) { if (reduce || opened.t < opened.long) return false; opened.t = 0; opened.long = long + 1.1; lens.ring(0, .2, .05, .9, 1.6); return true; }
    /** How much of the page is open, and from which end. */
    const open_ = () => { const { t, long } = opened; if (slip > 0 && t >= long) return slipped; return t >= long ? 0 : Math.min(smooth(t / .62), 1 - smooth((t - long + .5) / .5)); };
    /** Without his sign he cannot hold all of it together, and for a moment some of it shows what it is made of. */
    let slip = 0, slipped = 0, slips = 0;
    /** Measured here, on the machine of whoever is looking. */
    const figures = () => [['Triangles', drawn.toLocaleString('en-CA')], ['Drawn a second', String(Math.round(1 / beat))], ['Gravity', 'Optional']];
    function service() {
        if (!knight) return false;
        if (desk?.open) { desk.clear(); return true; }
        calmed(); system?.clear(); xray(3.2);
        knight.ask('salute', true); nextAct = 7;
        setTimeout(() => { if (!hall.on && !select.on && !trip && !storm.on) { desk?.show(); fed = false; } }, 500);
        return true;
    }
    /** Only what is a solid has lines to show: light, dust and sparks are left out. */
    function lines(what, eye_) {
        const out = [];
        what.traverse((part) => { const { geometry: shape } = part; if (part.visible && shape && (!part.isMesh || ((shape.isInstancedBufferGeometry || (!shape.index && shape.attributes.position.count % 3) || part.material.blending === T.AdditiveBlending)))) out.push(part); });
        for (const part of out) part.visible = false;
        what.overrideMaterial = wires;
        renderer.render(what, eye_);
        what.overrideMaterial = null;
        for (const part of out) part.visible = true;
    }
    /** A scene, and as much of it as is open drawn again as bare lines. */
    function paint(what, eye_) {
        const k = open_();
        // Once it is open from top to bottom there is nothing else to see, so nothing else is drawn.
        if (k < 1) { renderer.render(what, eye_); drawn = renderer.info.render.triangles; }
        if (k <= 0) return;
        renderer.getSize(size_);
        const h = Math.round(size_.y * k), low = size_.y - h;
        renderer.setScissorTest(true);
        renderer.setScissor(0, low, size_.x, h); renderer.clear();
        lines(what, eye_);
        if (k < 1) { renderer.setScissor(0, low, size_.x, 3); renderer.setClearColor(INK, 1); renderer.clear(); renderer.setClearColor(0x000000, 1); }
        renderer.setScissorTest(false);
    }
    /** A move as it is shown: learn() has put his hands away in all of them. */
    const moveOf = (name) => motion.bake(name);
    /** Touch him and it is a character select (select.js). The eye goes into his hood, and comes out of it there. */
    const select = makeSelect(T, { lens, aura, rogue, reduce, tell, people: {
        him: () => him, bots: hall.people.bots, ninja: hall.people.ninja, knight: () => knight,
        xray, figures,
        skills: () => skills, storm: () => everywhere(true),
        move: (name) => (ready ? moveOf(name) : null),
        show: (made, t) => motion.show(made, t),
        /** Everybody back to where they are in the void. */
        back() {
            const me = cast[0], guard = cast.find(({ kind }) => kind === 'knight');
            me.body.add(him.man); me.slot.add(aura.object); aura.object.quaternion.identity();
            if (guard) { guard.body.add(knight.root); if (knight.was) knight.root.scale.setScalar(knight.was); }
            for (const one of cast) if (one.bot) { scene.add(one.slot); one.run.fresh = true; }
            scene.add(rogue.object, air); air.position.set(0, 0, 0);
        },
    } });
    /** He learns the rest of it while the page is already moving: alone, at the middle of an empty world. */
    const alone = (work) => { const { parent } = him.man; him.man.removeFromParent(); him.man.position.set(0, 0, 0); him.man.quaternion.identity(); try { return work(); } finally { him.man.position.set(0, 0, 0); him.man.quaternion.identity(); parent?.add(him.man); } };
    const skills = makeSkills(T, { renderer, scene: select.scene, camera: select.camera, him: () => him, motion: () => motion, aside: alone });
    /** All over the void. From the select he comes out for it and goes back in when it is over (`back`). */
    let back_ = false;
    const storm = makeStorm(T, { scene, camera, him: () => him, motion: () => motion, pageAt, clear: solids.clear, home: (out) => cast[0].slot.localToWorld(out.set(0, .84, 0)),
        step(i, { x, y, h }) { if (h > .9 || i % 5 === 0) lens.ring(x, y, .03 + h * .03, .7, .5 + h); bend += .10; },
        hit() { const [x, y] = mid(); surge = 3.4; bend += 1.4; lens.ring(x, y, .18, 1.3, 2.8); marks.dust(moment.set(0, .02, 0), 1.6, clock, 20); arise(3.0); knight?.ask('salute'); } });
    const mid = () => { cast[0].slot.localToWorld(spot.set(0, .84, 0)).project(camera); return [spot.x, spot.y]; };
    /** Nobody has touched the page for `quiet` seconds. */
    const film = makeFilm(T, { camera, lens: (at) => LENS + 7 * smooth((at - 5) / 5) * (1 - smooth((at - 12.5) / 5)), held: (on) => tell('film', on) }), face = new T.Vector3();
    let quiet = 0;
    const waits = () => !reduce && ready && quiet > WAIT && !film.on;
    function watch(dt) {
        if (dark.on) { quiet = 0; return; }
        quiet += dt;
        if (waits() && !opening && !trip && !storm.on && !cast[0].act && !cast[0].walk && !held.on && !tricks.name && !flames.on && held.idle > 4.5 && opened.t > opened.long + .5 && quarter % 4 === 0 && up.set(0, 1, 0).applyQuaternion(world.quaternion).y > .95) { system?.clear(); desk?.clear(); nextAct = 99; film.begin(); }
        if (film.update(dt, { far: hold * back || far, wide, gold: gold.position.toArray(), head: cast[0].slot.localToWorld(face.set(0, 1.34, .1)).toArray() })) { if (!everywhere()) film.stop(); }
        // In the dark the eye goes back to where it can see all of it.
        if (film.on && storm.gone) { film.stop(true); quiet = 0; if (ALONE[order % ALONE.length] === 'everywhere') order++; }
    }
    /** Somebody is here. True when that is all they did: they had the page given back. */
    function touch() { quiet = 0; if (!film.on) return false; film.stop(); if (!storm.on) nextAct = 2.5; return true; }
    function everywhere(back = false) {
        if (reduce || !ready || storm.on || opening || trip || hall.on) return false;
        system?.clear(); army?.clear(); calmed();
        cast[0].act = cast[0].walk = null;
        if (back) { select.exit(); opened.t = 9; hop.act = null; hop.at = 1; hop.to = null; hop.wait = 1.5; rogue.position.copy(own.position); trip = { t: 0, way: -1, pick: 'james', then: () => everywhere_() }; held.idle = 99; } else everywhere_();
        back_ = back;
        return true;
    }
    function everywhere_() {
        const me = cast[0]; me.act = me.walk = null; nextAct = 99; system?.clear(); hurry = 1;
        for (const [i, tint] of ['#e9dcff', '#8b4dff', '#b98cff'].entries()) setTimeout(() => { if (storm.on) lens.ring(...mid(), .04 + i * .02, .5, .6); }, 950 + i * 130);
        storm.begin(wide, (whole) => { nextAct = 2.5; if (back_ && whole) { trip = { t: 0, way: 1, pick: 'james' }; } });
    }
    /** Somebody wants out of the select. He may be all over the void for it. */
    function unselect() {
        if (select.on) return select.leave();
        if (!back_) return false;
        back_ = false; if (trip) { trip.then = null; if (trip.way > 0) trip.way = -1, trip.t = 0; }
        nextAct = 3; tell('unpick');
        return true;
    }
    function pick(id = 'james') {
        if (opening || trip || hall.on || select.on || !him || !knight) return false;
        storm.stop(); calmed();
        system?.clear();
        cast[0].act = cast[0].walk = null;
        if (reduce) { army?.clear(); select.enter(id); return true; }
        trip = { t: 0, way: 1, pick: id };
        surge = 2.4; bend += .5; opened.t = 9;
        return true;
    }
    function unpick() {
        select.exit(); opened.t = 9;
        hop.act = null; hop.at = 1; hop.to = null; hop.wait = 1.5;
        rogue.position.copy(own.position);
        if (!reduce) trip = { t: 0, way: -1, pick: 'james' };
        nextAct = 3; held.idle = 99;
        tell('unpick');
    }
    function visit(id) {
        const i = PLACES.findIndex((one) => one.id === id);
        if (i < 0 || opening || trip || select.on) return false;
        storm.stop(); calmed();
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
        if (trip.pick) {
            const k = Math.min(1, (trip.t += dt) / (trip.way > 0 ? .55 : .85)), u = trip.way > 0 ? k ** 2.4 : (1 - k) ** 3, far_ = hold * back;
            cast[0].slot.localToWorld(aimAt.set(0, 1.28, .1));
            camera.position.set(aimAt.x * u, aimAt.y * u, far_ + (aimAt.z + .9 - far_) * u);
            camera.rotation.set(0, 0, trip.way * -.35 * u * u);
            if (k < 1) return;
            const { way, pick: id, then } = trip;
            trip = null; if (way > 0) back_ = false; camera.rotation.set(0, 0, 0);
            if (way > 0) { army?.clear(); lens.ring(0, 0, .14, .8, 2.2); select.enter(id); } else then?.();
            return;
        }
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
        for (const name of ['opening', 'openingTall', 'looks']) aside(() => pocketed(him, motion, name));
        for (const name of NAMES) {
            await new Promise((done) => setTimeout(done, 30));
            aside(() => pocketed(him, motion, name));
        }
        // Being cut in two is another way of drawing him, and it is tried once in the dark so it does not stutter later.
        camera.layers.set(1); renderer.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), 99)]; renderer.render(scene, camera); renderer.clippingPlanes = []; camera.layers.enableAll(); renderer.clear();
        // His shadows are made from him as he stands with his hands away.
        aside(() => { him.pose('stand'); him.man.updateMatrixWorld(true); him.pocket(); select.learn(); });
        aside(() => { him.pose('stand'); him.man.updateMatrixWorld(true); him.pocket(); army = makeArmy(T, him, wide ? RANKS : RANKS.slice(0, 7)); });
        scene.add(army.object);
        await compile();
        // The bare lines are worked out the first time they are asked for, so they are asked for once in the dark.
        lines(scene, camera); renderer.clear();
        storm.make(); await compile();
        ready = true;
        skills.load();
    }
    /** Where his shadows stand in the void: in a wedge behind him, seen from the front. */
    const RANKS = [[-1.25, -1.9], [1.35, -2.1], [-2.5, -2.9], [2.7, -3.1], [0, -3.4], [-3.9, -4.2], [4.1, -4.4], [-1.4, -4.6], [1.5, -4.8], [-5.3, -5.6], [5.5, -5.8]].map(([x, z]) => [x, z, 1]);
    /** They come up behind him, and stay where he was when he called them. */
    function arise(long) {
        if (!army || army.up) return;
        const { slot } = cast[0];
        world.updateMatrixWorld(true);
        slot.matrixWorld.decompose(army.object.position, army.object.quaternion, army.object.scale);
        army.call(long);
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
    const FORM = ['signs', 'blows', 'perch'], hop = { at: 1, to: null, t: 0, long: 1, wait: 2.2, n: 0, over: false, act: null, land: 9, yaw: 0, from: new T.Vector3(), here: new T.Vector3(), goal: new T.Vector3(), foe: new T.Vector3(), sign: null, beat: 0 };
    const AIR = { wide: [null, [-.60, .46], [.40, .70], [.90, .02], [.54, -.66], [-.30, -.72]], tall: [null, [-.72, .42], [.70, .30], [.74, -.16], [-.74, -.24], [.10, -.62]] }, flat = new T.Quaternion();
    let form = 0;
    const nape = new T.Vector3();
    function perch(i, out) {
        if (i === 'rogue') return out.copy(hop.foe);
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
            // Round the signs and not through them, until he is about to land.
            if (u > 0 && u < 1) { nape.copy(hop.here); nape.y += .6 * size; const was = nape.y, x = nape.x, z = nape.z; if (solids.clear(nape, .7 * size * Math.min(1, 4 * u, 4 * (1 - u)))) hop.here.add(nape.sub(up.set(x, was, z))); }
            if (hop.to === 'rogue' && u > .8 && tricks.cut()) { const [x, y] = onPage(rogue.position); flames.burst(rogue.position); lens.ring(x, y, .08, .6, .9); }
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
        // While the eye is out he keeps to the far side of it: this close, he would be all there is to see.
        const AWAY = wide ? 4 : 2;
        if (film.on) { if (hop.at !== AWAY) leap(AWAY); else hop.wait = Math.max(hop.wait, 1); }
        else if (!reduce && hop.wait < 0 && !opening) { let to; do to = Math.floor(Math.random() * 6); while (to === hop.at || (!to && !hop.sign)); leap(to); }
        hop.yaw = ease(hop.yaw, hop.at === 'him' ? -1.1 : -.12, 7, dt);
        stealth.set({ x: hop.here.x / size, y: hop.here.y / size, z: hop.here.z / size, yaw: hop.yaw, crouch: Math.max(0, 1 - hop.land * 3.2), act: hop.act }, { time, dt, look, floor: hop.here.y / size + .02 });
    }
    /** He does one, for himself. */
    function perform(name = ALONE[order++ % ALONE.length]) {
        if (name === 'everywhere') return everywhere();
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
    /** The system wants something, and this time Rogue is quicker than James. */
    function feed() {
        if (!ready || !system || cast[0].act || system.open || storm.on || !upright() || tricks.holds || flames.on) return false;
        cast[0].walk = null; system.next(); since = 0;
        return tricks.eat();
    }
    const box = new T.Box3(), seen = new T.Vector3(), onPage = (at) => { seen.copy(at).project(camera); return [seen.x, seen.y]; }, dots = (x, y) => [x / innerWidth * 2 - 1, 1 - y / innerHeight * 2];
    let gaze = null, grip = () => null;
    /** What he is up to (rogue.js), in parts of the page. */
    const tricks = makeTricks({
        aspect: () => camera.aspect, grip: () => grip(),
        things: () => [gold, slab.object].map((one) => { box.setFromObject(one); const z = one.position.z, [x, y] = onPage(one.position), part = 1 / (span * (camera.position.z - z) * camera.aspect); return { x, y, z, half: (box.max.x - box.min.x) / 2 * part, head: rogue.radius() * part }; }),
        food() { const at = system?.box() ?? desk?.box(); if (!at) return null; const [x, y] = wide ? dots(at.left - 34, at.bottom - 6) : dots(at.left + 22, at.bottom + 30); return { x, y }; },
        /** Where the ninja's shoulders are, while he stands somewhere by himself. */
        ninja() { if (!ninja || hop.to !== null || hop.at === 'him' || !air.visible) return null; aimAt.copy(hop.here).y += .85 * air.scale.x; const [x, y] = onPage(aimAt), { z } = aimAt; return { x, y: y, z }; },
        /** PiKnight's chest, while his sign is on it or Rogue has it. */
        chest() { if (!knight || (stolen.state && !tricks.robs)) return null; const at = chestAt(); return Math.abs(at.x) < .9 && Math.abs(at.y) < .8 ? at : null; },
        bot(i) { const one = cast.find(({ nth }) => nth === i % 3); if (!one) return null; one.slot.localToWorld(aimAt.set(0, 1.45 + .30, 0)); const [x, y] = onPage(aimAt), { z } = aimAt; return Math.abs(x) < .95 && Math.abs(y) < .95 ? { x, y, z } : null; },
        on(what, who_) {
            if (what === 'ride' || what === 'off') { const { run } = cast.find(({ nth }) => nth === who_); if (what === 'off') runners.jump(run); else { run.still = 0; run.rush = 2.6; run.rest = 9; if (!run.h) run.vh = 3; rogue.pulse(); } return; }
            if (what === 'boo') { const [x, y] = onPage(rogue.position); rogue.pulse(); lens.ring(x, y, .07, .6, .9); let to; do to = 2 + Math.floor(Math.random() * 4); while (to === hop.at); leap(to); hop.over = true; return; }
            if (what === 'strike') { hop.foe.copy(rogue.position).add(seen.set(0, -.75 * air.scale.x, .35)); leap('rogue'); hop.over = false; return; }
            if (['rob', 'swallow', 'hic', 'runs', 'pull', 'caught', 'cough'].includes(what)) { robbed(what); return; }
            if (what === 'bolt') { rogue.twirl(); hurry = Math.max(hurry, 1.2); return; }
            if (what === 'gulp') { const [x, y] = onPage(rogue.position); const at = [(x + 1) / 2 * innerWidth, (1 - y) / 2 * innerHeight]; if (system?.eat(...at) || desk?.eat(...at)) { rogue.pulse(); lens.ring(x, y, .05, .5, .5); } return; }
            tell(what);
        },
    });
    let fed = false;
    /** What each of them is doing, this moment. */
    function people() {
        const me = cast[0], runs = cast.filter(({ bot }) => bot), { rides } = tricks;
        return [
            ['James', storm.on ? 'Everywhere' : me?.act ? 'Showing off' : me?.walk ? 'Walking' : 'Hands in pockets'],
            ['PiKnight', { gloats: 'Missing something', runs: 'Losing control of this', pulled: 'Taking it back', belly: 'Waiting for it' }[tricks.robs] ?? 'Running all of this'],
            ['Rogue', flames.on ? `In ${flames.many} pieces` : dive > 0 ? 'Going through the pi' : { peek: 'Hiding', eat: 'Eating a window', steal: tricks.holds ? 'Stealing a button' : 'Planning something', rob: { gloats: 'Showing it to everyone', runs: 'Running with it', pulled: 'In trouble', belly: 'Not feeling well' }[tricks.robs] ?? 'Planning something', ride: rides === null ? 'Chasing a shadow' : 'Riding a shadow', boo: 'Bothering the ninja' }[tricks.name] ?? { orbit: 'Circling the pi', weave: 'Between the legs', dash: 'In a hurry', spiral: 'Going in circles', wave: 'Passing through', leaf: 'Falling slowly', james: 'Visiting James' }[wander.kind] ?? 'Out'],
            ['Ninja', hop.to === 'rogue' ? 'Getting even' : hop.to !== null ? 'In the air' : hop.act ? 'Training' : 'Waiting'],
            ...runs.map((one, i) => [`Shadow ${i + 1}`, rides === one.nth ? 'Panicking' : one.run.h > 0 ? 'Jumping' : one.run.still > 0 ? 'Looking around' : one.run.by ? 'Dodging the pi' : one.run.way.inside ? 'Running up a wall' : 'Running']),
            ['You', 'Watching'],
        ];
    }
    /** Where they are, seen from above. */
    function where() {
        const at = (name, { x, z }) => ({ name, x, z }), dots = cast.map((one) => { one.slot.getWorldPosition(seen); return at({ him: 'James', knight: 'PiKnight' }[one.kind] ?? '', seen); });
        return { dots: [...dots, at('Rogue', rogue.position), ...(ninja ? [at('Ninja', hop.here)] : [])], wide: wide ? 11 : 6, sign: .112 * SIZE / 2 };
    }
    /** PiKnight's sign while it is not on him: in Rogue's hands, in his belly, or on its way home. */
    const loose = new T.Mesh(makeBody(T, points, 6.2, .02), makeStone(T, '#8a4dff', '#f0e4ff', [60, 90])), stolen = { state: '', t: 0, from: new T.Vector3(), size: 1 }, chest_ = new T.Vector3();
    const shine = loose.material, white_ = new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    loose.visible = false; loose.renderOrder = 4; scene.add(loose);
    let flare = 0;
    const chestOf = (out) => cast.find(({ kind }) => kind === 'knight').slot.localToWorld(out.set(0, .36, .20)), chestAt = () => { const [x, y] = onPage(chestOf(chest_)); return { x, y, z: chest_.z }; };
    function pinch(dt) {
        if (!stolen.state) return;
        const k = stolen, t = k.t += dt, body = rogue.radius(); let size = 1;
        if (k.state !== 'home' && !tricks.robs) { k.state = 'home'; k.t = 0; k.from.copy(loose.position); k.size = loose.scale.x; return; }
        if (k.state === 'held') { const u = smooth(t / .25); aimAt.copy(rogue.position); aimAt.y += body * 1.35; aimAt.z += .3; loose.position.lerp(aimAt, 1 - Math.exp(-dt * 16)); size = .35 + .65 * u; loose.rotation.set(0, clock * 3.4, Math.sin(clock * 9) * .18); }
        if (k.state === 'belly') { aimAt.copy(rogue.position); aimAt.y -= body * .60; aimAt.addScaledVector(seen_.copy(camera.position).sub(aimAt).normalize(), body); loose.position.lerp(aimAt, 1 - Math.exp(-dt * 20)); size = .62 + .12 * Math.sin(clock * 11); loose.rotation.set(0, 0, Math.sin(clock * 5) * .12); }
        if (k.state === 'home') {
            const u = smooth(t / .42); chestOf(aimAt); loose.position.lerpVectors(k.from, aimAt, u).y += Math.sin(Math.PI * u) * .5; size = k.size + (.32 - k.size) * u; loose.rotation.y *= 1 - u;
            if (u >= 1) { k.state = ''; loose.visible = false; knight.face.gateSign.value = 1; flare = 1; slip = 0; knight.ask('cheer', true); const [x, y] = onPage(aimAt); lens.ring(x, y, .09, .8, 1.2); bend += .35; return; }
        }
        loose.material = k.state === 'belly' ? white_ : shine; loose.scale.setScalar(size); loose.visible = true;
        if ((slip -= dt) < -.75 && k.state !== 'home' && !desk?.open) { slip = .15; slipped = [.34, .62, .22, .48][slips++ % 4]; }
    }
    function robbed(what) {
        const [x, y] = onPage(rogue.position);
        if (what === 'rob') { chestOf(loose.position); Object.assign(stolen, { state: 'held', t: 0 }); knight.face.gateSign.value = 0; knight.ask('guard', true); slip = -.3; rogue.pulse(); lens.ring(x, y, .06, .5, .7); }
        if (what === 'swallow') { stolen.state = 'belly'; stolen.t = 0; rogue.pulse(); lens.ring(x, y, .04, .5, .5); }
        if (what === 'hic') { rogue.pulse(); lens.ring(x, y, .03, .35, .4); }
        if (what === 'pull') { knight.ask('salute', true); surge = Math.max(surge, 1); const at = chestAt(); lens.ring(at.x, at.y, .10, .7, 1.4); }
        if (what === 'caught') { flames.burst(rogue.position); lens.ring(x, y, .08, .6, .9); }
        if (what === 'cough') { rogue.pulse(); lens.ring(x, y, .07, .5, .8); }
    }
    /** The light goes out (dark.js). When it comes back it comes from him, and for a moment one sees whose eyes those were. */
    const dark = makeDark(T, { light() { const [x, y] = mid(); surge = 3.4; bend += 1.1; lens.ring(x, y, .16, 1.3, 2.6); arise(3.4); nextAct = 4; quiet = 0; } });
    let asked = false, lidded = false, hour = -1, looks = 0;
    function lurk() {
        const out = [], add = (kind, half, more = 1) => { const [x, y] = onPage(aimAt); if (Math.abs(x) < 1.1 && Math.abs(y) < 1.1) out.push({ kind, x, y, size: Math.max(.05, half * 2 * more / (span * (camera.position.z - aimAt.z))) }); };
        aimAt.copy(rogue.position); add('rogue', rogue.radius() * .36, 1.9);
        if (ninja && air.visible) { aimAt.copy(hop.here).y += .86 * air.scale.x; add('ninja', .075 * air.scale.x, 2.2); }
        for (const one of cast) { const { kind, slot } = one; if (kind === 'him') continue; slot.localToWorld(aimAt.set(0, kind === 'bot' ? .97 : .48, kind === 'bot' ? .34 : .2)); add(kind, (kind === 'bot' ? .157 : .049) * slot.scale.x, kind === 'bot' ? 1.7 : 2.4); }
        cast[0].slot.localToWorld(aimAt.set(0, 1.36, .1)); add('him', (wide ? .05 : .042) * cast[0].slot.scale.x, 12);
        return out;
    }
    function night(dt) {
        if (reduce || !ready) return;
        if (!dark.on && (looks -= dt) < 0) {
            looks = .5; const now = Date.now() / 1000, this_ = Math.floor(now / 3600), late = now - this_ * 3600 - dueAt(this_);
            if (hour !== this_ && late >= 0) { hour = this_; if (late < GRACE) asked = true; }
            if (asked && !opening && !trip && !storm.on && !film.on && !held.on && !cast[0].act && !desk?.open && !flames.on && !going && !tricks.robs) { asked = false; system?.clear(); calmed(); army?.clear(); dark.begin(); lidded = true; tell('dark', true); }
        }
        dark.update(dt, { known: lurk, eye: gaze, aspect: camera.aspect });
        if (lidded && !dark.on) { lidded = false; tell('dark', false); }
    }
    /** Something larger is happening: he lets go of everything. */
    function calmed() { desk?.clear(); if (tricks.name === 'eat') system?.touch(); tricks.stop(); flames.stop(); going = 0; slip = 0; if (stolen.state) { stolen.state = ''; loose.visible = false; if (knight) knight.face.gateSign.value = 1; } }
    /** Touched, he is many; touched again while he is, he is more. Left alone he is himself, and then he goes, and the eye after him. */
    let going = 0;
    function scatter() {
        if (reduce) return visit(PLACES[0].id);
        if (tricks.name === 'eat') system?.touch();
        tricks.stop();
        const times = flames.burst(rogue.position), [x, y] = onPage(rogue.position);
        lens.ring(x, y, .04 + .03 * times, .6, .5 + .3 * times); going = .35; nextAct = 8;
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

    /** Into the one portal and out of the other. The few pictures in which he moves are mostly what he leaves behind him in the air. */
    function cross(made, t, root, heading) {
        const { rush, sign, start, far: to, way } = made, k = opening, IN = way[0] + .62, OUT = way[1] - .72;
        const before_ = (at) => start + (IN - start - to) * Math.max(0, (at - rush) / (sign - rush)) ** 2, after_ = (at) => OUT * (1 - Math.min(1, Math.max(0, (at - sign - .03) / .17))) ** 2.6;
        const put = (at) => { motion.show(made, at, undefined, at < sign ? QUARTER : .62); root.position.set(at < sign ? before_(at) : after_(at), 0, 0); };
        const leave = (key, when, moments) => { if (t < when || k.did[key]) return; k.did[key] = 1; for (const [at, late, life, tint] of moments) { put(at); ghosts.keep({ at: k.t + late, life, tint, way: streak }); } };
        leave('in', rush + .02, [[rush, 0, .62, '#8b4dff'], [rush + .035, 0, .54, '#3c12a8'], [rush + .055, .01, .48, '#b98cff'], [rush + .07, .02, .44, '#5a1fe0'], [rush + .082, .03, .40, '#e9dcff']]);
        leave('out', sign + .03, [[sign + .045, 0, .40, '#e9dcff'], [sign + .062, .01, .46, '#7a35ff'], [sign + .085, .03, .54, '#b98cff'], [sign + .115, .05, .62, '#5a1fe0'], [sign + .15, .07, .72, '#8b4dff']]);
        motion.show(made, t, undefined, heading);
        root.position.set(t < sign ? before_(t) : after_(t), 0, 0);
    }
    const streak = new T.Vector3(1.6, 0, 0);
    const moment = new T.Vector3(), eye = { position: new T.Vector3() };
    function act(one, dt, time) {
        const { act } = one;
        act.hold -= dt;
        act.t += act.hold > 0 ? dt * .04 : dt;
        if (act.t < 0) return false;
        const made = moveOf(act.name), t = Math.min(act.t, made.ends), inside = act.name.startsWith('opening'), heading = one.from = inside ? (t < made.sign ? QUARTER * smooth((t - .24) / .56) : .62 * (1 - smooth((t - made.sign - .10) / .34))) : act.way * QUARTER * smooth(act.t / .34);
        // The way along his own line becomes the way along the ground, so he comes down on the surface wherever it has turned to.
        const root = him.man;
        motion.show(made, t, undefined, heading);
        root.position.y += lifted(motion.moves[act.name], t);
        const shift = root.position.x;
        root.position.x = 0;
        if (inside) cross(made, t, root, heading);
        place(one, shift * one.stride * act.reach);
        if (one.kind === 'him') {
            while (act.beat < made.hits.length && t >= made.hits[act.beat][0]) {
                if (made.hits[act.beat][2] === 'touch') { act.beat++; if (system?.open) { const [x, y] = reached(); system.touch(); lens.ring(x, y, .05, .7, .7); } surge = 1.1; continue; }
                const [when, hard, what, limb = 'Hips'] = made.hits[act.beat++], spot = motion.point(made, when, what === 'land' || what === 'jump' ? 'LeftToeBase' : limb, undefined, heading);
                spot.x -= shift;
                if (what === 'surge') {
                    surge = 1 + hard; bend += hard * .5; if (hard > 1) arise(2.6); marks.dust(motion.point(made, when, 'LeftToeBase', undefined, heading), hard, time, 18);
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
        if (film.on || (waits() && quarter % 4 === 0)) since = 0;
        if (!reduce && (since += waits() ? dt * 3 : dt) > (quarter % 4 ? 8 : 24)) { quarter++; since = 0; }
        rest.setFromEuler(tilt.set(.10 + Math.sin(clock * .21) * .10, -.30 + Math.sin(clock * .27) * .26, quarter * QUARTER - .16 + Math.sin(clock * .17) * .07, 'XYZ'));
        world.quaternion.slerp(rest, reduce ? 1 : 1 - Math.exp(-dt * 1.35));
    }

    const spot = new T.Vector3(), aimAt = new T.Vector3(), look = new T.Vector3(0, 0, 8);

    // He walks in. The world before this one is the same one in white: everything that is black here is light there.
    let opening = null, bend = 0;
    /** His two portals stand at an angle, both open to us: he goes in at the right and comes out at the left. `pace` is how long his steps are. */
    const SLANT = .82, doors = [0, 1].map((i) => ({ at: new T.Vector3(), side: new T.Vector3(), plane: new T.Plane(), face: new T.Vector3(i ? Math.sin(SLANT) : -Math.sin(SLANT), 0, Math.cos(SLANT)) }));
    let gait = OPENING;
    const from = new T.Vector3(), aim = new T.Vector3(), eyeAt = new T.Vector3(), DONE = OPENING.ends;
    const COMES = { bot: .35, knight: .45 };
    function open() {
        const me = cast[0];
        if (reduce || !me || !motion) return false;
        opening = { t: 0, said: 0, did: {} }; gait = wide ? OPENING : OPENING_TALL;
        me.act = { name: wide ? 'opening' : 'openingTall', t: 0, reach: 0, way: 0, beat: 9, hold: 0 };
        me.walk = null; me.s = me.home; me.face = 0;
        quarter = 0; since = 0; held.idle = 99; hop.at = 1; hop.to = null; hop.wait = 1;
        rest.setFromEuler(tilt.set(.06, -.06, .02)); world.quaternion.copy(rest);
        place(me);
        world.updateMatrixWorld(true);
        me.slot.localToWorld(aim.set(0, .82, 0)); eyeAt.copy(aim);
        return true;
    }
    function expand(dt) {
        const k = opening, t = k.t += dt, { sign, burst, way } = gait, gone = t - burst, { u } = before, me = cast[0];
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
            me.slot.localToWorld(door.at.set(way[i], .86, 0));
            door.plane.setFromNormalAndCoplanarPoint(door.face, door.at);
            const g = u.gate.value[i], w = u.to.value[i], ar = camera.aspect, wideIt = (wide ? .78 : .62) * BIG, high = 1.02 * BIG;
            spot.copy(door.at).project(camera); const cx = spot.x, cy = spot.y;
            spot.copy(door.at).add(door.side.set(door.face.z, 0, -door.face.x).multiplyScalar(wideIt)).project(camera); const ax = (spot.x - cx) * ar, ay = spot.y - cy;
            spot.copy(door.at).add(door.side.set(0, high, 0)).project(camera); const bx = (spot.x - cx) * ar, by = spot.y - cy, d = ax * by - ay * bx || 1e-6;
            // Once he is through, the portal stays where it was on the page: the camera leaves, and it only grows.
            if (gone < 0) { w.set(by / d, -bx / d, -ay / d, ax / d); g.x = cx; g.y = cy; }
            // The first shuts behind him. The second one does not stop opening.
            const open = pop((t - (i ? sign - .62 : .46)) / .46) * (i ? 1 : 1 - smooth((t - sign - .30) / .32)), more = i && gone > -.12 ? 14 * Math.min(1, (gone + .12) / .72) ** 2.2 : 0;
            g.z = Math.max(0, open + more);
        });
        bend += dt * (gone < 0 ? 0 : 5 * Math.exp(-gone * 1.8));
        const say = (i, hard, life, far_) => lens.ring(u.gate.value[i].x, u.gate.value[i].y, hard, life, far_);
        if (!k.said && t > .46) { k.said = 1; say(0, .06, .6, .9); }
        if (k.said === 1 && t > sign - .62) { k.said = 2; say(1, .06, .6, .9); }
        if (k.said === 2 && gone > 0) { k.said = 3; say(1, .14, 1.1, 2.6); }
        ghosts.update(t);
        if (t >= DONE) shut();
    }
    /** He is through: everything as it is from now on. */
    function shut(hurried = false) {
        opening = null; if (!hurried) { surge = 2.6; arise(3.2); }
        ghosts.clear(); ghosts.update(0);
        him.energy.value = 1.5;
        for (const one of cast) { one.grow = 1; if (one.kind === 'knight') place(one); }
        camera.fov = LENS;
        camera.position.set(0, 0, hold * back || far);
        camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        nextAct = 1.2; quiet = 0;
    }
    /** How far in it is: 'sign' while the old world is there, 'open' while it goes, and nothing when it is over. */
    const stage = () => (!opening ? '' : opening.t < gait.burst ? 'sign' : 'open');
    function update(dt) {
        clock += dt; opened.t += dt; beat += (dt - beat) * .04;
        if (ready && !opening && !trip && !storm.on && !select.skill && !hall.on) skills.learn();
        if (select.on) { lens.update(dt); bend = 0; if (select.update(dt, clock)) unpick(); return; }
        army?.update(dt);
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
            // A joke is told to its end.
            if (tricks.name === 'boo' || tricks.name === 'ride' || tricks.name === 'rob') nextAct = Math.max(nextAct, .6);
            // While his desk is open nothing else wants anything, except Rogue, who wants a window.
            if (desk?.open) { nextAct = Math.max(nextAct, 1.5); if (!fed && desk.box() && !tricks.name && !flames.on && !going && !waits()) { fed = true; tricks.eat(); } }
            if (dark.on) nextAct = Math.max(nextAct, 1.5);
            if (!reduce && ready && !opening && !trip && !waits() && (nextAct -= dt) < 0) {
                // What somebody asked for comes first. Otherwise: the system, a move, the system, a move or a walk.
                if (cast[0].act) nextAct = .1;
                else if (wish) { if (wish === 'surges') leap('him'); perform(wish); wish = null; nextAct = 7; } else {
                    // Every other time something wants him, and in between he does something of his own. A storm says itself when it is over.
                    if (++rounds % 2 && (rounds % 6 === 3 && !tricks.name ? feed() : bother())) nextAct = 5.6;
                    else { nextAct = 6.5 + Math.random() * 2; if (ALONE[order % ALONE.length] === 'rises' && Math.random() < .5) { order++; stroll(); } else perform(); }
                }
            }
            for (const one of cast) {
                if (one.kind === 'knight') { knight.root.rotation.y = .1; const gone = tricks.robs; knight.update(dt, { time: clock, wait: 1, reduce, gaze: gone ? .6 * Math.sign(onPage(aimAt.copy(rogue.position))[0] - chestAt().x) : 0 }); if (gone && !knight.move) knight.face.gateOpen.value *= gone === 'gloats' ? 1.35 : .62; if (flare > 0) { knight.face.gateCore.value += 2.4 * flare; flare -= dt * .9; } continue; }
                if (one.bot) runners.move(one.run, one.bot, one.slot, { dt, time: clock, wide, size: (wide ? 1.15 : 1.25) * same(), grow: one.grow, reduce });
                else if (!one.act || !act(one, dt, clock)) stand(one, dt, clock);
                if (one.bot) {
                    const beat = ((clock + one.seed) % 5.6) / .17;
                    one.bot.blink(!reduce && beat < 1 ? 1 - .97 * Math.sin(Math.PI * beat) ** .65 : 1);
                }
            }
            world.updateMatrixWorld(true);
            bots.forEach((bot) => bot.dress({ light: .30, camera }));
            storm.update(dt); watch(dt);
            marks.update(clock);
            // Room for a jump: everything steps back while he is in the air.
            back = ease(back, cast[0].act ? 1.17 : storm.torn ? 1.06 : 1, 2.6, dt);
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
        beyond(dt); pinch(dt); night(dt);
        lamps();
        if (trip) follow(dt);
    }
    let hurry = 0, past = 0;
    /** How long he has been up against the stone, how long he may still go through it, and the one he is in. */
    let leans = 0, dive = 0, within = null;
    const wander = makeWander(), goal_ = new T.Vector3(), seen_ = new T.Vector3();
    const up = new T.Vector3();
    /** A place on the page (-1 to 1) at some depth, wherever the eye is. */
    function pageAt(out, x, y, depth) { const mid = opening || trip ? out.set(0, 0, hold * back || far) : out.copy(camera.position), reach = span * (mid.z - depth); return out.set(mid.x + x * reach * camera.aspect, mid.y + y * reach, depth); }
    /** How much larger something at the back has to be to look the same while the eye comes and goes. */
    const same = () => (((opening || trip ? hold * back || far : camera.position.z) + 5) / (far + 5)) * far / (wide ? 19.9 : 27.5);
    function beyond(dt) {
        const t = clock, k = opening ? pop((opening.t - gait.burst - .8) / .6) : 1;
        own.visible = k > .01;
        // Where he is on the page, whatever the distance: to the right of the sign, or over it where the page is narrow.
        const depth = -5, near = same();
        own.scale.setScalar(Math.max(.001, k) * (wide ? .8 : .8) * near);
        pageAt(own.position, wide ? .775 : .56, (wide ? .30 : .735), depth).y += Math.sin(t * .5) * .12 * near;
        if (ninja) { air.visible = !opening || opening.t > gait.burst + .5; roam(dt, t, (wide ? 1.5 : 1.35) * near); }
        const calm = trip ? 1 - smooth(trip.way > 0 ? trip.t / .5 : 1 - trip.t / OUT) : 1;
        own.rotation.set((.12 + Math.sin(t * .31) * .12) * calm, (-.34 + Math.sin(t * .23) * .22) * calm, (.10 + Math.sin(t * .19) * .10) * calm);
        own.updateMatrixWorld(true);
        hurry = ease(hurry, 0, .9, dt);
        solids.update(dt);
        // Rogue has all of it to himself, and no two of his ways are the same (wander.js). He slows down to look at things.
        const size = (wide ? 1.53 : 1.56) * near * Math.max(.01, k), fly = wander.update(reduce ? 0 : dt, .85 + .25 * Math.sin(t * .5) + hurry);
        if (fly.pi) big.localToWorld(spot.set(fly.x, fly.y, fly.z).multiplyScalar(SIZE));
        else if (fly.near && cast[0]) { cast[0].slot.localToWorld(aimAt.set(0, 1.35, 0)); const [x, y] = onPage(aimAt); pageAt(spot, x + fly.x * (wide ? 1 : 2), y + fly.y + (wide ? 0 : .19), aimAt.z + fly.z); } else pageAt(spot, fly.x, fly.y + .06, fly.z);
        if (trip?.way > 0) { own.localToWorld(aimAt.set(-.004 * 29, -.021 * 29 + Math.sin(Math.min(1, trip.t / IN) * Math.PI) * 1.2, 0)); spot.copy(aimAt).z -= 3 * smooth(trip.t / IN); }
        const want = reduce ? null : tricks.update(dt, { eye: gaze, me: onPage(aimAt.copy(rogue.position)), free: ready && !dark.on && !opening && !trip && !storm.on && !film.on && !flames.on && !going && !waits() && !held.on }), full = tricks.full;
        look.set(0, 0, 12);
        if (want && !trip) { const low = wide ? 0 : .19; pageAt(spot, want.x, want.y + low, want.z); if (want.looks && gaze) pageAt(look, gaze[0], gaze[1] + low, 9); } else if (flames.on || going) { spot.copy(rogue.position); }
        // The stone is in his way: he goes round it. When that is not where he wants to be he goes through, and it lights up where he goes in and out.
        const body = rogue.radius() * (fly.pi && !want ? .8 : 1.05);
        if (reduce || opening || trip || !(k > .99)) dive = 0; else {
            goal_.copy(spot);
            if (dive > 0) dive = Math.max(solids.inside(rogue.position) ? .05 : 0, dive - dt); else if (!want?.loose) {
                solids.clear(spot, body);
                const hit = solids.clear(seen_.copy(rogue.position), body);
                if (hit) { rogue.position.copy(seen_); if (!leans) solids.touch(hit, seen_, .9); leans += dt; if (leans > .55 && goal_.distanceTo(rogue.position) > 1.7 * body + .9) { dive = .9; leans = 0; } } else leans = Math.max(0, leans - dt * 2);
            }
            if (dive > 0) spot.copy(goal_);
            const stone_ = solids.inside(rogue.position);
            if (!!stone_ !== !!within) { const at = stone_ ?? within, [x, y] = onPage(rogue.position); solids.touch(at, rogue.position, 1.6); lens.ring(x, y, .05, .6, .7); rogue.pulse(); }
            within = stone_;
        }
        if (tricks.name === 'boo' && hop.to === null) hop.wait = Math.max(hop.wait, .8);
        rogue.update({ target: spot, look, rate: trip ? 7 : want?.rate ?? (fly.fast ? 6 : 5), most: trip ? 26 : want?.most ?? (dive > 0 ? 14 : fly.fast ? 15 : 9), excite: want?.excite ?? .35 + .6 * full, still: !want, turns: want?.turns ?? .55, size: flames.on ? size * .35 : size * (1 + .42 * full), visible: k > .3, flaring: hurry > .4 || full > 0, time: clock, dt, reduce });
        if (flames.update(dt, rogue.position, size, clock)) { rogue.pulse(); lens.ring(...onPage(rogue.position), .05, .5, .5); }
        if (flames.on) rogue.object.visible = false; else if (going && (going -= dt) <= 0) { going = 0; visit(PLACES[0].id); }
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
        const torn = storm.torn || (opening && opening.t > gait.rush - .04 && opening.t < gait.sign + .16);
        surge *= Math.exp(-dt * 1.5);
        aura.u.time.value = t; aura.u.surge.value = ease(aura.u.surge.value, surge + Math.min(.55, clock / 400), 14, dt); aura.u.power.value = ease(aura.u.power.value, torn ? 0 : opening && opening.t < .3 ? 0 : 1, torn ? 16 : 5, dt);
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
        hall.resize(camera.aspect); select.resize(camera.aspect, width, height);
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
    const compile = () => { camera.layers.enableAll(); hall.places[0].screen.ready(); return Promise.all([renderer.compileAsync(scene, camera), renderer.compileAsync(hall.scene, hall.camera), dark.compile(renderer), renderer.compileAsync(select.scene, select.camera)]); };
    return {
        film, dark, lightsOut: () => { asked = true; }, tricks, people, where, flames, solids, wander, cast, rogue, feed, touch, load, learn, select, pick, unselect, everywhere, skills, storm, service, figures, update, resize, perform,
        open, stage, bother,
        /** Somebody answered for him. */
        ask(name) { if (name === 'rogue') { visit(PLACES[0].id); return; } wish = name; nextAct = .2; },
        /** Where somebody's mouse or finger is, and where the button with Rogue's name on it is while it may be taken. */
        eye(x, y) { gaze = x === undefined ? null : [x, y]; },
        set grip(how) { grip = how; },
        /** Just under him, for what he carries. */
        under() { return onPage(aimAt.copy(rogue.position).setY(rogue.position.y - rogue.radius() * 1.25)); },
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
        skip() { if (opening) { opening.t = DONE; cast[0].act = null; him.hands(null); shut(true); } },
        draw() {
            renderer.clear();
            if (select.on) { const { skill } = select; if (skill) skill.render(); else paint(select.scene, select.camera); lens.draw(renderer); return; }
            if (hall.on) { renderer.render(hall.scene, hall.camera); lens.draw(renderer); return; }
            const now = stage();
            camera.layers.enableAll(); if (now) camera.layers.disable(1);
            if (!now) {
                film.through((eye) => {
                    const { value } = deep4.u.shift;
                    if (eye) { value.x += eye.x * .045; value.y += eye.y * .045; }
                    paint(scene, camera); film.dark(renderer, scene, storm.dark);
                    if (eye) { value.x -= eye.x * .045; value.y -= eye.y * .045; }
                });
            } else renderer.render(scene, camera);
            if (now) {
                before.draw(renderer);
                renderer.clearDepth();
                camera.layers.set(1);
                // He goes behind the one and comes from behind the other: whatever of him is past it is left away. What hangs in the air is not.
                const { t } = opening, { rush, sign } = gait, cut = t > rush - .3 && t < sign + .5;
                if (cut) renderer.clippingPlanes = [doors[+(t > sign)].plane];
                renderer.render(scene, camera);
                renderer.clippingPlanes = [];
                camera.layers.set(3);
                renderer.render(scene, camera);
                camera.layers.enableAll();
            }
            lens.draw(renderer); dark.draw(renderer);
        },
        compile,
        grab() { if (select.on) { select.grab(); return; } if (hall.on) { hall.grab(); return; } held.on = true; held.x = held.y = 0; },
        drag(x, y, dx, dy) { if (select.on) { select.drag(dx * 1.6); return; } if (hall.on) { hall.drag(dx * 6, dy * 6); return; } held.x = held.x * .4 + x * .6; held.y = held.y * .4 + y * .6; },
        drop() { if (select.on) { select.drop(); return; } if (hall.on) { hall.drop(); return; } held.on = false; held.idle = 0; },
        get away() { return held.idle < 4.5 || held.on; },
        tap(x, y) {
            if (trip || (storm.on && back_)) return false;
            if (select.on) return select.act();
            if (hall.on) return hall.rogue(x, y) && tell('next');
            if (flames.on && flames.spots.slice(0, flames.many).some((one) => { const at = onPage(one); return Math.hypot((at[0] - x) * camera.aspect, at[1] - y) < .22; })) return scatter();
            const one = who(x, y);
            if (!one) return false;
            nextAct = 8;
            if (one === 'rogue') return scatter();
            if (one === 'gold' || one === 'back') return visit(one);
            if (one === 'ninja') return leap(hop.at === 'him' ? 2 : 'him');
            if (one.kind === 'knight') return reduce ? pick('knight') : service();
            return one.bot ? runners.jump(one.run) : pick();
        },
        /** Who is there, by name: for the page's own checks. */
        project: onPage,
        at: (x, y) => { const one = who(x, y); return one?.kind ?? one; },
        over: (x, y) => (select.on ? Math.abs(x) < .3 : hall.on ? hall.rogue(x, y) : !!who(x, y)),
        get ready() { return ready; },
    };
}
