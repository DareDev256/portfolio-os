/* The void. One pi in the dark with ground all the way round it, and everybody stands on a side of their own: no side is the right way up.
 * James, hood up, is on top with the ninja of Nin Online beside him. What he does the shadow bots do a moment later, each from where
 * it stands. */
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
import { makeBody, makeGround, makeStone, outline } from './pi.js';

const SIZE = 52, DEEP = .0115, TALL = 1.62, LATE = .15, BIG = 1.5;
/** Every move, and which way along its own line it carries him. */
export const MOVES = { frontFlip: 1, backFlip: -1, doubleFlip: 1, corkscrew: -1, combo: 1 };
const NAMES = Object.keys(MOVES), QUARTER = Math.PI / 2;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt));

export function makeVoid(canvas, { reduce = false } = {}) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setClearColor('#000000', 1);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .1, 90), world = new T.Group();
    const white = new T.DirectionalLight('#fff1f6', 2.5), violet = new T.DirectionalLight('#a447ff', 3.4);
    white.position.set(-2, 4, 6); violet.position.set(-2, 3, -4);
    scene.add(white, violet, new T.HemisphereLight('#dbc9ef', '#4a1c6e', 1.9), world);

    const points = outline(), ground = makeGround(points, SIZE), deep = [16, 36];
    const stone = makeStone(T, '#290784', '#b06cff', [60, 90]), glows = stone.uniforms.glows.value;
    world.add(new T.Mesh(makeBody(T, points, SIZE, DEEP), stone));
    // More of them, further off, each with a down of its own.
    const small = makeBody(T, points, 16, DEEP), others = Array.from({ length: 11 }, (_, i) => {
        const one = new T.Mesh(small, makeStone(T, '#2c0b86', '#7a3dee', deep)), turn = i * 2.39996;
        one.position.set(Math.cos(turn) * (5.2 + i * .85), Math.sin(turn) * (4.6 + i * .7), -5 - (i * 5 % 11) * 1.7);
        one.rotation.set(i * 1.1, i * 1.7, i * 2.9);
        one.scale.setScalar(.55 + (i * .37 % 1) * .9);
        world.add(one);
        return one;
    });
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
        const one = { kind, slot, body, stride: 1, home: s, s, reach, scale, face: 0, toward: 0, act: null, walk: null, step: 0, pace: 0, seed: cast.length * 1.7 };
        cast.push(one);
        return one;
    }
    function place(one, shift = 0) {
        const at = ground.at(one.s - shift * one.scale);
        one.slot.position.set(at.x, at.y, .30);
        one.slot.rotation.z = at.turn;
        one.slot.scale.setScalar(one.scale);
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
                const [when, hard, what, limb = 'Hips'] = made.hits[act.beat++], spot = motion.point(made, when, what === 'land' || what === 'jump' ? 'LeftToeBase' : limb, undefined, heading);
                spot.x -= shift;
                if (what !== 'hit') marks.dust(spot, what === 'jump' ? hard * .9 : hard, time, what === 'jump' ? 7 : 13);
                else act.hold = .055 + hard * .02;
                if (what === 'slam') act.hold = .10;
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
    function update(dt) {
        clock += dt;
        orient(dt);
        for (const one of others) {
            one.rotation.x += dt * .06; one.rotation.y += dt * .09;
            // Nothing drifts behind the words: those corners stay black.
            const at = one.getWorldPosition(spot).project(camera);
            one.visible = wide ? !((at.x < -.4 && at.y > .58) || (Math.abs(at.x) > .4 && at.y < -.68)) : at.y > -.62 && at.y < .66;
        }
        trails?.forEach(({ mesh }) => { mesh.visible = false; });
        if (him) {
            if (!reduce && ready && (nextAct -= dt) < 0) {
                if (order && order % 2 && Math.random() < .5) stroll(); else perform();
                nextAct = 7.5 + Math.random() * 2;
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
            camera.position.z = hold * back;
        }
        const t = clock * .33;
        if (wide) spot.set(-5.1 + Math.sin(t) * .9, -.9 + Math.sin(t * 1.7) * 1.3, 2.6 + Math.cos(t) * 1.0);
        else {
            // Whoever hangs lowest is under the sign, so on a narrow page he goes over it while James is down there.
            const down = look.set(0, 1, 0).applyQuaternion(world.quaternion).y < -.3;
            spot.set((down ? 1.7 : -.4) + Math.sin(t) * .5, (down ? .70 : -.655) * span * (camera.position.z - 2.4) + Math.sin(t * 1.7) * .12, 2.4);
            look.set(0, 0, 8);
        }
        rogue.update({ target: spot, look, rate: 2.2, excite: .1, size: wide ? 1.25 : 1.15, visible: true, flaring: false, time: clock, dt, reduce });
        lamps();
    }
    /** Rogue and the bots' eyes are lamps: the stone beside them takes their light. */
    function lamps() {
        glows[0].set(rogue.position.x, rogue.position.y, rogue.position.z, 7);
        cast.filter(({ bot }) => bot).forEach((one, i) => { one.slot.localToWorld(spot.set(0, .9, .5)); glows[i + 1].set(spot.x, spot.y, spot.z, .8); });
    }
    function resize(width, height, ratio) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        wide = camera.aspect > .9;
        span = Math.tan(camera.fov * Math.PI / 360);
        hold = 0;
        // All of the sign and everybody on it, whichever way it has turned.
        const room = wide ? 11.4 : 7.6;
        far = Math.max(room / 2 / Math.tan(camera.fov * Math.PI / 360), (wide ? 9 : 7.3) / 2 / Math.tan(camera.fov * Math.PI / 360) / camera.aspect);
        camera.position.set(0, 0, far);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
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
        draw: () => renderer.render(scene, camera),
        compile: () => renderer.compileAsync(scene, camera),
        grab() { held.on = true; held.x = held.y = 0; },
        drag(x, y) { held.x = held.x * .4 + x * .6; held.y = held.y * .4 + y * .6; },
        drop() { held.on = false; held.idle = 0; },
        get away() { return held.idle < 4.5 || held.on; },
        tap(x, y) {
            const one = who(x, y);
            if (!one) return false;
            nextAct = 8;
            if (one === 'rogue') { rogue.twirl(); return true; }
            if (one.kind === 'knight') return knight.ask('salute', true);
            if (one === ninja) return train();
            return one.kind === 'him' ? perform() : start(one, NAMES[order++ % NAMES.length]);
        },
        over: (x, y) => !!who(x, y),
        get ready() { return ready; },
    };
}
