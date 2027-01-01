// James, the hooded one, and everything he can do. One call makes him, one function per move:
//
//   import * as T from 'three';
//   import { makeHim, frontFlip, domain } from './powers.js';
//   const him = await makeHim(T, { renderer, scene, camera });
//   await frontFlip(him);            // resolves when he stands again
//   // every frame, in place of renderer.render(scene, camera):
//   him.update(dt); him.render();
//
// From the kit in james-powers-2026-12-28 (28 December 2026). There he wears the TDots hoodie; here he is the figure of this site, in his
// jacket (James, the same day). The TDots mark is only on the tower in the domain, whose T it is.
import { makeModels } from '../models.js';
import { makeMotion } from './motion.js';
import { AFK, FLIPS, MIND_ as MIND, MOVES, ORDER, POWERS, SPACE, TIME } from './moves.js';
import { makeSpace } from './space.js';
import { clamp, dice, makeBlocks, makeCrack, makeGhosts, makeGround, makePicture, makeRain, makeShell, makeSlashes, makeToronto, makeTrail, makeTwin, mirrorMaterial, out, shadowMaterial, sm } from './world.js';
export { AFK, FLIPS, MIND, MOVES, ORDER, POWERS, SPACE, TIME };
export { makeHands, makeTimeline, makeWall } from './timeline.js';

/** What is on the reel and on the panels, in order. */
export const FILMS = ['Dope Boy', 'Masicka', 'Made Drill', 'Where Is The Love', 'Don\'t Believe The Hype', '96 Days', 'No Cap', 'Malis Off A Molly', '10 Toes'], SITES = ['100BandPlan', 'Bali Whisper', 'BetMetrics', 'Bodies In Boxes', 'Dancehall Princess', 'Must Have Frenchies', 'K Money', 'Lodiie', 'Nirvana', 'SAVV4X', 'Shair', 'ShopBayHQ', 'Shortiie Raw', 'Spoiled Kass', 'Street Bud', 'Syren'];
export async function makeHim(T, { renderer, scene, camera, base = '/assets/gate/powers/', logo = true, ground = '#661de8', shade = '#4008a3', ownStage = true, given = null, calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false } = {}) {
    const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), models = given ? { mood: { tint: { value: v() }, both: { value: 0 }, under: { value: 0 } } } : makeModels(T), figure = given?.figure ?? await models.james('james-j5', 1.62, true, true), { man, B } = figure;
    // `given` is a page that has him already: { figure, motion, reel: { file, cols, rows, films } }. Its own light is on him, and its own pictures are on the reel.
    if (!given) { scene.add(man); figure.hands('both'); } const motion = given?.motion ?? makeMotion(T, figure);
    const mark = logo ? await new T.TextureLoader().loadAsync(base + 'tdots-logo.png') : null; if (mark) { mark.anisotropy = 8; mark.colorSpace = T.SRGBColorSpace; }
    // His films and websites are over a megabyte. He does not wait for them: `him.pictures` says when they are there.
    const got = [], [films, more, sites] = (given ? [given.reel.file] : ['films.webp', 'films-more.webp', 'sites.webp']).map((f) => { let map; got.push(new Promise((ok, no) => { map = new T.TextureLoader().load(base + f, ok, undefined, no); })); return map; }), pictures = Promise.all(got); pictures.catch(() => {}); if (!given) more.colorSpace = sites.colorSpace = T.SRGBColorSpace;
    // His light. Without lamps of its own a page would show him black on black.
    const lamp = new T.HemisphereLight('#ffffff', '#8a8a96', 2.3); if (!given) scene.add(lamp); models.mood.tint.value.set(1, .92, .88); models.mood.both.value = .5; models.mood.under.value = 1;
    const stage = ownStage ? new T.Color(ground) : null; if (stage) scene.background = stage;
    const shadow = makeTwin(T, figure, shadowMaterial(T, shade)), wet = makeTwin(T, figure, mirrorMaterial(T)); wet.forEach((m) => { m.visible = false; m.renderOrder = -2; });
    const ghosts = makeGhosts(T, figure, scene), crack = makeCrack(T, renderer), floor = makeGround(T, scene), trails = [makeTrail(T, scene), makeTrail(T, scene)], slashes = makeSlashes(T, scene), rain = makeRain(T, scene), shell = makeShell(T, scene), picture = makePicture(T, renderer); slashes.clear();
    // Any part of him can be cut away along a plane: his own materials get one more line for it.
    const cutAt = { value: new T.Vector4(0, 0, 0, 1) }, sliced = new Set(); if (!given) man.traverse((o) => { const m = o.material; if (!o.isMesh || m.isShaderMaterial || sliced.has(m)) return; sliced.add(m); const before = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m)(); m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.uniforms.cutAt = cutAt; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 cutW;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\ncutW=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 cutW;uniform vec4 cutAt;\nvoid main() {\nif(dot(cutW,cutAt.xyz)>cutAt.w)discard;'); }; m.customProgramCacheKey = () => `${key}-cut`; m.needsUpdate = true; });
    // He alone, on a layer of his own, so he can be drawn again in front of a picture that is being cut or swallowed.
    man.traverse((o) => o.layers.enable(1)); lamp.layers.enable(1);
    let toronto = null, posts = null, pillars = null;
    const him = { T, figure, motion, camera, scene, moves: MOVES, order: ORDER, at: v(), heading: 0, time: 0, now: null, calm, hold: 0, films: FILMS, sites: SITES, pictures, /** Seconds he waits before he amuses himself; 0 is never. */ afk: 0 }; let bored = 0;
    let space = null, done = null, idle = 0, zoom = 1; const still = given ? null : motion.bake('stoppedMoment'), eye = v(), look = v(), P = v(), Q_ = v(), red = new T.Color(ground), dark = new T.Color('#0a0a12'), WHITE = '#ffffff', BLUE = '#8f5cff';
    const point = (t, name) => motion.point(him.now.made, t, name, him.now.from, him.now.heading), onScreen = (p) => { P.copy(p).project(camera); return [clamp(P.x * .5 + .5), clamp(P.y * .5 + .5)]; };
    const snapAt = (made, t, from, heading, keep) => { motion.show(made, t, from, heading); ghosts.keep(keep); };
    const turned = (x, z) => v(x, 0, z).applyAxisAngle(v(0, 1, 0), him.now.heading).add(him.now.from);

    /** Start a move. It ends by itself; the promise says when. `heading` turns him, 0 is towards +z. */
    him.play = (name, { heading = him.heading } = {}) => {
        if (!MOVES[name]) throw new Error(`He has no move called ${name}. He has: ${ORDER.join(', ')}`);
        him.stop(); him.heading = heading; him.now = { name, made: motion.bake(name), t: 0, from: him.at.clone(), heading, beat: 0, did: {} };
        if (name === 'domain') { toronto ??= makeToronto(T, scene, mark); } if (name === 'phaseRush') posts ??= [.95, 1.62, 2.28].map((z, i) => ({ z, set: makeBlocks(T, scene, [{ x: 0, z: 0, w: .24, d: .24, h: 2.05 - i * .14, up: 0, cut: .98 + i * .035, lean: [.62, -.5, .72][i], part: .56 }], { body: '#35038d', shade: '#28016d', inside: '#ffffff' }) }));
        if (name === 'blackPull' || name === 'oneCut') pillars ??= makeBlocks(T, scene, Array.from({ length: 17 }, (_, i) => { const x = (i - 8) * .62 + (dice(i + 3) - .5) * .3; return { x, z: -1.9 - dice(i + 5) * 2.2, w: .26 + dice(i + 7) * .26, d: .3, h: .8 + dice(i + 9) * 2.3, up: .10 + Math.abs(x) * .06, turn: (dice(i + 11) - .5) * .5 }; }), { body: '#35038d', shade: '#28016d' });
        return new Promise((ok) => { done = ok; });
    };
    /** Open the timeline and leave it to a visitor, who scrubs on `element` (see makeHands). `him.now.browse.close()` makes him cut it; the promise ends after that. `hands.pick(0 or 1)` changes the film. */
    him.browse = (element, options = {}) => { const over = him.play('browse', options); him.now.browse = space.browse(element, options); return over; };
    /** He snaps, his websites come up, and they stay: a visitor taps one (`onPick(number)`, -1 when it goes back). `him.now.open.close()` makes him snap them away. */
    him.open = (element, options = {}) => { const over = him.play('snap'); him.now.open = space.open(element, options); return over; };
    /** Cut whatever he is doing and stand there. */
    him.stop = () => { him.now?.browse?.hands.off(); him.now?.open?.off(); if (him.now) { him.at.copy(motion.after(him.now.made, him.now.from, him.now.heading)); him.now = null; } ghosts.clear(); ghosts.letGo(); crack.stop(); slashes.clear(); trails.forEach((l) => { l.mesh.visible = false; }); posts?.forEach(({ set }) => { set.mesh.visible = false; }); rain.mesh.visible = false; plain(); done?.(); done = null; };
    function plain() { toronto?.off(); space?.off(); shell.off(); picture.on = false; if (pillars) pillars.mesh.visible = false; rain.mesh.visible = false; rain.u.tint.value.set('#fff'); man.visible = true; wet.forEach((m) => { m.visible = false; }); shadow.forEach((m) => { m.visible = true; }); if (stage) stage.copy(red); figure.reveal.value = 1; figure.energy.value = 0; lamp.intensity = 2.3; models.mood.tint.value.set(1, .92, .88); }

    // What goes with each move besides his own body. `t` is the time in the move.
    const once = (key, when, t, f) => { if (t >= when && !him.now.did[key]) { him.now.did[key] = 1; f(); } };
    const WITH = {
        phaseRush(t) {
            const { made, from, heading } = him.now, way = turned(0, 1).sub(from);
            posts.forEach(({ z, set }) => { set.mesh.visible = t < 2.4; set.u.origin.value.copy(turned(0, z)); set.u.time.value = t * 1.6 < .75 ? t * 1.6 : t + .28; set.mesh.geometry.attributes.when.array[1] = 1.30 + z * .05; set.mesh.geometry.attributes.when.needsUpdate = true; set.u.gone.value = 2.02; });
            once('go', .40, t, () => { for (let i = 0; i < 7; i++) { const u = i / 7; motion.show(made, .45, from, heading); man.position.addScaledVector(way, .1 + u * 2.75); ghosts.keep({ at: him.time + .02 + u * .11, life: .70 + u * .25, tint: i % 2 ? BLUE : WHITE, way }); } motion.show(made, t, from, heading); });
            figure.reveal.value = t > .42 && t < .56 ? .0 : 1;
            once('cut', 1.0, t, () => { slashes.cut(turned(-.5, -.1).setY(.52), turned(.42, 3.0).setY(1.36), him.time, .55, .040); slashes.cut(turned(.5, .2).setY(1.55), turned(-.4, 2.9).setY(.62), him.time + .05, .5, .024); });
        },
        dropIn(t) {
            const { made, from, heading } = him.now; figure.reveal.value = t < .44 ? 1 - sm((t - .20) / .22) : t < .57 ? 0 : sm((t - .57) / .10); figure.energy.value = 1 - figure.reveal.value;
            once('out', .20, t, () => { for (const [i, side] of [[0, -1], [1, 1], [2, 0]]) ghosts.keep({ at: him.time + i * .05, life: .5, tint: i % 2 ? BLUE : WHITE, way: v(side || .4, 0, 0) }); });
            once('in', .56, t, () => { for (const [i, side] of [[0, -.5], [1, .5]]) snapAt(made, .62, from, heading, { at: him.time, life: .34, tint: i ? BLUE : WHITE, slide: v(side, 0, 0), arrive: true }); motion.show(made, t, from, heading); });
            for (const [i, u] of [.80, .88, .95, 1.01].entries()) once('f' + i, u, t, () => ghosts.keep({ at: him.time, life: .34, tint: i % 2 ? BLUE : WHITE, way: v(.3, 0, 0) }));
        },
        echoes(t) {
            const { made, from, heading } = him.now, split = out((t - .46) / .34), back = sm((t - 2.62) / .34), apart = split * (1 - back); if (t < .46 || t > 2.98) { ghosts.letGo(); return; }
            for (const [i, side, act, tint] of [[0, 1, 'backFlip', '#ffffff'], [1, -1, 'frontFlip', '#8f5cff']]) { const m = motion.bake(act), go = side * 1.12 * apart; const s = clamp((t - .74) / 1.86) * m.ends; motion.show(m, s, turned(go, act === 'frontFlip' ? -.85 * clamp((s - .52) / .76) : .42 * clamp((s - .52) / .74)), heading); ghosts.hold(i, { tint, show: 1 - Math.max(0, back - .8) * 5, age: (1 - split) * .5 + back * .35 }); }
            motion.show(made, t, from, heading);
        },
        screenPunch(t) { once('hit', .715, t, () => { const [x, y] = onScreen(point(.72, 'RightHandMiddle1')); if (!him.calm) crack.from(x, y, him.time, .85); }); },
        stoppedMoment(t) {
            const stop = sm((t - .54) / .16) * (1 - sm((t - 3.50) / .14)); rain.mesh.visible = true; rain.u.origin.value.copy(him.now.from); rain.u.show.value = sm(t / .4) * (1 - sm((t - 3.9) / .45)); rain.u.fast.value = 1 - stop; him.now.fell = (him.now.fell ?? 0) + him.now.dt * 6.5 * (1 - stop) ** 2; rain.u.fell.value = him.now.fell;
            if (stage) stage.copy(red).lerp(dark, stop); shadow[0].material.uniforms.tint.value.set(shade).lerp(Q2.set('#000004'), stop);
            const f = figure.energy; f.value = stop * .25;
        },
        oneCut(t) {
            const u = picture.u; pillars.mesh.visible = t < 4; pillars.u.origin.value.copy(him.now.from); pillars.u.yaw.value = him.now.heading; pillars.u.time.value = t; pillars.u.gone.value = 3.3; picture.on = t > 1.05 && t < 3.05; if (!picture.on) return; const [x, y] = onScreen(P2.copy(him.now.from).setY(.92)); u.mode.value = 0; u.at.value.set(x, y);
            u.run.value = out((t - 1.05) / .13) * 1.01; u.thin.value = Math.max(0, 1 - (t - 1.08) / .32) ** 2 + .25 * sm((t - 1.60) / .05) * (1 - sm((t - 1.7) / .3)); u.apart.value = him.calm ? 0 : out((t - 1.62) / .50) * (1 - sm((t - 2.66) / .28) ** 2);
        },
        shadows(t) {
            const { made, from, heading } = him.now, night = sm((t - .45) / .8) * (1 - sm((t - 4.45) / .55)); if (stage) stage.copy(red).lerp(Q2.set('#0b061c'), night); shadow[0].material.uniforms.tint.value.set(shade).lerp(Q2.set('#000'), night); figure.energy.value = night * .35; models.mood.tint.value.set(1 - .75 * night, .92 - .50 * night, .88 + .12 * night);
            if (t < 1.15 || t > 4.95) { ghosts.letGo(); return; }
            // They come up in the shape of a wedge behind him, the near ones first.
            [[-.72, -.75], [.72, -.75], [-1.40, -1.6], [1.40, -1.6], [0, -1.75], [-.75, -2.7], [.75, -2.7], [-2.15, -2.7], [2.15, -2.7]].forEach(([x, z], i) => { const at = 1.18 + i * .10, up = out((t - at) / .95), down = clamp((t - 4.30 - (8 - i) * .03) / .42);
                ghosts.stand(i, { tint: '#8f5cff', up: Math.min(1, up) * (1 - down * down), pose: () => motion.show(motion.bake(i % 3 === 1 ? 'combo' : i % 3 === 2 ? 'stoppedMoment' : 'echoes'), i % 3 === 1 ? .27 : i % 3 === 2 ? 0 : .22, turned(x, z), heading - x * .10) }); });
            motion.show(made, t, from, heading);
        },
        blackPull(t) {
            const { from, heading } = him.now; pillars.mesh.visible = t < 4.2; shadow.forEach((m) => { m.visible = t < 1.9 || t > 2.95; }); pillars.u.origin.value.copy(from); pillars.u.yaw.value = heading; pillars.u.time.value = t; pillars.u.gone.value = 3.5; picture.on = t > .55 && t < 3.25; if (!picture.on) return;
            const u = picture.u, [x, y] = onScreen(point(t, 'RightHandMiddle1')), grow = sm((t - .55) / .5), take = clamp((t - 1.15) / 1.5), back = 1 - out((t - 2.80) / .38); u.mode.value = 1; u.at.value.set(x, y + .035); u.time.value = him.calm ? 0 : t;
            u.hole.value = (.055 * grow + .05 * take) * (t > 2.72 ? 1 - sm((t - 2.72) / .09) : 1); u.pull.value = (take ** 3 * 3.4 + grow * .004) * back; u.twist.value = him.calm ? 0 : (take ** 1.6 * 3.2 + grow * .25) * back;
        },
        everywhere(t) {
            const { heading } = him.now, stops = [[.30, null], [.42, [-.62, -.70, 0]], [.80, [.66, .10, 0]], [1.16, [-.10, -.5, .55]], [1.52, [.02, 1.75, -.10]], [2.72, null], [2.90, [0, 0, 0]]]; let i = -1; while (i < stops.length - 1 && t >= stops[i + 1][0]) i++;
            const spot = i < 0 ? [0, 0, 0] : stops[i][1], a = heading + .42, facing = i > 0 && i < 5 ? .42 : 0;
            // `side` across the picture, `near` towards the camera.
            if (spot) { const [side, near, up] = spot; man.position.add(P2.set(Math.cos(a) * side + Math.sin(a) * near, up, -Math.sin(a) * side + Math.cos(a) * near)); if (facing) { Q_.set(0, 0, 0); man.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(v(0, 1, 0), facing)); } man.updateMatrixWorld(true); }
            man.visible = !!spot; const leave = [.29, .74, 1.10, 1.46, 2.71, 9]; for (const [k, w] of leave.entries()) once('l' + k, w, t, () => { for (const n of [0, 1]) ghosts.keep({ at: him.time + n * .04, life: .30 + n * .10, tint: n ? BLUE : WHITE, way: v(Math.cos(a) * (n ? 1 : -1) * 1.4, 0, -Math.sin(a) * (n ? 1 : -1) * 1.4) }); });
        },
        domain(t) {
            const inside = 3.20, shut = 11.6, d = t - 2.75, { from, heading } = him.now;
            // Outside: the pool, the wall, and the last plate over his head.
            if (t > 1.20 && t < inside) { shell.set(from, out((t - 1.20) / .42), clamp((t - 1.50) / 1.15), sm((t - 2.62) / .10) * (1 - .6 * sm((t - 2.75) / .4))); shadow.forEach((m) => { m.visible = t < 1.45; }); } else shell.off();
            if (t >= inside && t < shut) {
                toronto.set(d, 8.25 - 2.75, from, heading); wet.forEach((m) => { m.visible = true; m.material.uniforms.show.value = sm((t - inside) / .6); m.material.uniforms.time.value = t; }); shadow.forEach((m) => { m.visible = false; }); const k = sm((t - inside + .1) / .5); models.mood.tint.value.set(1 - k * .44, .92 - k * .68, .88 + k * .12); if (stage) stage.set('#020105'); figure.energy.value = k * 1.1; lamp.intensity = 2.3 + k * .9;
                const sign = sm((t - 5.75) / .62) * (1 - sm((t - 7.02) / .36)); toronto.sign(sign, camera); toronto.dim(1 - .92 * sm(sign * 2)); toronto.sink(10.05 - 2.75, 1.05);
                // Red rain that falls upwards. It stops dead when his hand comes down, and falls when the city does.
                const stop = sm((t - 7.76) / .05) * (1 - sm((t - 8.25) / .35)), fell = t < 8.2 ? -1.1 : 5.5 * sm((t - 8.25) / .5); rain.mesh.visible = true; rain.u.tint.value.set('#7222ff'); rain.u.origin.value.copy(from); rain.u.show.value = .42 * sm((t - 3.9) / 1.2); rain.u.fast.value = (t < 8.2 ? .30 : .30 + .7 * sm((t - 8.25) / .5)) * (1 - stop); him.now.fell = (him.now.fell ?? 400) + him.now.dt * fell * (1 - stop); rain.u.fell.value = him.now.fell;
            }
            // One long cut as his hand comes down, then all the others, then nothing, and only then the city notices.
            once('cuts', 7.81, t, () => { slashes.cut(turned(9, -3).setY(3.4), turned(-9, -3).setY(.55), him.time, .55, .05); for (let i = 0; i < 34; i++) { const z = -7 - dice(i + 3) * 18, wide = 6 + dice(i + 5) * 10, x = (dice(i + 7) - .5) * 16, y = 1.5 + dice(i + 9) * 9, a = (dice(i + 11) - .5) * 2.5; slashes.cut(turned(x - Math.cos(a) * wide, z).setY(y - Math.sin(a) * wide * .7), turned(x + Math.cos(a) * wide, z).setY(y + Math.sin(a) * wide * .7), him.time + .10 + i * .012, .34 + dice(i + 13) * .22, .020 + .0042 * -z); } });
            once('shut', shut, t, () => { const [x, y] = onScreen(P2.copy(from).setY(1.3)); if (!him.calm) { crack.from(x, y, him.time, .62); him.now.after = true; } else plain(); });
        },
    }, Q2 = new T.Color(), P2 = v();
    space = makeSpace(T, { scene, renderer, him, man, motion, ghosts, slashes, turned, point, onScreen, once, shadow, floor, ground, shade, stage, films, more, sites, sheet: given?.reel }); if (!given) space.reel().add(more, { cols: 16, rows: 12, films: Array.from({ length: 7 }, (_, i) => [i * 24, 24]) }); Object.assign(WITH, space.acts);

    /** Move everything on by `dt` seconds. */
    him.update = (dt) => {
        him.time += dt; const { now } = him;
        if (now) {
            // A blow that lands holds everything for a moment.
            let run = dt; if (him.hold > 0) { him.hold -= dt; run = dt * .04; } for (const [a, b, slow] of now.made.slow ?? []) if (now.t > a && now.t < b) run *= slow;
            now.t += run; if (now.browse) now.t = now.browse.time(now.t, dt); if (now.open) now.t = now.open.time(now.t); now.dt = run; const { made, from, heading, t } = now; motion.show(made, t, from, heading); man.updateMatrixWorld(true);
            while (now.beat < made.hits.length && t >= made.hits[now.beat][0]) { const [when, hard, what, limb] = made.hits[now.beat++], h = limb ? point(when, limb) : point(when, 'Hips'); if (what === 'jump') floor.dust(h, hard * .9, him.time, 7); if (what === 'land') { floor.dust(point(when, 'LeftToeBase').lerp(point(when, 'RightToeBase'), .5), hard, him.time, 12); if (hard > 1.4) floor.crack(h, .9, him.time); } if (what === 'slam') { floor.dust(h, hard * .85, him.time, 16); floor.crack(h, .75 * hard, him.time); } if (['hit', 'slam'].includes(what) && !him.calm) him.hold = what === 'slam' ? .10 : .055 + hard * .02; now.shake = [him.time, what === 'jump' ? 0 : what === 'land' ? hard * .5 : what === 'closed' || what === 'cuts' ? 1.2 : hard * .8]; }
            WITH[now.name]?.(t); trails.forEach((l) => { l.mesh.visible = false; }); let k = 0; for (const [limb, a, b] of made.trails ?? []) if (t > a && t < b && k < 2) trails[k++].draw((s, to) => to.copy(motion.point(made, Math.max(a, Math.min(s, b)), limb, from, heading)), t, .11, limb.includes('Foot') ? .15 : .075, camera);
            if (t >= made.ends) { now.browse?.hands.off(); now.open?.off(); const ok = done; done = null; him.at.copy(motion.after(made, from, heading)); him.now = null; idle = 0; ghosts.letGo(); posts?.forEach(({ set }) => { set.mesh.visible = false; }); rain.mesh.visible = false; plain(); ok?.(); }
        }
        if (!him.now && him.afk && !him.calm && idle > him.afk) { him.play(AFK[bored++ % AFK.length]); him.now.afk = true; }
        if (!him.now && given) { ghosts.update(him.time); floor.update(him.time); return; }
        if (!him.now) { idle += dt; motion.show(still, 0, him.at, him.heading); const w = him.calm ? 0 : sm(idle / 1.2), s = him.time; B.Spine1.rotateX(Math.sin(s * 1.55) * .016 * w); B.Spine2.rotateZ(Math.sin(s * .94) * .010 * w); B.Head.rotateY(Math.sin(s * .62) * .10 * w); B.Head.rotateX(Math.sin(s * .81) * .035 * w); man.updateMatrixWorld(true); }
        if (him.now?.after) { him.now.after = false; him.now.closing = true; } else if (him.now?.closing) { him.now.closing = false; plain(); }
        ghosts.update(him.time); floor.update(him.time); slashes.update(him.time);
    };
    /** Draw it. The crack is a picture of the frame before, so it has to come last. */
    him.render = () => { renderer.setRenderTarget(null); 
        const lens = picture.on ? picture : space.lens.on ? space.lens : null, pass = him.pass;
        if (pass) { // One of him on this side of a door, the rest of him coming out of the other.
            const clip = (plane) => { if (plane) cutAt.value.copy(plane); else cutAt.value.set(0, 0, 0, 1); }, sky = scene.background, auto = renderer.autoClear, mask = camera.layers.mask;
            clip(pass.here); renderer.render(scene, camera); clip(pass.there); const lit = shadow.map((m) => m.visible); shadow.forEach((m) => { m.visible = false; }); man.position.add(pass.by); man.updateMatrixWorld(true); scene.background = null; renderer.autoClear = false; camera.layers.set(1); renderer.render(scene, camera); camera.layers.mask = mask; scene.background = sky; renderer.autoClear = auto; man.position.sub(pass.by); man.updateMatrixWorld(true); shadow.forEach((m, i) => { m.visible = lit[i]; }); clip(null);
        } else if (!lens) renderer.render(scene, camera);
        else if (lens.inside && !lens.front) { renderer.render(scene, camera); lens.draw(); }
        else { const seen = man.visible, sky = scene.background, auto = renderer.autoClear, mask = camera.layers.mask; if (!lens.inside) man.visible = false; renderer.render(scene, camera); lens.draw(); man.visible = seen; scene.background = null; renderer.autoClear = false; camera.layers.set(1); renderer.clearDepth(); renderer.render(scene, camera); camera.layers.mask = mask; scene.background = sky; renderer.autoClear = auto; }
        crack.draw(him.time); };

    /** A camera that knows what each move needs. Leave it out and use your own if the page has one. */
    him.film = (back = 1, orbit = 0) => {
        const { now } = him, tall = camera.aspect < 1.1, far = tall ? 1.15 : 1; let yaw = him.heading + .42, dist = 4.3 * far, h = 1.05, aimY = .86, fov = 32; const p = v();
        if (now) {
            const { made, t, from, heading } = now, side = made.side ?? .5, u = Math.max(sm(t / .45) * (1 - sm((t - made.ends + .55) / .55)), 0), spot = (s) => motion.point(made, clamp(s / made.ends) * made.ends, 'Hips', from, heading); let n = 0;
            for (let i = -8; i <= 8; i++) { const w = 1 - Math.abs(i) / 9; p.addScaledVector(spot(t + i * .045), w); n += w; } p.multiplyScalar(1 / n); yaw = him.heading + .42 + (side - .42) * u; const high = Math.max(0, p.y - .80); aimY = .86 + high * .72; h = 1.05 - .35 * u + high * .25; dist = (4.3 + .55 * u + high * .9) * far;
            if (now.name === 'doubleFlip') dist += .8 * u; if (now.name === 'phaseRush') { dist += 1.9 * u; p.copy(from).lerp(motion.after(made, from, heading), .15 + .70 * sm((t - .3) / .9)); if (t > 1.9) p.lerp(motion.after(made, from, heading), sm((t - 1.9) / .6)); } if (now.name === 'echoes') dist += (tall ? 3.3 : .7) * u; if (now.name === 'dropIn') { p.copy(from); aimY = .86 + 1.0 * sm((t - .30) / .24) * (1 - sm((t - .86) / .24)); dist += .7 * u; h = .45 + .6 * (1 - u); }
            if (now.name === 'screenPunch') { dist -= 1.5 * sm((t - .2) / .5) * (1 - sm((t - 1.6) / .6)); aimY += .12 * u; } if (now.name === 'stoppedMoment') { yaw += him.calm ? 0 : sm((t - .6) / 2.9) * Math.PI * 2; dist -= .6 * u; }
            if (now.name === 'shadows') { dist += (tall ? 1.9 : .9) * u; h += .55 * u; aimY += .10 * u; } if (now.name === 'blackPull') dist += (tall ? .9 : .3) * u; if (now.name === 'everywhere') p.copy(from);
            if (now.name === 'domain') { // [when, round him, how far, how high, looks at, lens, looks to the side]
                p.copy(from); const w = (a, b) => (tall ? a : b), V = [[0, .42, 4.3 * far, 1.05, .86, 32, 0], [.9, .10, w(2.35, 2), 1.22, 1.06, 32, 0], [1.25, .10, w(2.35, 2), 1.22, 1.06, 32, 0], [1.85, .20, w(16.4, 11), 1.7, 1.25, 32, 0], [2.78, .16, w(15.8, 10.5), 1.6, 1.25, 32, 0], [3.20, .04, 2.75, .95, 1.1, 40, 0], [3.75, -.05, w(4.3, 4.6), .30, w(2.14, 1.85), w(62, 54), 0], [5.6, .02, w(4.2, 4.5), .30, w(2.2, 1.9), w(62, 54), 0], [6.3, .0, w(4.6, 4.6), .30, w(2.02, 1.85), w(73, 56), w(1.62, 1.84), w(.95, 1.14)], [6.95, .0, w(4.6, 4.6), .30, w(2.02, 1.85), w(73, 56), w(1.62, 1.84), w(.95, 1.14)], [7.6, .04, w(4.3, 4.6), .30, w(2.14, 1.85), w(62, 54), 0], [9.0, .06, w(4.3, 4.6), .30, w(2.14, 1.85), w(62, 54), 0], [11.5, .0, w(3.0, 3.2), .42, w(1.95, 1.75), w(60, 54), 0]];
                if (t < 11.602) { let i = 0; while (i < V.length - 2 && t >= V[i + 1][0]) i++; const a = V[i], b = V[i + 1], k = i === 5 - 0 ? out((t - a[0]) / (b[0] - a[0])) : i === 4 ? clamp((t - a[0]) / (b[0] - a[0])) ** 2 : sm((t - a[0]) / (b[0] - a[0])), m = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => (a[q] ?? 0) + ((b[q] ?? 0) - (a[q] ?? 0)) * k); yaw = him.heading + m[1]; [, , dist, h, aimY, fov] = m; p.x += Math.cos(yaw) * m[6]; p.z -= Math.sin(yaw) * m[6]; now.look = m[6] - m[7]; } }
        } else p.copy(him.at).setY(.8);
        const bent = now && space.cam[now.name]?.(now.t, Math.max(sm(now.t / .45) * (1 - sm((now.t - now.made.ends + .55) / .55)), 0));
        if (bent) { if (bent.still) p.copy(now.from); dist += (bent.far ?? 0) * (camera.aspect < 1.1 ? 1.35 : 1); h += bent.high ?? 0; aimY += bent.aim ?? 0; fov = bent.lens ?? fov; yaw += bent.yaw ?? 0; if (bent.near) dist += (.30 - dist) * bent.near, h += (1.33 - h) * Math.min(1, bent.near * 1.3); if (bent.side) { p.x += Math.cos(yaw) * bent.side; p.z -= Math.sin(yaw) * bent.side; } }
        // The city is only on one side of him: however far round somebody has dragged, the domain is seen from the front.
        if (now?.name === 'domain' && now.t < 11.602) orbit = Math.atan2(Math.sin(orbit), Math.cos(orbit)) * (1 - sm(now.t / .9));
        // A stage as narrow as a whole phone: what is wide steps back until it fits, and the domain opens its lens instead.
        const narrow = Math.max(1, .71 / camera.aspect) - 1; if (now && narrow) { dist *= 1 + narrow * ({ snap: .95, mind: .8, futures: .7, seam: .2, timeline: 1, browse: 1, everyTimeline: .3, echoes: 1, shadows: 1, swap: .9, everywhere: .6, door: .8, phaseRush: .8, threeOneFour: .7, smallWorld: .9, goldenAngle: .4, giant: .3, neverArrives: .5 }[now.name] ?? 0) * sm(now.t / .45) * (1 - sm((now.t - now.made.ends + .55) / .55)); if (now.name === 'domain' && now.t < 11.602) { if (now.t < 3.2) dist *= 1 + narrow * sm((now.t - 1.25) / .6) * (1 - sm((now.t - 2.78) / .42)); else fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * (1 + narrow * .85 * sm((now.t - 3.2) / .5))) * 180 / Math.PI; } }
        dist *= back; yaw += orbit; look.set(p.x, aimY, p.z); const aside = now?.name === 'domain' && now.t < 11.602 ? now.look ?? 0 : 0; eye.set(p.x - Math.cos(yaw) * aside + Math.sin(yaw) * dist, h, p.z + Math.sin(yaw) * aside + Math.cos(yaw) * dist); camera.position.copy(eye); camera.lookAt(look); camera.fov = fov;
        if (now?.shake && !him.calm) { const [when, hard] = now.shake, s = him.time - when, k = Math.exp(-s * 9) * hard; camera.position.y += Math.sin(s * 62) * .030 * k; camera.rotateZ(Math.sin(s * 47) * .010 * k); } camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    };
    /** Work every move out and build the shaders now, so nothing stutters the first time. */
    him.ready = async (names = ORDER) => { for (const name of names) { motion.bake(name); await new Promise((ok) => setTimeout(ok)); } toronto ??= makeToronto(T, scene, mark); space.warm(); motion.bake('browse'); const hidden = []; scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } }); renderer.compile(scene, camera); hidden.forEach((o) => { o.visible = false; }); him.update(0); };
    /** For a page that has him already: nothing of this is there until he does something. */
    him.away = () => { him.stop(); him.at.set(0, 0, 0); man.visible = true; for (const m of [...shadow, ...wet]) m.visible = false; figure.energy.value = 1.5; ghosts.update(him.time); floor.update(him.time); slashes.update(him.time); };
    him.warm = async () => { space.warm(); crack.warm(); const hidden = []; scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } }); const built = renderer.compileAsync(scene, camera); hidden.forEach((o) => { o.visible = false; }); him.away(); await built; };
    if (!given) him.update(0); return him;
}

// One function per move, for a page that wants to say what it means.
const move = (name) => (him, options) => him.play(name, options);
export const snap = move('snap'), mind = move('mind'), seam = move('seam'), futures = move('futures'), floats = move('floats'), matter = move('matter'), coin = move('coin'), ahead = move('ahead'), frontFlip = move('frontFlip'), backFlip = move('backFlip'), doubleFlip = move('doubleFlip'), sideFlip = move('sideFlip'), corkscrew = move('corkscrew'), combo = move('combo'),
    phaseRush = move('phaseRush'), dropIn = move('dropIn'), echoes = move('echoes'), screenPunch = move('screenPunch'), stoppedMoment = move('stoppedMoment'), oneCut = move('oneCut'), shadows = move('shadows'), blackPull = move('blackPull'), everywhere = move('everywhere'), timeline = move('timeline'), everyTimeline = move('everyTimeline'), golden = move('golden'), madeOfPi = move('madeOfPi'), threeOneFour = move('threeOneFour'), goldenAngle = move('goldenAngle'), bendCity = move('bendCity'), smallWorld = move('smallWorld'), mirrors = move('mirrors'), door = move('door'), insideHood = move('insideHood'), neverArrives = move('neverArrives'), noGravity = move('noGravity'), rewind = move('rewind'), flat = move('flat'), swap = move('swap'), giant = move('giant'), domain = move('domain');
