/* The void. One pi in the dark with ground all the way round it, and everybody stands on a side of their own: no side is the right way up.
 * James, hood up, is on top with the ninja of Nin Online beside him. What he does the shadow bots do a moment later, each from where
 * it stands. He opens it himself: see `opening`. */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { makeModels } from '../gate/models.js';
import { makeKnight } from '../gate/knight.js';
import { makeSpirit } from '../gate/spirit.js';
import { makeNinja } from '../gate/ninja.js';
import { MOVES as FORMS } from '../gate/ninja-moves.js';
import { makeMotion } from '../gate/powers/motion.js';
import { makeGround as makeMarks, makeTrail } from '../gate/powers/world.js';
import { makeShadowBots } from './shadow-bots.js';
import { makeEcho } from './echo.js';
import { DEALS, OPENING } from '../gate/powers/moves.js';
import { makeDeep, makeEdge, makeLens } from './deep.js';
import { makeBody, makeGround, makeStone, outline } from './pi.js';

const LENS = 32, SIZE = 52, DEEP = .0115, TALL = 1.62, LATE = .15, BIG = 1.5;
/** Every move, and which way along its own line it carries him. */
export const MOVES = { frontFlip: 1, backFlip: -1, doubleFlip: 1, corkscrew: -1, combo: 1 };
const NAMES = Object.keys(MOVES), QUARTER = Math.PI / 2;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const pop = (x) => { x = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.4 * x ** 3 + 1.4 * x * x; };
const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt));

export function makeVoid(canvas, { reduce = false, system = null } = {}) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setClearColor('#000000', 1);
    renderer.autoClear = false;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, 1, .1, 90), world = new T.Group();
    const white = new T.DirectionalLight('#fff1f6', 2.5), violet = new T.DirectionalLight('#a447ff', 3.4);
    white.position.set(-2, 4, 6); violet.position.set(-2, 3, -4);
    scene.add(white, violet, new T.HemisphereLight('#dbc9ef', '#4a1c6e', 1.9), world);

    const points = outline(), ground = makeGround(points, SIZE), deep = [16, 36];
    const stone = makeStone(T, '#290784', '#b06cff', [60, 90]), glows = stone.uniforms.glows.value;
    world.add(new T.Mesh(makeBody(T, points, SIZE, DEEP), stone));
    // Behind it all, and round it. He himself is on a layer of his own, so the dark can close behind him and not over him.
    const deep4 = makeDeep(T, points), edge = makeEdge(T), lens = makeLens(T);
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
    const OWN = 29, own = new T.Group(), pale = makeStone(T, '#a99bcb', '#ffffff', [60, 90]), path = makeGround(points, OWN);
    own.add(new T.Mesh(makeBody(T, points, OWN, .014), pale));
    scene.add(own);
    const dust = new T.BufferGeometry(), grains = new Float32Array(1100 * 3);
    for (let i = 0; i < grains.length; i++) grains[i] = (Math.random() - .5) * [40, 34, 36][i % 3];
    dust.setAttribute('position', new T.BufferAttribute(grains, 3));
    world.add(new T.Points(dust, new T.PointsMaterial({ color: '#b9a3e6', size: .022, transparent: true, opacity: .6, depthWrite: false })));

    const models = makeModels(T), rogue = makeSpirit(T), stealth = makeNinja(T, models, { reduce });
    scene.add(rogue.object);
    let him = null, motion = null, echo = null, marks = null, trails = null, knight = null, ninja = null, bots = [], ready = false;
    const cast = [];

    /** Somebody with a place on the line: `s` is where, `reach` how far to either side is theirs. */
    function settle(kind, x, y, reach, scale = 1) {
        const slot = new T.Group(), body = new T.Group(), s = ground.find(x * SIZE, y * SIZE);
        slot.add(body);
        world.add(slot);
        const one = { grow: 1, kind, slot, body, stride: 1, home: s, s, reach, scale, face: 0, toward: 0, act: null, walk: null, step: 0, pace: 0, seed: cast.length * 1.7 };
        cast.push(one);
        return one;
    }
    function place(one, shift = 0) {
        const at = ground.at(one.s - shift * one.scale);
        one.slot.position.set(at.x, at.y, .30);
        one.slot.rotation.z = at.turn;
        one.slot.scale.setScalar(one.scale * Math.max(.001, one.grow));
    }

    const load = (async () => {
        const [man, knightFile, botFile] = await Promise.all([models.james('james-j5', TALL, true, true), models.optional('/assets/gate/piknight.glb'), models.optional('/assets/void/shadowbot.glb'), stealth.ready]);
        him = man;
        him.wear(0, 0);
        him.reveal.value = 1;
        him.energy.value = 1.5;
        const me = settle('him', -.021, .06, .5, BIG);
        me.stride = .45;
        me.body.add(him.man);
        him.man.traverse((part) => part.layers.set(1));
        if (botFile) {
            bots = makeShadowBots(T, botFile.scene, 3, 1.45);
            [[-.034, -.06, .25], [-.036, -.016, .3], [.021, -.06, .3]].forEach(([x, y, reach], i) => {
                const one = settle('bot', x, y, reach, BIG);
                one.bot = bots[i]; one.nth = i;
                // On a leg there is less room between two corners than along the top.
                one.stride = [.3, .4, .35][i];
                one.body.add(bots[i].root);
            });
        }
        if (knightFile) {
            knight = makeKnight(T, knightFile.scene, .88, models.style);
            const one = settle('knight', .0335, -.018, 0, BIG * 1.45);
            one.body.add(knight.root);
        }
        if (stealth.here) {
            ninja = settle('ninja', .046, .06, 0, 2.05);
            ninja.body.add(stealth.root);
            stealth.root.visible = true;
            stealth.set({ yaw: -.12 }, { fresh: true });
        }
        // The dust he kicks up and the line his fists draw belong to where he stands.
        marks = makeMarks(T, me.slot);
        marks.ink('#9b6bff', '#7a3dff');
        trails = [makeTrail(T, me.slot), makeTrail(T, me.slot)];
        cast.forEach((one) => place(one));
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
        for (const name of Object.keys(DEALS)) aside(() => motion.bake(name));
        for (const name of NAMES) {
            await new Promise((done) => setTimeout(done, 30));
            aside(() => { motion.bake(name); if (bot) park(() => echo.learn(name, motion)); });
        }
        ready = true;
    }

    /** Which way to go so that they stay on their own stretch: 1 is to their left as we see them upright. */
    const inward = (one) => { const off = one.home - one.s; return Math.abs(off) > .12 ? -Math.sign(off) : (Math.random() < .5 ? -1 : 1); };
    let order = 0;
    function start(one, name, wait = 0, way = inward(one)) {
        if (!ready || one.act || (one.kind === 'bot' && !echo)) return false;
        one.walk = null;
        one.act = { name, t: -wait, reach: name === 'combo' ? .3 : 1, way: way * MOVES[name], beat: 0, hold: 0 };
        return true;
    }
    /** The ninja has moves of his own: signs, a flip, a round of blows, and watch on his heels. */
    const FORM = ['signs', 'blows', 'flip', 'perch'];
    let form = 0;
    function train(name = FORM[form++ % FORM.length], wait = 0) {
        if (reduce || !ninja || ninja.act) return false;
        ninja.act = { name, t: -wait };
        return true;
    }
    function guard(dt, time) {
        const { act } = ninja;
        if (act && (act.t += dt) >= FORMS[act.name].ends) ninja.act = null;
        stealth.set({ yaw: -.12, act: ninja.act && act.t > 0 ? act : null }, { time, dt, look: [Math.sin(time * .41) * .2, Math.sin(time * .29) * .06] });
        place(ninja);
    }
    /** He does one and the shadows follow. */
    function perform(name = NAMES[order++ % NAMES.length]) {
        const me = cast.find(({ kind }) => kind === 'him');
        // A fight is with the ninja, so he turns to him.
        if (!me || !start(me, name, 0, name === 'combo' && ninja ? 1 : undefined)) return false;
        // They turn the way he turned, unless that would take them off their own stretch.
        const his = me.act.way * MOVES[name];
        for (const one of cast) if (one.bot) start(one, name, LATE * (one.nth + 1), (one.s - one.home) * his < -.2 ? undefined : his);
        train(name === 'combo' ? 'blows' : 'flip', LATE);
        knight?.ask(order % 3 ? 'cheer' : 'salute');
        return true;
    }
    /** The system wants something from him. He sees to it, facing us; nobody copies that. */
    let wish = null, rounds = 0;
    function bother() {
        const me = cast[0];
        if (!ready || !system || me.act || system.open) return false;
        me.walk = null;
        me.act = { name: system.next(), t: 0, reach: 0, way: 0, beat: 0, hold: 0 };
        return true;
    }
    function stroll() {
        train(Math.random() < .5 ? 'signs' : 'perch', .4);
        for (const one of cast) if (one.kind === 'him' || one.bot) {
            if (one.act || one.walk) continue;
            const way = inward(one);
            one.walk = { to: one.home - way * one.reach * (.45 + Math.random() * .5), wait: one.bot ? LATE * (one.nth + 1) : 0 };
        }
    }

    const moment = new T.Vector3(), eye = { position: new T.Vector3() };
    function act(one, dt, time) {
        const { act } = one;
        act.hold -= dt;
        act.t += act.hold > 0 ? dt * .04 : dt;
        if (act.t < 0) return false;
        const made = one.kind === 'him' ? motion.bake(act.name) : echo.get(act.name), t = Math.min(act.t, made.ends), heading = one.from = act.way * QUARTER * smooth(act.t / .34);
        // The way along his own line becomes the way along the ground, so he comes down on the surface wherever it has turned to.
        const root = one.kind === 'him' ? him.man : one.bot.root;
        if (one.kind === 'him') { him.hands('both'); motion.show(made, t, undefined, heading); } else {
            echo.show(one.bot, act.name, t);
            moment.set(0, 1, 0);
            root.position.applyAxisAngle(moment, heading);
            root.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(moment, heading));
        }
        const shift = root.position.x;
        root.position.x = 0;
        place(one, shift * one.stride * act.reach);
        if (one.kind === 'him') {
            while (act.beat < made.hits.length && t >= made.hits[act.beat][0]) {
                if (made.hits[act.beat][2] === 'flick') { act.beat++; system?.flick(); continue; }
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
        one.toward = moving > .15 ? -Math.sign(one.pace) * QUARTER * .92 : (one.kind === 'him' ? .06 : [-.35, .30, -.25][one.nth ?? 0]);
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
        } else if (one.bot) {
            const { bot } = one;
            bot.root.rotation.set(0, one.face, 0);
            bot.begin();
            if (!reduce) bot.stand(time, one.seed, 1 - moving * .8);
            if (moving > .02) bot.walk(one.step / .95, moving);
            bot.look(Math.sin(time * .5 + one.seed) * .25 * (1 - moving), Math.sin(time * .37 + one.seed) * .08, Math.sin(time * .7 + one.seed) * .05);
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
        if (!reduce && (since += dt) > 11) { quarter++; since = 0; }
        rest.setFromEuler(tilt.set(.10 + Math.sin(clock * .21) * .10, -.30 + Math.sin(clock * .27) * .26, quarter * QUARTER - .16 + Math.sin(clock * .17) * .07, 'XYZ'));
        world.quaternion.slerp(rest, reduce ? 1 : 1 - Math.exp(-dt * 1.35));
    }

    const spot = new T.Vector3(), look = new T.Vector3(0, 0, 8);

    // He opens it. Before that there is the dark and him; his sign gathers what there is, his arms throw it open, and the eye is thrown back with it.
    let opening = null, bend = 0, lap = 0;
    const tip = new T.Vector3(), from = new T.Vector3(), aim = new T.Vector3(), DONE = OPENING.ends;
    const COMES = { bot: .45, ninja: .55, knight: .75 };
    function open() {
        const me = cast[0];
        if (reduce || !me || !motion) return false;
        opening = { t: 0, said: 0 };
        me.act = { name: 'opening', t: 0, reach: 0, way: 0, beat: 9, hold: 0 };
        me.walk = null; me.s = me.home; me.face = 0;
        quarter = 0; since = 0; held.idle = 99; lap = top;
        rest.setFromEuler(tilt.set(.10, -.10, .02)); world.quaternion.copy(rest);
        place(me);
        world.updateMatrixWorld(true);
        me.slot.localToWorld(tip.copy(motion.point(motion.bake('opening'), OPENING.sign + .1, 'RightHandIndex4')));
        return true;
    }
    function expand(dt) {
        const k = opening, t = k.t += dt, { sign, burst } = OPENING, gone = t - burst;
        const dawn = smooth(t / .55);
        white.intensity = 2.5 * dawn * (gone < 0 ? .55 : 1); violet.intensity = 3.4 * dawn * (gone < 0 ? 1.5 : 1);
        him.energy.value = gone < 0 ? .3 + 1.2 * dawn + 1.6 * smooth((t - sign) / (burst - sign)) : 1.5 + 2.2 * Math.exp(-gone * 2.2);
        for (const one of cast) if (one !== cast[0]) { one.grow = pop((gone - COMES[one.kind] - (one.nth ?? 0) * .14) / .5); if (one.kind === 'knight') place(one); }
        // Close enough to see his hands, then out, with the lens as wide as it goes in between.
        const near = Math.max(3.5, 1.5 / (2 * span * camera.aspect)), out = gone < 0 ? 0 : 1 - (1 - Math.min(1, gone / 2.5)) ** 3.4, full = hold * back || far;
        const breath = gone < 0 ? 1 - .10 * smooth((t - sign) / (burst - sign)) : .90;
        from.set(tip.x, tip.y - .10, tip.z + near * breath);
        camera.position.lerpVectors(from, aim.set(0, 0, full), out);
        aim.copy(tip).multiplyScalar(1 - out);
        const stretch = gone < 0 ? 0 : Math.sin(Math.PI * Math.min(1, gone / 1.5) ** .5) ** 2;
        camera.fov = LENS + 52 * stretch;
        camera.up.set(0, 1, 0);
        camera.lookAt(aim);
        camera.rotateZ(-Math.PI * 2 * (gone < 0 ? 0 : smooth(gone / 2.3)));
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        spot.copy(tip).project(camera);
        edge.u.at.value.set(spot.x, spot.y);
        edge.u.time.value = t;
        edge.u.pull.value = gone < 0 ? smooth((t - sign) / .25) : Math.exp(-gone * 6);
        edge.u.open.value = gone < 0 ? 0 : .02 + 4.2 * (gone / 1.05) ** 1.7;
        deep4.u.heart.value = gone < 0 ? .1 : .1 + .9 * smooth(gone / 2.4);
        bend += dt * (gone < 0 ? 0 : 5 * Math.exp(-gone * 1.6));
        if (!k.said && t > sign) { k.said = 1; lens.ring(spot.x, spot.y, .10, .5, .7); }
        if (k.said === 1 && gone > .10) { k.said = 2; lens.ring(spot.x, spot.y, .13, 1.1, 2.6); }
        if (k.said === 2 && gone > .55) { k.said = 3; lens.ring(spot.x, spot.y, .09, 1.3, 2.4); }
        if (t >= DONE) shut();
    }
    /** It is open: everything as it is from now on. */
    function shut() {
        opening = null;
        white.intensity = 2.5; violet.intensity = 3.4; him.energy.value = 1.5;
        for (const one of cast) { one.grow = 1; if (one.kind === 'knight') place(one); }
        deep4.u.heart.value = 1;
        camera.fov = LENS;
        camera.position.set(0, 0, hold * back || far);
        camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        nextAct = .5;
    }
    /** How far in it is: 'dark', 'sign', 'open' while it happens, and nothing when it is over. */
    const stage = () => (!opening ? '' : opening.t < OPENING.sign ? 'dark' : opening.t < OPENING.burst ? 'sign' : 'open');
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
            if (!reduce && ready && !opening && (nextAct -= dt) < 0) {
                // What somebody asked for comes first. Otherwise: the system, a move, the system, a move or a walk.
                if (cast[0].act) nextAct = .1;
                else if (wish) { perform(wish); wish = null; nextAct = 7; } else {
                    if (rounds++ % 2 === 0 && bother()) nextAct = 5.2;
                    else { if (rounds % 4 === 0 && Math.random() < .6) stroll(); else perform(); nextAct = 6.5 + Math.random() * 2; }
                }
            }
            for (const one of cast) {
                if (one.kind === 'knight') { knight.root.rotation.y = .1; knight.update(dt, { time: clock, wait: 1, reduce }); continue; }
                if (one === ninja) { guard(dt, clock); continue; }
                if (!one.act || !act(one, dt, clock)) stand(one, dt, clock);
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
                slot.localToWorld(spot.set(0, kind === 'him' ? TALL : 1.2, 0));
                need = Math.max(need, spot.z + Math.max((Math.abs(spot.x) + .75) / span / camera.aspect, (Math.abs(spot.y) + .45) / span));
            }
            hold = ease(hold || need, need, 3.2, dt);
            if (!opening) camera.position.z = hold * back;
        }
        if (opening) expand(dt);
        bend = ease(bend, 0, .8, dt);
        beyond(dt);
        lamps();
    }
    /** Rogue has a pi to himself, a long way behind, and goes round and round it: what is a wall for us is a floor for him. */
    const top = path.find(.004 * OWN, .06 * OWN);
    lap = top;
    let hurry = 0, past = 0;
    const up = new T.Vector3();
    function beyond(dt) {
        const t = clock, k = opening ? pop((opening.t - OPENING.burst - .8) / .6) : 1;
        own.visible = k > .01;
        own.scale.setScalar(Math.max(.001, k) * (wide ? .9 : .74));
        // Where he is on the page, whatever the distance: to the right of the sign, or over it where the page is narrow.
        const depth = -5, reach = span * (hold * back - depth);
        own.position.set((wide ? .775 : .56) * reach * camera.aspect, (wide ? .30 : .735) * reach + Math.sin(t * .5) * .12, depth);
        own.rotation.set(.12 + Math.sin(t * .31) * .12, -.34 + Math.sin(t * .23) * .22, .10 + Math.sin(t * .19) * .10);
        own.updateMatrixWorld(true);
        hurry = ease(hurry, 0, .9, dt);
        // He stops to look, then goes on.
        if (!reduce) lap -= dt * (Math.max(0, Math.sin(t * .42)) * .85 + hurry);
        const at = path.at(lap), size = (wide ? 1.53 : 1.26) * Math.max(.01, k), off = .44 * 1.7;
        own.localToWorld(spot.set(at.x - Math.sin(at.turn) * off, at.y + Math.cos(at.turn) * off, .12));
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
        v.show.value = opening ? smooth((opening.t - OPENING.burst - .3) / 1.4) : 1;
        lens.update(dt);
    }
    /** Rogue and the bots' eyes are lamps: the stone beside them takes their light. */
    function lamps() {
        if (opening) { const t = opening.t - OPENING.burst; glows[0].set(tip.x, tip.y, tip.z + .4, t > 0 ? 9 * Math.exp(-t * 1.3) : 0); } else glows[0].w = 0;
        cast.filter(({ bot }) => bot).forEach((one, i) => { one.slot.localToWorld(spot.set(0, .9, .5)); glows[i + 1].set(spot.x, spot.y, spot.z, .8); });
    }
    function resize(width, height, ratio) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        wide = camera.aspect > .9;
        span = Math.tan(LENS * Math.PI / 360);
        hold = 0;
        // All of the sign and everybody on it, whichever way it has turned.
        const room = wide ? 11.4 : 7.6;
        far = Math.max(room / 2 / span, (wide ? 9 : 7.3) / 2 / span / camera.aspect);
        camera.position.set(0, 0, far);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
        deep4.u.ar.value = edge.u.ar.value = lens.u.ar.value = camera.aspect;
        deep4.u.tall.value = height * ratio;
        deep4.u.wide.value = wide ? 1 : 0;
    }
    /** Who is under a point of the page, in parts of it from -1 to 1. */
    function who(x, y) {
        let best = null, least = .16;
        const near = (at, name) => { const p = at.project(camera), d = Math.hypot((p.x - x) * camera.aspect, p.y - y) / 2; if (d < least) { least = d; best = name; } };
        for (const one of cast) near(one.slot.localToWorld(new T.Vector3(0, one.kind === 'knight' || one === ninja ? .5 : .85, 0)), one);
        near(rogue.position.clone(), 'rogue');
        return best;
    }
    return {
        load, learn, update, resize, perform,
        open, stage, bother,
        /** Somebody answered for him. */
        ask(name) { wish = name; nextAct = .2; },
        /** Where his head is on the page, -1 to 1. */
        head() { cast[0].slot.localToWorld(spot.set(0, 1.36, .1)).project(camera); return [spot.x, spot.y]; },
        /** Where his finger is on the page while he holds the sign. */
        finger() { cast[0].slot.localToWorld(spot.copy(motion.point(motion.bake('opening'), opening.t, 'RightHandIndex4'))).project(camera); return [spot.x, spot.y]; },
        skip() { if (opening) { opening.t = DONE; cast[0].act = null; him.hands(null); shut(); } },
        draw() {
            renderer.clear();
            const now = stage();
            if (now !== 'dark' && now !== 'sign') { camera.layers.enableAll(); if (now) camera.layers.disable(1); renderer.render(scene, camera); }
            if (now) {
                edge.draw(renderer);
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
            if (one.kind === 'knight') return knight.ask('salute', true);
            if (one === ninja) return train();
            return one.kind === 'him' ? perform() : start(one, NAMES[order++ % NAMES.length]);
        },
        over: (x, y) => !!who(x, y),
        get ready() { return ready; },
    };
}
