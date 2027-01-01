import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { makeWardrobe, clothes } from './wardrobe.js';
import { makeModels } from './models.js';
import { makeProps } from './props.js';
import { painted } from './painted.js';
import { frameBudget, inColumn, spring, screenPose, windowPose } from './logic.js';
import { dissolve, makeRise } from './walk-in.js';
import { RIP, between, makeFloor, makeReel, makeWall, tallPhone } from './wall.js';
import { footfalls, makeTear } from './tear.js';
import { makeSpirit } from './spirit.js';
import { makeFlight } from './flight.js';
import { makeBots, makePart } from './bots.js';
import { makeKnight } from './knight.js';
import { ACTS, CUT, KINDS, OWN, WIND, lasts, makeTrail, own, reach } from './gestures.js';
import { HALF, RIPPED, hand as gripping, makeDoor, ready, story } from './rift-door.js';
import { makeNap } from './dog-bed.js';
import { IN_ROOM, makeRoomPowers } from './powers/room.js';

const TRAVEL = 10;
const DESTINATION = { photo: 1, 'on-set': -1, work: 2, computer: -2 };
const FOV = 34;
const DISTANCE = 5;
const BOT = 1.53;
// The first walk is one stride out of the dark, and a second and a half long.
const ENTRY = 1.12, ENTRY_TIME = 1.5;
/** How bright the wall plays his work behind each tab. It steps back where a panel or the crew has the floor, and where it
 *  is not named it is on standby. */
const PLAYS = { home: 1, work: 1, style: .85, moves: .85, contact: .7, crew: .6, build: .5 };
/** How far out of focus the wall is there. On Home and Work it is always sharp. */
const SOFT = { style: .8, moves: .8, contact: 1, crew: 1, build: 1 };
const PURPLE = [.69, .17, 1];
// Azimuth, camera rise and distance from the pair.
const SHOT_VIEW = {
    main: [0, .10, 5.15], close: [-.14, .20, 4.45], full: [.05, .17, 5.55],
    side: [-.90, .16, 5.35], back: [2.63, .19, 5.35],
};

/** `page` is the film that plays in the page until the room is open. See makeReel. */
export function createScene(canvas, reduce, walkIn, changed, page) {
    let renderer;
    try {
        renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
        return null;
    }
    renderer.setClearColor('#000000', 1);
    const world = new T.Scene();
    world.fog = new T.Fog('#000000', 6.2, 20);
    const camera = new T.PerspectiveCamera(FOV, 1, .08, 34);
    const white = new T.DirectionalLight('#fff1f6', 1.65);
    const rim = new T.DirectionalLight('#a447ff', 1.55);
    white.position.set(2, 4, 6);
    rim.position.set(-2, 3, -4);
    const fill = new T.HemisphereLight('#dbc9ef', '#35134f', 1.1);
    world.add(white, rim, fill);
    const models = makeModels(T, { paint: (map, options) => painted(T, renderer, map, options) });
    const props = makeProps(T);
    const reel = makeReel(T, { reduce, changed, page }), stageFloor = makeFloor(T, reel);
    // Out of focus behind people and words, sharp where the picture is what a visitor came for.
    const soft = { value: 0 }, focus = { value: 0, velocity: 0 }, optics = { copy: stageFloor.uniforms.copy, soft };
    const wall = makeWall(T, reel, optics), workWall = makeWall(T, reel, optics);
    const tear = makeTear(T, reel);
    world.add(wall.mesh, workWall.mesh, stageFloor.mesh, tear.mesh);
    const roomColor = { fill: new T.Color('#dbc9ef'), ground: new T.Color('#35134f') }, mixed = new T.Color();
    let gray = false;
    function setTheme(theme) {
        gray = theme === 'gray';
        renderer.setClearAlpha(gray ? 0 : 1);
        world.fog.color.set(gray ? '#a6a8af' : '#000000');
        white.color.set(gray ? '#f8f8ff' : '#fff1f6');
        roomColor.fill.set(gray ? '#eef0fa' : '#dbc9ef');
        roomColor.ground.set(gray ? '#696a76' : '#35134f');
        stageFloor.uniforms.gray.value = Number(gray);
        models.setTheme(gray);
        props.setTheme(gray);
        spirit.setTheme(gray);
        stage.work?.shrine?.setTheme(gray);
        stage.work?.toys?.setTheme(gray);
        stage.computer?.setTheme(gray);
        stage.photo?.setTheme(gray);
    }
    const cast = new T.Group();
    world.add(cast);

    const jamesSlot = new T.Group(), knightSlot = new T.Group(), dogSlot = new T.Group(), bedSlot = new T.Group();
    const channel = () => ({ value: 0, velocity: 0 });
    // Her bed is only in the front room, and only where there is floor to spare for it.
    const nap = makeNap(), bedShow = channel();
    let bed = null;
    // Three rigged shadowbots share one file. The third one only works Crew and Build.
    const shades = Array.from({ length: 3 }, () => ({
        root: new T.Group(), bot: null, yaw: channel(), look: channel(), nod: channel(), light: channel(), build: channel(), step: 0, from: null,
    }));
    const part = new T.Group();
    const crewSlots = [knightSlot, ...shades.map(({ root }) => root)];
    const floorMarks = crewSlots.map(() => props.blob());
    const crewRise = crewSlots.map((_, i) => makeRise(T, world, i ? 1.22 : .85, { value: walkIn ? 0 : 1 }));
    const fade = { value: walkIn ? 0 : 1 };
    const budget = frameBudget();
    let crewAt = null, castReady = false, opened = false, openFor = 0, lean = false, patrolTime = 0;
    let buildAt = null, welding = null, crewActor = -1, reactionAt = null;
    let gazeX = null, gazeY = null;
    const glance = { value: 0, velocity: 0 }, glancePitch = { value: 0, velocity: 0 };
    const parallaxX = { value: 0, velocity: 0 }, parallaxY = { value: 0, velocity: 0 };
    const floorScan = { value: -1 };
    const keyboard = props.keyboard();
    const faded = new WeakSet();
    function fadeCompany(group, reveal = fade, energy) {
        group.traverse(({ material }) => {
            if (!material || faded.has(material)) return;
            faded.add(material);
            dissolve(material, reveal, energy);
        });
    }
    function fadeCrew(group, index) {
        const { reveal, energy } = crewRise[index];
        fadeCompany(group, reveal, energy);
    }
    let walkPending = walkIn, walkingAt = null, arrivedAt = null, waited = 0;
    function skipWalk(finished = false) {
        if (!finished) walkingAt = null;
        if (!walkPending) return;
        walkPending = false;
        arrivedAt = lastT;
    }
    /* He is the visitor's to walk: along the wall in his own steps, with the dog at his heels. Everything is measured from
     * his mark, in the units of the room. */
    const hero = { x: 0, speed: 0, want: 0, to: null, step: 0, yaw: channel(), dog: channel(), dogYaw: { value: .96, velocity: 0 }, behind: false, trail: 1, low: -1, high: 1, held: 0, left: false, lands: 0, heard: false };
    const canWalk = () => tab === 'home' && !free && !walkPending && !reduce && !!current;
    /** Hold a direction, -1 to 1. Nought lets go. */
    function walk(direction) {
        // A key held while he is still stepping in counts from the moment he stands.
        hero.want = canWalk() || walkPending ? direction : 0;
        if (hero.want) hero.to = null;
        else hero.held = 0;
    }
    /** Send him to the place on the floor under the pointer. */
    function walkTo(x, y) {
        if (!canWalk() || !stageFloor.mesh.visible) return false;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        const { origin, direction } = ray.ray, t = (room.floor - origin.y) / direction.y;
        if (!(t > 0) || origin.z + direction.z * t < room.wall.z) return false;
        hero.to = T.MathUtils.clamp(origin.x + direction.x * t - room.mark, hero.low, hero.high);
        return true;
    }
    function moveHero(dt) {
        // On the other tabs he has a place of his own, so he walks back to his mark.
        const home = tab === 'home', goal = home ? hero.to : 0, left = goal === null ? 0 : goal - hero.x;
        const pace = 1.42 * jamesSlot.scale.x;
        if (hero.to !== null && Math.abs(left) < .02) hero.to = null;
        const aim = walkPending ? 0 : home && hero.want || T.MathUtils.clamp(left * 3.2, -1, 1);
        hero.speed += (aim * pace - hero.speed) * (1 - Math.exp(-dt * 10));
        if (Math.abs(hero.speed) < .004) hero.speed = 0;
        const was = hero.x;
        hero.x = T.MathUtils.clamp(hero.x + hero.speed * dt, hero.low, hero.high);
        const stepped = hero.step;
        hero.step += Math.abs(hero.x - was) / jamesSlot.scale.x;
        const moving = Math.min(1, Math.abs(hero.x - was) / Math.max(dt, .001) / pace);
        // Which way he goes when a foot comes down. The room tears there.
        hero.lands = moving > .3 && footfalls(stepped, hero.step) ? Math.sign(hero.speed) : 0;
        // Kept walking at the right-hand edge: he leaves the picture and the work opens.
        hero.held = home && hero.want > 0 && hero.x >= hero.high ? hero.held + dt : 0;
        if (hero.held > .22) { hero.left = true; hero.held = 0; hero.want = 0; }
        const turned = spring(hero.yaw, moving > .12 ? Math.sign(hero.speed) * 1.02 : 0, dt, 9);
        // The dog comes after him: on his left while he goes right, and back on its own side once he is home.
        if (hero.speed > .3) hero.behind = true;
        else if (hero.speed < -.3 || Math.abs(hero.x) < .1) hero.behind = false;
        const from = hero.dog.value, trot = spring(hero.dog, hero.x - (hero.behind ? hero.trail : 0), dt, 3.4), run = (trot - from) / Math.max(dt, .001);
        const going = Math.abs(run) > .09;
        spring(hero.dogYaw, nap.place.heading ?? (going ? (run > 0 ? 1.50 : -1.50) : .96), dt, nap.asleep ? 5 : 8);
        return { moving, turned };
    }
    /* The wall changes because he opens it. When the next film is here the wall asks for his hand, waits for the cut, and tears
     * from where his fingers are. Where he has no hand free, or is not in the room, it opens by itself. */
    const act = { kind: KINDS[0], wind: 0, from: -Infinity, cut: Infinity, count: 0, hold: 0, asked: false, was: null, last: null }, fingers = new T.Vector3();
    let trail = null, torn = 1;
    // Hood, zip and what he does with them.
    const wardrobe = makeWardrobe();
    let powers = null;
    const handFree = () => !!current?.reach && pose === 'stand' && fromPose === 'stand' && !free && !reduce && !walkPending && !move && !doing && !powers?.on && !hero.speed && !wardrobe.busy;
    const canOpen = () => handFree() && (tab === 'home' || tab === 'contact') && jamesSlot.visible && cast.visible && wall.mesh.visible;
    reel.hand = {
        get takes() { return canOpen() ? WIND.slow + CUT * .35 : 0; },
        lead(touched) {
            act.asked = canOpen();
            if (!act.asked) return 0;
            const wind = touched ? WIND.quick : WIND.slow;
            // On Contact PiKnight stands where the cut down would end, so there he cuts up.
            Object.assign(act, { kind: tab === 'contact' ? 'up' : KINDS[act.count++ % KINDS.length], wind, from: lastT, cut: lastT + wind, hold: 1, was: act.last });
            // Somebody who picks a piece sees it open under the pointer at once, and his hand comes after it.
            return touched ? 0 : wind + CUT * .35;
        },
        aim() {
            if (!act.asked) return null;
            const { slant, far: { at, palm } } = ACTS[act.kind];
            ray.ray.origin.copy(camera.position);
            ray.ray.direction.copy(current.man.localToWorld(fingers.set(...at.map((value, i) => value + palm[i] * .10)))).sub(camera.position).normalize();
            // He stands beside it: his fingers take hold of its edge.
            const [u, v] = wall.hit(ray.ray) ?? [.012, .5];
            return { from: [Math.max(.012, u), v], slant: slant + (Math.random() - .5) * .08 };
        },
    };
    /* His own acts: he is asked for one on Moves, and on Home he does one when he has stood still for a while. */
    let doing = null, bored = 21;
    function ownAct(time, dt) {
        if (!doing && tab === 'home' && handFree() && !(time - act.from < lasts(act.wind)) && !budget.low) {
            bored -= dt;
            if (bored < 0) { bored = 34 + 16 * Math.random(); doing = { name: act.count % 2 || wardrobe.at ? 'palm' : 'hood', from: time, sparked: false, hold: 1 }; }
        }
        if (!doing || time < doing.from) return null;
        const t = time - doing.from, cutting = doing.name === 'cut', ends = cutting ? lasts(WIND.slow) : OWN[doing.name].ends;
        // Called away in the middle of it, he lets the hand sink; it never snaps back.
        if (hero.speed || free || pose !== 'stand' || move) doing.hold -= dt / .16;
        if (t >= ends || doing.hold <= 0) { doing = null; return null; }
        const now = cutting ? reach(t, 'up', WIND.slow) : own(doing.name, t);
        // The air opens where his hand is.
        if (!doing.sparked && doing.hold === 1 && t >= (cutting ? WIND.slow + CUT * .6 : OWN[doing.name].spark ?? Infinity)) {
            doing.sparked = hero.heard = true;
            const k = jamesSlot.scale.x, { x, y, z } = current.man.localToWorld(fingers.set(...(cutting ? ACTS.up.over : now.at)));
            if (cutting) tear.stand({ at: [x - .02 * k, y - .50 * k, z - .66 * k], tall: 1.56, wide: .58, lean: -.52, life: 1.25, size: k, time, chips: 12 });
            else tear.stand({ at: [x + .02 * k, y + .055 * k, z + .05 * k], tall: .52, wide: .26, life: 1.32, size: k, time });
        }
        return doing.hold < 1 ? { ...now, strength: now.strength * doing.hold, out: now.out && doing.hold > .3 } : now;
    }
    /** What his left hand is doing at this moment, or null for nothing. */
    function handAct(time, dt) {
        const t = time - act.from;
        if (!handFree()) act.hold = Math.max(0, act.hold - dt / .14);
        if (!(t < lasts(act.wind)) || !act.hold) { act.from = -Infinity; return act.last = null; }
        let now = reach(t, act.kind, act.wind);
        // Asked again before he was done: he goes on from where his hand is.
        if (act.was && t < .16) {
            const k = T.MathUtils.smoothstep(t, 0, .16), { was } = act, to = now;
            now = Object.fromEntries(Object.keys(to).map((key) => [key, Array.isArray(to[key]) ? to[key].map((value, i) => was[key][i] + (value - was[key][i]) * k) : key === 'out' ? true : was[key] + (to[key] - was[key]) * k]));
        }
        act.last = now;
        return { ...now, strength: now.strength * act.hold, out: now.out && act.hold > .3 };
    }
    const contact = props.blob(floorScan), dogContact = props.blob();
    const knightDesk = new T.Group();
    cast.add(jamesSlot, knightSlot, dogSlot, bedSlot, contact, dogContact);
    const spirit = makeSpirit(T);
    world.add(spirit.object);
    const flight = makeFlight(T);
    const spots = { perch: new T.Vector3(), james: new T.Vector3(), knight: new T.Vector3(), dog: new T.Vector3(), bot: new T.Vector3() };
    const pointed = new T.Vector3();
    let guideSpot = null, spiritShown = false, summoned = false, homeLight = 0;
    const spiritTarget = new T.Vector3(), crewAnchor = new T.Object3D(), buildCenter = new T.Vector3();
    let cinemaOn = false, spiritSize = .5;
    const cinemaBlend = { value: 0, velocity: 0 };
    fadeCrew(keyboard.root, 0);
    fadeCompany(dogContact);
    world.add(...shades.map(({ root }) => root), ...floorMarks);
    knightSlot.add(knightDesk);
    knightDesk.add(keyboard.root);
    keyboard.root.position.set(.002, .335, .215);
    keyboard.root.rotation.x = .09;
    const ray = new T.Raycaster(), cursor = new T.Vector2(), dogHit = new T.Box3();
    const jamesBounds = new T.Box3(new T.Vector3(-.30, .02, -.26), new T.Vector3(.30, 1.72, .26));
    const jamesHit = new T.Box3(), marker = new T.Vector3();
    const canTapJames = () => !!current && cast.visible && jamesSlot.visible && !walkPending && Math.abs(travel.value) < .13;
    function hitJames(x, y) {
        if (!canTapJames()) return false;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        return ray.ray.intersectsBox(jamesHit.copy(jamesBounds).applyMatrix4(jamesSlot.matrixWorld));
    }
    /** Pulled by a pointer, `by` screen pixels down. A step is a third of a head on the screen, and never less than a thumb. */
    function pullHood(by) {
        if (!current || powers?.on) return;
        const tall = jamesSlot.scale.x * .52 / (2 * (camera.position.z - jamesSlot.position.z) * Math.tan(T.MathUtils.degToRad(FOV / 2))) * height;
        wardrobe.pull(by / Math.max(54, tall * .42));
    }
    function jamesMarker(y) {
        if (!canTapJames()) return null;
        marker.set(0, y, .24);
        jamesSlot.localToWorld(marker).project(camera);
        return { x: width * (.5 + marker.x * .5), y: height * (.5 - marker.y * .5) };
    }

    // Only materialize the slit while the visitor is exploring the dark left wing.
    let rift;
    const riftPlane = new T.Plane(new T.Vector3(0, 0, 1));
    const riftHit = new T.Vector3();
    function placeRift(time, viewX) {
        if (!rift && !free) return;
        if (!rift) {
            const material = new T.ShaderMaterial({
                transparent: true, depthWrite: false,
                uniforms: { clock: { value: 0 } },
                vertexShader: `
                    varying vec2 slit;
                    void main() {
                        slit = uv * 2. - 1.;
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
                    }`,
                fragmentShader: `
                    uniform float clock;
                    varying vec2 slit;
                    void main() {
                        float y = slit.y;
                        float x = abs(slit.x - .26 * sin(y * 7. + clock * .8) - .14 * y);
                        float edge = 1. - smoothstep(.28, 1., abs(y));
                        float core = exp(-x * 37.) * edge;
                        float glow = exp(-x * 5.) * edge;
                        gl_FragColor = vec4(.47, .20, .89, core * .66 + glow * .13);
                    }`,
            });
            rift = new T.Mesh(new T.PlaneGeometry(.40, .87), material);
            world.add(rift);
        }
        at(rift, phone ? .17 : .19, .55, -.75, phone ? .68 : .94);
        rift.position.x -= TRAVEL;
        rift.visible = free && !hasDoor() && Math.abs(viewX + TRAVEL) < 4;
        rift.material.uniforms.clock.value = reduce ? 0 : time;
    }
    /* The way into Passion's world: a crack of light in the front room. It shows in Free look, and once in a while it flickers for
     * whoever just stands there. A phone keeps the slit out in the dark, and so does everybody who asked for less motion. */
    const door = makeDoor(T, () => new T.TextureLoader().loadAsync('/assets/gate/rooftop.webp').then((map) => Object.assign(map, { colorSpace: T.NoColorSpace })));
    world.add(door.mesh);
    const passage = { phase: 'shut', from: 0, k: 1, blink: 26, hover: false, broke: false, lift: 0, done: null, now: null, show: channel(), near: channel(), view: channel(), spot: new T.Vector3() };
    const eye = new T.Vector3(), beyond = new T.Vector3(), aimed = new T.Vector3();
    const hasDoor = () => !phone && !reduce && !budget.low && !!current?.reach;
    const REACH = .40;
    /** Somebody touched the crack: he goes and opens it, and `done` is called when the camera is through. */
    function openDoor(done) {
        if (!hasDoor() || !free || tab !== 'home' || passage.phase !== 'shut') return false;
        door.fetch();
        move = null;
        setPose('stand');
        hero.want = 0;
        hero.to = T.MathUtils.clamp(passage.spot.x - REACH * passage.k - room.mark, hero.low, hero.high);
        Object.assign(passage, { phase: 'called', from: lastT, done, broke: false });
        return true;
    }
    function shutDoor() {
        if (passage.phase === 'shut') return;
        Object.assign(passage, { phase: 'shut', done: null, now: null });
        hero.to = 0;
    }
    function runDoor(time, dt, step, viewX) {
        const here = hasDoor() && tab === 'home' && Math.abs(viewX) < TRAVEL * .6;
        if (!here) {
            shutDoor();
            passage.lift = passage.show.value = passage.view.value = 0;
            door.mesh.visible = false;
            return;
        }
        const k = passage.k = jamesSlot.scale.x, { spot } = passage;
        spot.set(.283 * spanAt(.02) * camera.aspect, room.floor, .02);
        // Nobody asked for it, and there it is for half a second.
        if (free || passage.phase !== 'shut') { passage.blink = 40; door.fetch(); }
        else if ((passage.blink -= dt) < -.55) passage.blink = 48;
        if (passage.phase === 'called' && (hero.to === null && !hero.speed || time - passage.from > 6)) Object.assign(passage, { phase: 'opens', from: time });
        const now = passage.now = passage.phase === 'opens' || passage.phase === 'through' ? story(time - passage.from) : null;
        if (now && !passage.broke && time - passage.from >= RIPPED) {
            passage.broke = hero.heard = true;
            tear.shatter({ x: spot.x, y: spot.y, z: spot.z, size: k, time });
            knight?.startle();
        }
        const show = step(passage.show, free || passage.phase !== 'shut' ? 1 : passage.blink < 0 ? .7 : 0, passage.blink < 0 ? 26 : 5);
        step(passage.view, Number(passage.phase !== 'shut'), 3.4);
        door.place(spot.x, spot.y + (HALF - .06) * k, spot.z, k);
        door.set({ show, gape: now?.gape, flash: now?.flash, through: now?.through, near: step(passage.near, Number(passage.hover || passage.phase === 'called'), 7), time, width: renderer.domElement.width, height: renderer.domElement.height });
        if (now?.over && passage.phase === 'opens') {
            const { done } = passage;
            Object.assign(passage, { phase: 'through', done: null });
            done?.();
        }
    }
    /** The light it throws on the floor, for the mirror in it. */
    const ripping = () => passage.phase !== 'shut';
    const doorLight = () => {
        const { spot, k, show: { value: on }, now } = passage, wide = now?.gape ?? 0;
        return on > .02 ? [[spot.x + .27 * k * wide, spot.z, (.05 + .50 * wide) * k, 2.3 * k, .72, .34, .92, on * (.30 + .60 * Math.max(wide, now?.flash ?? 0))]] : [];
    };
    /** His left hand on the way to the crack, in it, and pulling. `yaw` is how he stands turned. */
    function doorHand(time, dt, yaw) {
        const { phase, spot, k } = passage;
        passage.lift = T.MathUtils.clamp(passage.lift + (phase === 'called' ? dt / .45 : phase === 'shut' ? -dt / .30 : 0), 0, 1);
        if (phase !== 'opens' && phase !== 'through') return passage.lift > 0 ? ready(T.MathUtils.smoothstep(passage.lift, 0, 1)) : null;
        // Where that is from where he stands, turned as he is.
        aimed.set(spot.x - .01 * k, spot.y + 1.23 * k, spot.z + .05 * k).sub(jamesSlot.position).divideScalar(k).applyAxisAngle(world.up, -yaw);
        return gripping(time - passage.from, aimed.toArray());
    }
    function hitRift(x, y) {
        if (hasDoor()) {
            passage.hover = false;
            if (!free || tab !== 'home' || passage.phase !== 'shut' || passage.show.value < .3) return false;
            cursor.set(2 * x / width - 1, 1 - 2 * y / height);
            ray.setFromCamera(cursor, camera);
            riftPlane.constant = -passage.spot.z;
            if (!ray.ray.intersectPlane(riftPlane, riftHit)) return false;
            const up = (riftHit.y - passage.spot.y) / passage.k;
            return passage.hover = Math.abs(riftHit.x - passage.spot.x) < .24 * passage.k && up > -.1 && up < 2 * HALF;
        }
        if (!rift?.visible) return false;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        riftPlane.constant = -rift.position.z;
        if (!ray.ray.intersectPlane(riftPlane, riftHit)) return false;
        return Math.abs(riftHit.x - rift.position.x) < .26 * rift.scale.x &&
            Math.abs(riftHit.y - rift.position.y) < .49 * rift.scale.y;
    }

    const throneBounds = new T.Box3(), screen = new T.Vector3();
    const propBounds = new T.Box3();
    function hitStageProp(x, y) {
        const visible = cast.visible ? [knightSlot, ...shades.map(({ root }) => root), stage.build?.root] : [];
        if (stage.throne?.visible) visible.push(stage.throne);
        if (stage.photo?.root.visible) visible.push(...stage.photo.subjects);
        if (stage.work?.root.visible) visible.push(stage.work.plaque);
        if (stage.computer?.root.visible) visible.push(stage.computer.figure.man);
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        return visible.some((object) => object?.visible && ray.ray.intersectsBox(propBounds.setFromObject(object)));
    }
    function crewMarkers() {
        if (tab !== 'crew' || free || crewAt === null || !cast.visible) return [];
        return floorMarks.map((floor, i) => {
            if (!reduce && lastT - crewAt < i * .25 + .62) return null;
            screen.copy(floor.position);
            screen.y -= .08;
            screen.z += .14;
            screen.project(camera);
            // A name near the edge of a phone stays fully on it.
            const x = width * (.5 + screen.x * .5);
            return { x: phone ? T.MathUtils.clamp(x, 36, width - 40) : x, y: height * (.5 - screen.y * .5) };
        }).concat([(() => {
            if (!reduce && lastT - crewAt < 4 * .25 + .62) return null;
            spirit.labelPoint(screen).project(camera);
            return { x: width * (.5 + screen.x * .5), y: height * (.5 - screen.y * .5) };
        })()]);
    }
    function cinema(on) { cinemaOn = !!on; }
    // The world point under a screen position, on a plane in front of the cast.
    function onPlane(x, y, z, out) {
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        const { origin, direction } = ray.ray;
        return out.copy(direction).multiplyScalar((z - origin.z) / direction.z).add(origin);
    }
    const rogue = {
        // Fly to a screen position and look it over. Used for hovered buttons, taps and the tour.
        visit(x, y, options = {}) {
            if (!spiritShown || reduce) return;
            flight.want(onPlane(x, y, .55, pointed), { time: lastT, size: (phone ? .22 : .30), ...options });
        },
        // The tour keeps him at a spot given as a fraction of the screen.
        hold(spot) { guideSpot = spot; flight.release(); },
        call(on) { summoned = on; },
        hit(x, y) {
            const at = rogue.marker();
            return !!at && Math.hypot(x - at.x, y - at.y) < Math.max(26, at.r * 1.25);
        },
        poke() { spirit.twirl(); },
        marker() {
            if (!spiritShown) return null;
            screen.copy(spirit.position);
            const away = camera.position.z - screen.z;
            screen.project(camera);
            return { x: width * (.5 + screen.x * .5), y: height * (.5 - screen.y * .5),
                r: spirit.radius() / (2 * away * Math.tan(T.MathUtils.degToRad(FOV / 2))) * height };
        },
    };
    function throneMarker() {
        if (!stage.throne?.visible || !free) return null;
        screen.set(0, .24, .42);
        stage.throne.localToWorld(screen).project(camera);
        if (Math.abs(screen.x) > .77 || Math.abs(screen.y) > .9) return null;
        return { x: width * (.5 + screen.x * .5), y: height * (.5 - screen.y * .5) };
    }
    function inspirationMarker() {
        if (!stage.throne?.visible || tab !== 'on-set' || free || Math.abs(travel.value + 1) > .05) return null;
        const planeZ = -.75;
        const span = 2 * (DISTANCE - planeZ) * Math.tan(T.MathUtils.degToRad(FOV / 2));
        screen.set(-TRAVEL + (phone ? .337 : column ? -.165 : -.293) * span * camera.aspect, (phone ? -.18 : .018) * span, planeZ);
        screen.project(camera);
        return { x: width * (.5 + screen.x * .5), y: height * (.5 - screen.y * .5) };
    }
    function hitThrone(x, y) {
        if (!throneMarker()) return false;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        return ray.ray.intersectsBox(throneBounds.setFromObject(stage.throne));
    }

    let width = 1, height = 1, phone = false, column = false;
    const spanAt = (z) => 2 * (DISTANCE - z) * Math.tan(T.MathUtils.degToRad(FOV / 2));
    // The front room for this window: the floor everybody stands on, the wall behind them, and how far the picture is raised.
    const room = { floor: -1.06, lift: .039, size: 1, mark: 0, wall: { x: 0, y: -1.06, z: -2.35, w: 5.1, h: 2.76, r: 7.5, foot: .1 } };
    const LIFTED = new Set(['home', 'contact', 'style', 'moves']);
    const lift = { value: 1, velocity: 0 }, burn = { value: walkIn ? 0 : 1, velocity: 0 }, standby = { value: 0, velocity: 0 }, glow = { value: 1, velocity: 0 };
    let homeLift = 0;
    // A phone: everything on the floor is as large as the space between his name and the words under him, in page pixels.
    const band = { top: 94, bottom: 486, least: .56, clear: true }, size = { value: 1, velocity: 0 }, rise = { value: .256, velocity: 0 };
    /* On Home nobody stands in the picture. It hangs beside him and over everybody else, on a dark base that carries its label. On
     * every other tab it is the backdrop again and fills the room behind them. `clear` is how far it is between the two, 0 to 1. */
    const clear = { value: 1, velocity: 0 }, HE = 1.62 * .47, OVER = .012;
    const clears = () => tab === 'home' && (!phone || band.clear);
    const shapeOf = () => (tallPhone(width, height) ? 3 / 4 : 9 / 16);
    // How tall the picture is on a phone's Home, in page pixels: a little less than its whole shape, so they can stand larger, and on a short phone as much as leaves them room.
    const pictureTall = () => Math.min(width * (Math.min(.64, shapeOf())), Math.max(width * .42, band.bottom - band.top - 112));
    function bandFit() {
        const feet = .968 / spanAt(.238), head = .511 / spanAt(-1.349);
        if (clears()) {
            // The picture has its whole shape, and they are as large as what is left under it.
            const fits = T.MathUtils.clamp(((band.bottom - band.top - pictureTall()) / height - OVER) * spanAt(.238) / HE, .42, .92);
            return { size: fits, lift: .5 + feet * fits - band.bottom / height };
        }
        const most = (band.bottom - band.top) / height / (feet + head), fits = T.MathUtils.clamp(most, band.least, 1.15);
        // With very little space he keeps his head clear and the words cover his shoes.
        return { size: fits, lift: most < fits ? .5 - head * fits - band.top / height : .5 + feet * fits - band.bottom / height };
    }
    function fitStage() {
        if (phone) {
            // Edge to edge, as tall as the film's own shape asks for, and so far back that its upper edge stays under his name.
            const k = size.value, r = 5.08, shape = shapeOf(), c = clear.value;
            let foot = .079 * k;
            const tan = Math.tan(T.MathUtils.degToRad(FOV / 2)), top = .5 - rise.value - band.top / height, low = .968 * k - foot;
            let z = -1.349, w = 1;
            for (let i = 0; i < 8; i++) {
                let bend = .2;
                for (let j = 0; j < 4; j++) bend = Math.asin(Math.min(.6, 1.01 * (DISTANCE - z - r * (1 - Math.cos(bend))) * tan * camera.aspect / r));
                w = 2 * bend * r;
                z = T.MathUtils.clamp(DISTANCE - low / (w * shape / spanAt(z) - top) / (2 * tan), -6.4, -1.2);
            }
            let h = top * spanAt(z) + low;
            if (c > .001) {
                const lerp = T.MathUtils.lerp, edge = OVER - (.968 - HE) * k / spanAt(.238), back = lerp(z, -2.35, c);
                foot = lerp(foot / spanAt(z), .968 * k / spanAt(back) + edge, c) * spanAt(back);
                h = lerp(h / spanAt(z), top - edge, c) * spanAt(back);
                z = back;
                let bend = .2;
                for (let j = 0; j < 6; j++) bend = Math.asin(Math.min(.6, 1.01 * (DISTANCE - z - r * (1 - Math.cos(bend))) * tan * camera.aspect / r));
                w = 2 * bend * r;
            }
            Object.assign(room, { floor: -.968 * k, lift: rise.value, size: k });
            Object.assign(room.wall, { x: 0, y: room.floor, z, w, h, r, foot });
        } else {
            const z = -2.35;
            // From just right of the words to just short of the edge of the screen, and never wider than its picture can
            // fill. Its two edges stand nearer than its middle, so where they land is worked out from the curve.
            const c = clear.value, foot = T.MathUtils.lerp(.1, .435, c), widest = T.MathUtils.lerp(5.95, 5.2, c);
            const r = 7.5, left = T.MathUtils.lerp(.264, .392, c), right = .988, tan = Math.tan(T.MathUtils.degToRad(FOV / 2)) * camera.aspect;
            let bend = .34, half = 1;
            for (let i = 0; i < 6; i++) {
                half = (DISTANCE - z - r * (1 - Math.cos(bend))) * tan;
                bend = Math.min(widest / 2 / r, Math.asin(Math.min(.6, (right - left) * half / r)));
            }
            Object.assign(room, { floor: -1.06, lift: .039, size: 1 });
            Object.assign(room.wall, { x: (2 * left - 1) * half + r * Math.sin(bend), y: -1.06, z, w: 2 * bend * r, h: 2.755 - foot, r, foot });
        }
        wall.lit.value = phone ? clear.value : 0;
        wall.set(room.wall);
        tear.setWall(room.wall);
        reel.size(phone && tallPhone(width, height));
        room.clear = clear.value;
        const front = spanAt(frames.home[0][2]) * camera.aspect;
        room.mark = ((phone ? .178 : .318) - .5) * front;
        hero.trail = (phone ? .54 : .235) * front;
        hero.low = (phone ? -.05 : -.012) * front;
        hero.high = (phone ? .58 : .62) * front;
        hero.x = T.MathUtils.clamp(hero.x, hero.low, hero.high);
    }
    const at = (slot, x, y, z = 0, scale = 1) => {
        const span = 2 * (DISTANCE - z) * Math.tan(T.MathUtils.degToRad(FOV / 2));
        slot.position.set((x - .5) * span * camera.aspect, (.5 - y) * span, z);
        slot.scale.setScalar(scale);
    };
    const frames = {
        // [across, null = on the floor of the front room, nearer or further, size]
        home: [[.318, null, .10, 1.02], [.934, null, .52, .585], [.452, null, .36, .88]],
        talk: [[.413, null, 0], [.548, null, -.30], [.318, null, .16]],
        build: [[.528, .854, 0, .94], [.58, .744, -.1, .98], [.368, .854, 0, .86]],
    };
    const slots = [jamesSlot, knightSlot, dogSlot];
    const stage = { photo: null, throne: null, build: null, work: null, computer: null };
    const travel = { value: 0, velocity: 0 };
    const photoBlend = { value: 0, velocity: 0 };
    const computerBlend = { value: 0, velocity: 0 };
    // Where the page wants the picture on the Work tab, in its own pixels. Null while it shows no picture.
    let hole = null;
    // From the front room to Work and back the wall comes along, so the film on it never leaves the screen.
    const glide = { on: false, home: 'home', lift: { value: 1, velocity: 0 } };
    const gliding = () => glide.on && !!hole;
    const glassFade = { value: 1, velocity: 0 }, glassCorner = new T.Vector3();
    let diving = false, screenOn = false, watching = false;
    // Which picture is open on the Work wall. Nin brings the ninja out in his real body.
    let featured = null;
    const shrineBox = new T.Box3(), shrinePoint = new T.Vector3();
    const roomOffset = new T.Vector3();
    let safeTop = 0;
    function fitRooms() {
        const place = (mesh, x, y, w, h, z) => {
            const unit = spanAt(z) / height;
            mesh.position.set((x - width / 2) * unit, (height / 2 - y) * unit, z);
            mesh.scale.set(w * unit, h * unit, 1);
        };
        if (hole) {
            // Its two upright edges sit exactly on the page's, and it curves away between them.
            const near = -1.5, unit = spanAt(near) / height, r = 13, wide = hole.width * unit, half = Math.asin(Math.min(.9, wide / 2 / r));
            const foot = 10 * unit, bottom = (height / 2 - hole.top - hole.height) * unit - foot;
            workWall.set({ x: TRAVEL * DESTINATION.work + (hole.left + hole.width / 2 - width / 2) * unit, y: bottom,
                z: near - r * (1 - Math.cos(half)), w: 2 * half * r, h: hole.height * unit, r, foot });
            stage.work?.fit(place, phone, hole);
        }
        if (stage.computer) {
            const from = windowPose('computer', width, height, safeTop), to = screenPose(width, height, safeTop);
            stage.computer.fit(place, width, height, phone, from.map((value, i) => value + (to[i] - value) * computerBlend.value), computerBlend.value);
        }
    }
    function screenOffset(id) {
        // Work's words need not wait for the camera: the wall is there with them. Nor does a phone's list of pieces.
        if ((id !== 'work' && id !== 'computer') || (id === 'work' && (glide.on || !hole))) return 0;
        roomOffset.set(TRAVEL * DESTINATION[id], 0, -.31).project(camera);
        return width * roomOffset.x / 2;
    }
    function hitComputer(x, y) {
        if (free || tab !== 'computer' || !stage.computer?.root.visible) return false;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        return ray.intersectObject(stage.computer.chassis, false).length > 0;
    }
    const turns = { value: 0, velocity: 0 };
    const orbitX = { value: 0, velocity: 0 }, orbitY = { value: 0, velocity: 0 };
    const orbit = [0, 0];
    const castBlend = slots.map(() => Array.from({ length: 4 }, () => ({ value: 0, velocity: 0 })));
    const angles = SHOT_VIEW.main.map((value) => ({ value, velocity: 0 }));
    const photoTarget = new T.Vector3(), photoCamera = new T.Vector3(), target = new T.Vector3();
    let placed = false, viewPlaced = false;
    let free = false, tab = 'home', photoShot = 'main';
    let knight, current, dog, seatedJames, throneRise, throneAt, move, styleChair;
    const typing = { value: 1, velocity: 0 }, knightYaw = channel();
    let pose = 'stand', fromPose = pose, poseAt = 0, lastT = 0, photoOffset = 0;
    const cache = new Map();

    function once(key, build) {
        if (!cache.has(key)) cache.set(key, build().catch((error) => {
            cache.delete(key);
            throw error;
        }));
        return cache.get(key);
    }

    // He stands at the corner of the monitor with his back half to you, reading along.
    function watchScreen(time, dt) {
        const open = computerBlend.value;
        knightSlot.visible = !!knight;
        if (phone) at(knightSlot, .77, .90, .1, .40);
        // He gets smaller as the screen opens: he watches from under its edge and never stands over what is on it.
        else at(knightSlot, .925 - .705 * open, .865 + .125 * open, .12, .74 - .22 * open);
        keyboard.root.visible = false;
        if (!knight) return;
        knight.begin();
        if (!reduce) knight.stand(time, 1.1, .8);
        for (const [side, sign] of [['Left', 1], ['Right', -1]]) knight.turn(`${side}Arm`, 0, 0, sign * .04);
        // Now and then he checks on you over his shoulder.
        const glance = reduce ? 0 : ramp(Math.sin(time * .42), .86, .97);
        // Crossing over, he turns into his walk and takes real steps. Standing, he faces the screen.
        const going = reduce || phone ? 0 : T.MathUtils.clamp(Math.abs(computerBlend.velocity) * .6, 0, 1);
        if (going > .02) knight.walk(open * 2.5, going);
        const facing = T.MathUtils.lerp(-1.15, 2.55, open);
        knight.root.rotation.y = T.MathUtils.lerp(facing, diving ? -Math.PI / 2 : Math.PI / 2, going);
        knight.look((open ? -.12 : -.2) + glance * (open > .5 ? -.75 : .7), -.10 * open + glance * .06, reduce ? 0 : Math.sin(time * .9) * .025);
        knight.update(dt, { time, reduce, body: false });
    }

    function fitSlots(dt) {
        const home = tab === 'home', frame = frames[tab] ?? frames.talk;
        for (let i = 0; i < slots.length; i++) {
            let [x, y, z, scale = 1] = frame[i];
            // His keyboard ends where the picture ends, on a narrow window too.
            if (home && i === 1) x = .986 - .083 / camera.aspect;
            if (phone) {
                // Three small figures at the foot of the wall: the picture behind them is what a visitor came for.
                if (home) {
                    // The dog and pi.exe are as large as the room beside the credit allows: on a short phone it comes down to them.
                    const near = T.MathUtils.smoothstep(room.size, .52, .78), [small, large] = [[[.178, .238, .47], [.178, .238, .47]], [[.872, -.08, .38], [.80, .12, .46]], [[.47, .413, .36], [.49, .413, .56]]][i];
                    [x, z, scale] = small.map((from, j) => T.MathUtils.lerp(from, large[j], near));
                }
                else {
                    x = [.42, .74, .198][i];
                    y = LIFTED.has(tab) ? null : [.853, .812, .869][i];
                    scale *= [.53, .55, .57][i];
                }
                if (LIFTED.has(tab)) scale *= room.size;
                if (tab === 'build') {
                    x = [.67, .86, .49][i];
                    scale *= .72;
                }
            } else if (column && !home) {
                // The words have the left, so everybody stands in the middle of the wall.
                x = .625 + (x - .425) * Math.min(1.1, 1.6 / camera.aspect);
            } else if (!home) {
                // Pull the crew together when the viewport is wide enough to create extra black margins.
                x = .5 + (x - .5) * Math.min(1.16, 1.6 / camera.aspect);
                // A phone held sideways: the ways to reach him take the right, and all of them stand left of that.
                if (tab === 'contact' && height < 500) x = [.2, .305, .1][i];
            }
            y ??= .5 - room.floor / spanAt(z);
            const p = [x, y, z, scale].map((target, j) => {
                const motion = castBlend[i][j];
                if (!placed || reduce) {
                    motion.value = target;
                    motion.velocity = 0;
                    return target;
                }
                return spring(motion, target, dt, 10);
            });
            at(slots[i], ...p);
        }
        placed = true;
        // Where they stand on Home is their mark. From there he is walked, and the dog keeps to him.
        jamesSlot.position.x += hero.x;
        dogSlot.position.x += hero.dog.value;
        if (bed) {
            const k = dogSlot.scale.x, back = -.47;
            at(bedSlot, .628, .5 - room.floor / spanAt(back), back, frames.home[2][3]);
            const { x, y, z } = bedSlot.position, roomy = !phone && camera.aspect > 1.24, may = canWalk() && roomy && !budget.low && !hero.speed && hero.to === null && !hero.want && Math.abs(hero.dog.value) < .06;
            const place = nap.update(reduce ? 0 : dt, { may, from: dogSlot.position, to: { x: x + .11 * k, z: z + .03 * k, yaw: 1.22 }, k });
            if (nap.away) dogSlot.position.set(place.x, T.MathUtils.lerp(dogSlot.position.y, y, 1 - (1 - place.up) ** 2) + place.up * .10 * k, place.z);
            const shown = Number(home && roomy && !walkPending);
            bedSlot.visible = (reduce ? bedShow.value = shown : spring(bedShow, shown, dt, 6)) > .01;
            // It grows out of the floor. Drawn in tiles it was a cloud of black dots for a second.
            bedSlot.scale.multiplyScalar(Math.max(.01, bedShow.value));
        }
        contact.position.copy(jamesSlot.position);
        contact.position.z += .13;
        contact.position.y -= .008;
        const share = LIFTED.has(tab) ? room.size * (home ? .84 : 1) : 1;
        contact.scale.set(phone ? .79 * share : 1.16, phone ? .82 * share : 1.22, 1);
        dogContact.position.copy(dogSlot.position);
        dogContact.position.x -= phone ? .016 : .055;
        dogContact.position.z -= .02;
        dogContact.position.y -= .009;
        dogContact.scale.set(phone ? .43 * share : .67, phone ? .64 * share : .95, 1);

        if (stage.build) at(stage.build.root, phone ? .31 : column ? .50 : .30, phone ? .817 : .789, -.22, phone ? .41 : .87);
        if (stage.throne) at(stage.throne, phone ? .5 : column ? .63 : .415, phone ? .872 : .827, 0, phone ? .48 : .97);
        if (stage.throne) stage.throne.position.x -= TRAVEL;
        if (stage.photo) {
            const photoScale = phone ? Math.min(.66, camera.aspect * 1.46) : 1.2;
            at(stage.photo.root, phone ? .5 : column ? .62 : .39, phone ? .871 : .865, 0, photoScale);
            stage.photo.root.position.x += TRAVEL;
        }
    }

    function resize(w, h, top = 0) {
        width = w;
        safeTop = top;
        height = h;
        phone = w <= 760 || w / h < .8;
        column = inColumn('home', w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        // Full-resolution HUD text is DOM, so keep GPU fill bounded on large Retina displays.
        const pixelBudget = lean ? 1_500_000 : 2_600_000;
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(pixelBudget / (w * h)))));
        renderer.setSize(w, h, false);
        camera.clearViewOffset();
        photoOffset = 0;
        placed = viewPlaced = false;
        fitStage();
        fitRooms();
    }

    const load = Promise.allSettled([
        models.james('james-j5', 1.62, true, true).then((figure) => {
            current = figure;
            figure.reveal.value = walkPending ? 0 : 1;
            jamesSlot.add(figure.man);
            trail = makeTrail(T, figure.man);
            powers = makeRoomPowers(T, figure, jamesSlot, camera);
        }),
        models.optional('/assets/gate/piknight.glb').then((gl) => {
            if (!gl) return;
            knight = makeKnight(T, gl.scene, 1.10, models.style);
            fadeCrew(knight.root, 0);
            knightDesk.add(knight.root);
        }),
        models.dog().then((figure) => {
            fadeCompany(figure.group);
            dog = figure;
            dogSlot.add(dog.group);
        }),
        models.optional('/assets/gate/shadowbot-rig.glb').then((gl) => {
            if (!gl) return;
            makeBots(T, gl.scene, shades.length, BOT, (object, i) => fadeCrew(object, i + 1), models.mood.tint).forEach((bot, i) => {
                shades[i].bot = bot;
                shades[i].root.add(bot.root);
            });
            part.position.set(0, .385 * BOT, .300 * BOT);
            makePart(T, models, BOT).then((cell) => { if (cell) part.add(cell); });
            shades[2].bot.root.add(part);
        }),
    ]).then((results) => {
        castReady = true;
        const rejected = results.filter((r) => r.status === 'rejected');
        rejected.forEach((r) => console.warn('Gate cast member unavailable', r.reason));
        // Nobody waits for her bed.
        models.bed().then((object) => {
            bedSlot.add(object.group);
            bed = object;
            changed?.();
        }).catch((reason) => console.warn('No bed for the dog', reason));
        return rejected.length === 0;
    });

    function select(next) {
        powers?.stop();
        const from = DESTINATION[tab] ?? 0, to = DESTINATION[next] ?? 0, was = glide.on;
        glide.on = !reduce && !free && [from, to].every((at) => !at || at === DESTINATION.work) && (was || (from !== to && Math.abs(travel.value - from) < .13));
        glide.home = to ? tab : next;
        if (!was) glide.lift.value = from ? Number(LIFTED.has(next)) : lift.value;
        // A phone's list of pieces covers the room, so there is no way back to show.
        if (tab === 'work' && !hole && from !== to && !free) Object.assign(travel, { value: to, velocity: 0 });
        // He comes back in from the side he went out on, and walks to his mark.
        if (next === 'home' && tab !== 'home' && !reduce) {
            hero.x = hero.dog.value = DESTINATION[tab] > 0 ? hero.high * .8 : hero.low;
            hero.to = 0;
        }
        hero.want = 0;
        hero.left = false;
        Object.assign(passage, { phase: 'shut', done: null, now: null, lift: 0 });
        passage.show.value = passage.view.value = 0;
        spirit.pulse();
        tab = next;
        crewAt = reactionAt = null;
        crewActor = -1;
        throneAt = null;
        buildAt = null;
        welding = null;
        if (next !== 'home') skipWalk();
        if (next === 'photo') photoShot = 'main';
        move = null;
        setPose('stand');
        current?.alive.face('calm');
    }

    async function prepare(id) {
        if (id === 'work' || id === 'computer') {
            return once(id, async () => {
                const { makeWork, makeComputer } = await import('./rooms.js');
                const made = id === 'work' ? await makeWork(T) : makeComputer(T, await models.james('james-j5', 1.62, false, true));
                if (id === 'computer') made.setTheme(gray);
                stage[id] = made;
                made.root.position.x = TRAVEL * DESTINATION[id];
                world.add(made.root);
                fitRooms();
            });
        }
        if (id === 'photo') {
            return once(id, async () => {
                const { makePhoto } = await import('./sets.js');
                const photo = await makePhoto(T, models, reduce);
                stage.photo = photo;
                photo.setTheme(gray);
                world.add(photo.root);
            });
        }
        if (id === 'on-set') {
            return once(id, async () => {
                seatedJames = await models.james('james-j5', 1.62, false, true);
                const { makeThrone } = await import('./throne.js');
                const throne = await makeThrone(T, models);
                throneRise = makeRise(T, world, 1.37, seatedJames.reveal, seatedJames.energy);
                fadeCompany(throne, seatedJames.reveal, seatedJames.energy);
                seatedJames.man.position.set(0, -.025, .18);
                seatedJames.pose('throne');
                throne.add(seatedJames.man);
                stage.throne = throne;
                throne.visible = false;
                world.add(throne);
            });
        }
        if (id === 'build') {
            return once(id, async () => {
                const { makePrototype } = await import('./prototype.js');
                const prototype = await makePrototype(T, models);
                const bay = props.buildBay();
                bay.add(prototype.root);
                stage.build = { root: bay, update: prototype.update };
                cast.add(bay);
            });
        }
    }

    /** Builds the shaders and sends the pictures of something nobody has seen yet, without holding a frame. */
    async function warm(root) {
        const seen = new Set();
        root.traverse(({ material }) => { for (const map of [material?.map]) if (map && !seen.has(map)) { seen.add(map); renderer.initTexture(map); } });
        await renderer.compileAsync(root, camera, world);
    }

    // The ninja in person: one body for the whole visit, fetched when Nin is about to come up and never before.
    let runner = null;
    const inPerson = () => once('runner', async () => {
        const { makeRogue } = await import('./rogue.js');
        const made = await makeRogue(T, models, renderer, world, { white, rim, fill }, { reduce, warm });
        // Everything about him is built before he is called, so the first run is as smooth as the second.
        await warm(made.root);
        await made.warm(camera);
        runner = made;
        return made;
    });
    /** Where a point of the wall is on the page: `u` along it from its left edge, `v` up from its foot. */
    function spotOn(u, v) {
        const { x, y, z, w, h, r, foot } = room.wall, a = (u - .5) * w / r, unit = spanAt(z + r * (1 - Math.cos(a))) / height;
        return { x: width / 2 + (x + Math.sin(a) * r) / unit, y: height * (.5 - room.lift) - (y + foot + v * h) / unit };
    }
    // While Nin is on the wall he vaults over the tabs, runs along their tops and leaps into the picture.
    const NEAR = 1, bar = { x: 0, y: 0, size: 1 }, corner = new T.Vector3(), inside = new T.Vector3();
    /** `tabs` is their box on the page. False if he cannot come now. */
    function cross({ left, top, width: wide, count }) {
        if (!runner || reduce || budget.low || free || phone || tab !== 'home' || Math.abs(travel.value) > .02 || runner.crossing) return false;
        Object.assign(bar, { x: left, y: top, size: height * .085 });
        pinBar();
        // The picture is far behind the tabs: he gets smaller on his way there, and shows his back.
        const { x, y } = spotOn(.80, .16), one = wide / count / bar.size;
        runner.root.worldToLocal(onPlane(x, y, room.wall.z + .5, inside));
        // He comes up rolling, right of the dog and lower than her feet: he never runs across her or him.
        const first = Math.min(count - 2, Math.ceil(count / 2)), stops = [[one * (first + .06), 0, 0, 'hop', .42, -1]];
        for (let i = first + 1; i < count; i++) stops.push([one * i - .10, 0, 0, 'run'], [one * i + .10, 0, 0, 'hop']);
        // From the last tab he runs a few steps and goes.
        stops.push([one * (count - .62), 0, 0, 'run'], [inside.x, inside.y, inside.z, 'dive', .42]);
        return runner.cross([one * first - .62, -(height - top) / bar.size - 1.1, 0], stops, lastT);
    }
    /** The tabs are part of the page and the camera drifts with the pointer: his ground is found again for every frame. */
    function pinBar() {
        onPlane(bar.x, bar.y, NEAR, corner);
        runner.root.position.copy(corner);
        runner.root.scale.setScalar(onPlane(bar.x + bar.size, bar.y, NEAR, inside).distanceTo(corner));
        runner.root.updateMatrixWorld(true);
    }

    // Each piece brings its own thing to the wall, and each is fetched the first time it is opened, never before.
    async function feature(id, thing) {
        featured = id;
        await prepare('work');
        if (id !== 'g-wiki') {
            if (thing?.figure) await once('toys', async () => {
                const { makeToys } = await import('./toys.js');
                const toys = makeToys(T, models, { reduce });
                toys.setTheme(gray);
                stage.work.setToys(toys);
            });
            // Another piece may have been opened while this one was loading.
            if (featured === id) await stage.work.choose(thing);
            return;
        }
        // The floor is his: whatever stood beside the last piece leaves now, not once he has loaded.
        stage.work.choose(null);
        await once('shrine', async () => {
            const { makeShrine } = await import('./shrine.js');
            const shrine = await makeShrine(T, models, await inPerson(), { reduce });
            // The theme may have changed while he was loading.
            shrine.setTheme(gray);
            await warm(shrine.root);
            stage.work.setShrine(shrine);
        });
    }
    // On the tour the orb is busy guiding, so his body waits.
    const shrineUp = () => featured === 'g-wiki' && tab === 'work' && !free && !guideSpot && Math.abs(travel.value - DESTINATION.work) < .2;
    function hitShrine(x, y) {
        const shrine = stage.work?.shrine;
        if (!shrine?.tappable || !stage.work.root.visible) return false;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        // Him, wherever he is running, or the stone he belongs on.
        const { x: his } = shrine.at;
        return [[his - .32, his + .32], [-.50, .50]].some(([from, to]) => {
            shrineBox.min.set(from, 0, -.3); shrineBox.max.set(to, 1.12, .4);
            return ray.ray.intersectsBox(shrineBox.applyMatrix4(shrine.root.matrixWorld));
        });
    }
    function shrineMarker() {
        const shrine = stage.work?.shrine;
        if (!shrine?.offered || !stage.work.root.visible || Math.abs(travel.value - DESTINATION.work) > .03) return null;
        // Beside his stone, on the floor. On a phone the words start there, so it is on the picture.
        shrinePoint.set(-.46, phone ? .18 : .02, .3);
        shrine.root.localToWorld(shrinePoint).project(camera);
        // The tag is a fixed 96px and he is not, so it is placed from his edge, not from his middle.
        return { x: width * (.5 + shrinePoint.x * .5) - 56, y: height * (.5 - shrinePoint.y * .5), aside: shrine.running };
    }
    /** Seconds until he is back on his stone, or 0 if there is nobody to swap. */
    const swapRogue = () => stage.work?.shrine?.swap(lastT) ?? 0;
    /** Where the pointer is from him, so his eyes can follow it. */
    function shrineGaze(shrine) {
        if (gazeX === null || reduce) return null;
        shrinePoint.copy(shrine.at).setY(shrine.at.y + .7);
        shrine.root.localToWorld(shrinePoint).project(camera);
        return [Math.max(-.62, Math.min(.42, (gazeX - shrinePoint.x) * .62)), Math.max(-.16, Math.min(.24, (gazeY + shrinePoint.y) * .26))];
    }

    async function action(id, stillCurrent = () => true) {
        await load;
        if (!stillCurrent()) return;
        if (id === 'j4') { setPose('stand'); return; }
        if (['stand', 'crouch', 'lean', 'seated'].includes(id)) {
            if (!styleChair && (id === 'lean' || id === 'seated')) {
                styleChair = props.chair();
                jamesSlot.add(styleChair);
            }
            setPose(id);
        } else if (id === 'cut' || OWN[id]) {
            // In the middle of a dance he comes to rest first.
            if (reduce || !current?.reach) return;
            if (move) move.end = Math.min(move.end, lastT - move.t + .42);
            setPose('stand');
            // With his hood down there is no hood to tug: he puts it up.
            if (id === 'hood' && wardrobe.at) { wardrobe.to(0); return; }
            doing = { name: id, from: move ? move.t + move.end : lastT, sparked: false, hold: 1 };
        } else if (!reduce) {
            const clips = await once('moves', async () => {
                const response = await fetch('/assets/studio/james-moves.json');
                if (!response.ok) throw new Error('Moves unavailable');
                return response.json();
            });
            if (stillCurrent() && clips[id]) {
                const clip = clips[id];
                move = { clip, t: lastT, end: (clip.frames - 1) / clip.fps };
            }
        }
    }

    /** A power of his, here in the room. False when he has something else to do. */
    function power(name) {
        if (reduce || free || !powers || powers.on || move || walkPending || hero.speed || wardrobe.busy || pose !== 'stand' || !IN_ROOM.includes(name)) return false;
        doing = null;
        powers.start(name);
        return true;
    }

    function setPose(value) {
        fromPose = pose;
        pose = value;
        poseAt = lastT;
    }

    function controls(isFree, dx = 0, dy = 0) {
        free = isFree;
        powers?.stop();
        if (!free) { shutDoor(); orbit.fill(0); return; }
        // While he is at it the camera is his.
        if (passage.phase !== 'shut') return;
        const origin = DESTINATION[tab] ?? 0;
        orbit[0] = T.MathUtils.clamp(orbit[0] - dx * (15 / width),
            TRAVEL * (DESTINATION.computer - origin), TRAVEL * (DESTINATION.work - origin));
        orbit[1] = T.MathUtils.clamp(orbit[1] + dy * .005, -.55, .55);
    }

    function roam(direction) {
        const origin = DESTINATION[tab] ?? 0;
        const from = origin + orbit[0] / TRAVEL;
        const next = direction < 0 ? Math.ceil(from - .04) - 1 : Math.floor(from + .04) + 1;
        orbit[0] = (T.MathUtils.clamp(next, DESTINATION.computer, DESTINATION.work) - origin) * TRAVEL;
    }

    const knightBounds = new T.Box3(new T.Vector3(-.27, 0, -.20), new T.Vector3(.27, 1.10, .24));
    /** Who of the two who answer is under the pointer: the dog, PiKnight, or nobody. */
    function company(x, y) {
        if (free || !cast.visible || Math.abs(travel.value) > .13) return null;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        const over = (box, object) => ray.ray.intersectsBox(dogHit.copy(box).applyMatrix4(object.matrixWorld));
        if (dog && dogSlot.visible && over(dog.bounds, dog.group)) return 'dog';
        if (bed && bedSlot.visible && tab === 'home' && over(bed.bounds, bed.group)) return 'bed';
        return knight && knightSlot.visible && over(knightBounds, knightSlot) ? 'knight' : null;
    }
    function greet(x, y) {
        const who = company(x, y);
        if (who && !reduce) ({ dog: callDog, bed: () => nap.send(), knight: () => knight.ask('salute') })[who]();
        return !!who;
    }
    function callDog() {
        // In her bed she shakes herself first. Then she comes and says hello.
        if (nap.asleep) dog.wake();
        nap.rise(() => dog.greet(), nap.asleep ? 1.1 : 0);
    }

    // One frame of one bot: where it looks, how it steps, how much of it is lit.
    function moveBot(shade, i, dt, { yaw = 0, look = 0, nod = 0, walking = 0, stance = 'loose', pose = null, weight = 0, light = 0, building = 0, reveal = 1 }) {
        const { bot, root } = shade;
        if (!bot) return;
        const ease = (state, target, rate) => reduce ? (state.velocity = 0, state.value = target) : spring(state, target, dt, rate);
        const t = patrolTime;
        root.rotation.set(0, ease(shade.yaw, yaw, 6), 0);
        bot.begin();
        bot.blend(stance, 1);
        if (!reduce) bot.stand(t, i * 2.3, 1 - walking * .8);
        if (walking > .001) bot.walk(shade.step, walking);
        if (pose) bot.blend(pose, weight);
        bot.look(ease(shade.look, T.MathUtils.clamp(look, -.85, .85), 5), ease(shade.nod, nod, 5), reduce ? 0 : Math.sin(t * .7 + i * 2) * .05);
        const blink = ((t + [1.5, 3.1, 4.4][i]) % [4.9, 6.7, 5.6][i]) / .17;
        bot.blink(!reduce && blink < 1 ? 1 - .97 * Math.sin(Math.PI * blink) ** .65 : 1);
        bot.dress({ light: ease(shade.light, light, 5), building: ease(shade.build, building, 5), gray, camera, reveal });
    }
    // Steps follow the ground actually covered, so feet never skate.
    function cover(shade, distance) {
        if (shade.from !== null) shade.step += Math.abs(distance - shade.from) / (shade.root.scale.x * BOT * .40);
        shade.from = distance;
    }
    const ramp = (value, from, to) => T.MathUtils.smoothstep(value, from, to);
    const gazeAt = (screenX) => gazeX === null ? null : T.MathUtils.clamp((gazeX + 1 - screenX * 2) * .95, -.8, .8);
    const scanning = (i) => Math.sin(patrolTime * [.43, .37, .51][i] + i * 2.3) * .55 * Math.max(0, Math.sin(patrolTime * [.21, .17, .24][i] + i)) ** .5;

    function placeShades(dt, trip) {
        const alive = !reduce && !budget.low;
        part.visible = false;
        for (const [i, shade] of shades.entries()) {
            const direction = i ? 1 : -1;
            // On the way to Work the film is up in front of them, so they keep out of it.
            const crossing = i < 2 && tab !== 'work' && !gliding() && (i ? trip > .50 && trip < .78 : trip > .24 && trip < .52);
            const { root } = shade;
            const building = tab === 'build' && !!stage.build;
            // On Home the wall is the backdrop, so the shadowbots keep to Crew and Build.
            root.visible = crossing || (building && trip > -.28);
            if (!root.visible) { shade.from = null; continue; }
            if (crossing) {
                root.position.set(i ? 6.5 : 3.75, i ? -.60 : -.95, i ? 2.62 : 2.48);
                root.scale.setScalar(i ? .76 : .81);
                shade.from = null;
                moveBot(shade, i, dt, { yaw: i ? -.72 : .67 });
            } else placeBuilder(shade, i, direction, dt, alive);
        }
    }

    // Build: two bots weld PROTO 01 in turns, the third brings parts to the bay.
    function placeBuilder(shade, i, direction, dt, alive) {
        const { root } = shade;
        const bay = stage.build.root, unit = bay.scale.x;
        root.position.copy(bay.position);
        root.scale.setScalar(unit * .52);
        if (i === 2) {
            const clock = alive ? patrolTime % 12 : 2;
            const path = (c) => ramp(c, 0, 3.8) - ramp(c, 5.6, 9.4);
            const place = path(clock), speed = alive ? (path(clock + .04) - path(clock - .04)) / .08 : 0;
            const stepping = Math.min(1, Math.abs(speed) * 5);
            const holding = clock < 4.4 ? 1 : clock > 10.2 ? ramp(clock, 10.2, 11) : 1 - ramp(clock, 4.4, 5);
            const x = -1.2 + place * 1.72;
            root.position.x += x * unit;
            root.position.z += .74 * unit;
            cover(shade, x * unit);
            part.visible = holding > .55;
            moveBot(shade, i, dt, {
                yaw: stepping > .12 ? Math.sign(speed) * 1.22 : clock > 3 && clock < 5.6 ? .25 : .7,
                nod: clock > 3.8 && clock < 5.6 ? -.26 : 0, walking: stepping, pose: 'carry', weight: holding, light: 1, building: 1,
            });
        } else {
            const working = welding?.side === i, cycle = working ? welding.cycle : 0;
            const reach = ramp(cycle, .12, .55) * (1 - ramp(cycle, 1.30, 1.85));
            const jolt = cycle > .58 && cycle < .95 ? Math.sin(cycle * 90) * .02 : 0;
            const x = direction * (.83 - .20 * reach);
            root.position.x += x * unit;
            root.position.y += unit * .17;
            root.position.z += unit * (.29 - .10 * reach);
            cover(shade, x * unit);
            const moving = working ? Math.min(1, Math.abs(ramp(cycle + .04, .12, .55) - ramp(cycle - .04, .12, .55)) * 9 + Math.abs(ramp(cycle + .04, 1.3, 1.85) - ramp(cycle - .04, 1.3, 1.85)) * 9) : 0;
            const idle = patrolTime * .8 + i * 2.1;
            moveBot(shade, i, dt, {
                yaw: -direction * (.98 + .30 * reach),
                look: working ? jolt : Math.sin(idle) * .35 - direction * .1,
                nod: working ? .05 + jolt : -.20 + Math.sin(idle * .7) * .17,
                walking: alive ? moving * .8 : 0, pose: 'weld', weight: reach, light: 1, building: 1,
            });
        }
        shadeFoot(root, floorMarks[i + 1], .72);
    }

    function shadeFoot(robot, mark, opacity) {
        mark.material.color.setHex(0xffffff);
        mark.position.copy(robot.position);
        mark.position.y -= .013;
        mark.material.opacity = opacity;
        mark.scale.set(robot.scale.x * 1.08, robot.scale.y * 1.18, 1);
        mark.visible = opacity > .001;
    }

    function focusCrew(actor) {
        crewActor = actor;
        reactionAt = null;
        if (actor === 0 && !reduce) knight?.ask('salute');
    }

    // Crew: pi.exe and Rogue hold the front. The shadowbots stand back in the dark, eyes lit.
    function placeCrew(time, dt) {
        part.visible = false;
        const x = phone ? [.30, .52, .86, .125] : column ? [.55, .69, .87, .40] : [.325, .175, .455, .625];
        const y = phone ? [.815, .752, .742, .752] : [.80, .700, .700, .700];
        const z = [.05, -1.35, -1.35, -1.35];
        const scales = phone ? [.56, .29, .29, .29] : [1.40, .70, .70, .70];
        for (const [i, slot] of crewSlots.entries()) {
            const foot = floorMarks[i];
            const selected = i === crewActor;
            at(slot, x[i], y[i], z[i], scales[i]);
            const ground = slot.position.y;
            if (i) {
                const shade = shades[i - 1];
                shade.from = null;
                moveBot(shade, i - 1, dt, {
                    yaw: ((column ? .62 : .50) - x[i]) * .7, look: selected ? 0 : gazeAt(x[i]) ?? scanning(i - 1),
                    stance: ['builder', 'thinker', 'leader'][i - 1], pose: 'salute', weight: salute(selected ? time : null), light: selected ? .85 : 0, reveal: crewRise[i].reveal.value,
                });
            } else slot.rotation.set(0, 0, 0);
            foot.position.copy(slot.position);
            foot.position.y = ground;
            foot.scale.set(scales[i] * (selected ? 1.28 : .95), scales[i] * (selected ? 1.42 : 1.12), 1);
            foot.material.color.setHex(selected ? 0xe5b9ff : 0xffffff);
            const reach = crewRise[i].update(slot, time - crewAt, i * .25, renderer.getPixelRatio(), reduce, budget.low);
            foot.visible = slot.visible;
            foot.material.opacity = reach * (selected ? 1 : i && !gray ? .42 : .73);
        }
    }
    function salute(time) {
        if (time === null || reduce) return 0;
        reactionAt ??= time;
        const t = time - reactionAt;
        return ramp(t, .05, .42) * (1 - ramp(t, 1.5, 2));
    }

    const lit = [0, 0, 0];
    // The colour on everybody comes from the picture behind them. Away from the wall the room has its own purple.
    function lightRoom(step, viewX) {
        const near = gliding() || Math.abs(viewX) < TRAVEL * .8, plays = PLAYS[tab] ?? 0;
        const power = Math.max(0, step(burn, reel.lit ? plays : 0, tab === 'home' && walkPending ? 3.4 : 6));
        const idle = Math.max(0, step(standby, Number(!plays), 6)), burning = power + idle > .004;
        reel.shared.show.value = power;
        reel.shared.idle.value = idle;
        const there = Math.min(1, Math.max(0, viewX / (TRAVEL * DESTINATION.work)));
        reel.shared.near.value = Math.max(clear.value, there * there * (3 - 2 * there));
        soft.value = Math.max(0, step(focus, budget.low ? 0 : SOFT[tab] ?? 0, 4.4));
        wall.mesh.visible = near && burning;
        workWall.mesh.visible = !!hole && !gliding() && burning && Math.abs(viewX - TRAVEL * DESTINATION.work) < 7.4;
        const seen = near ? wall : workWall;
        stageFloor.mesh.visible = seen.mesh.visible && !budget.low;
        if (stageFloor.mesh.visible) {
            // On a phone the words stand on the floor, so it is dark again before they start.
            stageFloor.under(mirrored(seen.at, near), phone ? .794 * room.size : 1, phone ? .74 + .26 * wall.lit.value : 1);
            stageFloor.uniforms.power.value = near ? .62 * Math.min(1, power ** 2.2 + idle) : .40 * power ** 2.2;
        }
        // Until the room is open the film plays in the page, where everybody can see it.
        if (opened) reel.rest(power < .01 || !(wall.mesh.visible || workWall.mesh.visible) || !!diving);
        const amount = step(glow, plays && Math.sqrt(plays), 6) * (gray ? .55 : 1);
        homeLight = LIFTED.has(tab) ? T.MathUtils.smoothstep(power + idle, .1, .9) : Math.min(homeLight, power);
        const { r, g, b, l } = reel.light, mix = T.MathUtils.lerp;
        [r, g, b].forEach((value, i) => { lit[i] = mix(PURPLE[i], value * (.45 + l * 1.15), amount); });
        models.mood.tint.value.set(...lit);
        // Purple light makes his hood a cooler violet than the rest of him. The picture's own light is left alone.
        models.mood.hood.value.set(mix(lit[0] * .70, lit[0], amount), mix(lit[1] * 1.24, lit[1], amount), mix(lit[2] * .84, lit[2], amount));
        models.mood.both.value = .85 * amount;
        white.intensity = mix(1.65, .62, amount);
        fill.intensity = mix(1.1, .42 + l * .62, amount);
        fill.color.copy(roomColor.fill).lerp(mixed.setRGB(.35 + r * .65, .35 + g * .65, .35 + b * .65), amount);
        fill.groundColor.copy(roomColor.ground).lerp(mixed.setRGB(r * .5, g * .5, b * .5), amount);
        rim.intensity = mix(1.55, 1.2 + l * 1.6, amount);
        // An open slit is a light at his back, and so is the rift while it strains and gives.
        const flash = near ? Math.sin(Math.PI * Math.min(1, reel.opening / .62)) * power : 0;
        rim.intensity += tear.light * 1.3 + flash * 1.1;
        rim.color.set('#a447ff').lerp(mixed.setRGB(r, g, b), amount * (1 - .7 * flash));
        // The light of Passion's world, when the way there is open. It lands on him first.
        const open = passage.now?.gape ?? 0;
        if (open > .01) {
            rim.intensity += open * .9;
            rim.color.lerp(mixed.setRGB(1, .30, .72), open * .65);
            models.mood.tint.value.lerp(beyond.set(1, .34, .78), open * .7);
        }
    }
    /** On a phone's Home the floor starts right under the picture for the light: the dark base between them would leave it black. */
    const mirrored = (place, front) => (front && wall.lit.value > 0 ? { ...place, foot: place.foot * (1 - .94 * wall.lit.value) } : place);
    /** Both places are measured on the screen, with the picture raised as far as it is right now. */
    function glideWall(viewX, way, step) {
        const t = way * way * (3 - 2 * way), raised = step(glide.lift, Number(LIFTED.has(glide.home)), 7) * room.lift;
        const seen = (place, x, lifted) => ({ ...place, x: place.x - x, y: place.y + (lifted - homeLift) * spanAt(place.z) });
        const place = between(seen(room.wall, 0, raised), seen(workWall.at, TRAVEL * DESTINATION.work, 0), t);
        place.x += viewX;
        wall.set(place);
        if (!stageFloor.mesh.visible) return;
        stageFloor.under(mirrored(place, true), phone ? .794 * room.size : 1, phone ? .74 + .26 * wall.lit.value : 1);
        const power = reel.shared.show.value;
        stageFloor.uniforms.power.value = T.MathUtils.lerp(.62 * Math.min(1, power ** 2.2 + reel.shared.idle.value), .40 * power ** 2.2, t);
    }
    // Who the floor mirrors: his two legs and his body, the dog, and pi.exe with its keyboard. Every leg is where its foot is.
    const footing = new T.Vector3(), trunk = [new T.Vector3(), new T.Vector3()];
    function leg(bone, wide, tall, tone) {
        const { x, z } = bone.getWorldPosition(footing);
        return [x, z, wide, tall, ...tone];
    }
    function standing() {
        const { x, z } = jamesSlot.position, k = jamesSlot.scale.x, there = jamesSlot.visible ? walkPending ? current?.reveal.value ?? 0 : fade.value : 0;
        const list = there && current ? [
            ...['LeftFoot', 'RightFoot'].map((foot) => leg(current.B[foot], .066 * k, .92 * k, [.035, .03, .045, .93 * there])),
            [x, z - .01, .20 * k, 1.66 * k, .03, .027, .04, .62 * there, .62 * k],
        ] : [];
        // In her bed she is behind its own picture in the floor.
        if (dogSlot.visible && dog && nap.place.up < .5) {
            const d = dogSlot.scale.x, floor = stageFloor.uniforms.ground.value, [hips, chest] = dog.trunk.map((bone, i) => bone.getWorldPosition(trunk[i]));
            const low = Math.min(hips.y, chest.y) - floor, high = Math.max(hips.y, chest.y) - floor;
            list.push(...dog.paws.map((paw) => leg(paw, .026 * d, Math.max(.05 * d, low), [.26, .24, .25, .5])),
                [(hips.x + chest.x) / 2, (hips.z + chest.z) / 2, Math.abs(hips.x - chest.x) / 2 + .055 * d, high + .06 * d, .30, .28, .29, .42, low - .07 * d]);
        }
        if (bed && bedSlot.visible) {
            const { x, z } = bedSlot.position, k = bedSlot.scale.x;
            // Three beside each other: one that wide would begin far too softly.
            for (const side of [-.265, 0, .265]) list.push([x + side * k, z + .27 * k, .145 * k, .13 * k, .05, .045, .06, .8 * bedShow.value, -.03]);
        }
        if (knightSlot.visible && knight) {
            const { x: at, z: near } = knightSlot.position, k = knightSlot.scale.x;
            list.push(...['LeftFoot', 'RightFoot'].map((foot) => leg(knight.B[foot], .035 * k, .34 * k, [.03, .025, .05, .8])), [at, near, .12 * k, .96 * k, .06, .045, .10, .6, .30 * k]);
        }
        return list;
    }

    function draw(time, dt, save = false, frameMs = 0) {
        lastT = time;
        // Loading is never counted against the machine.
        if (opened && (openFor += dt) > 2) budget.sample(frameMs);
        if (budget.lean && !lean) { lean = true; resize(width, height, safeTop); }
        if (!budget.low && !reduce) patrolTime += dt;
        if (budget.low || free) skipWalk();
        // The room opens first, then he steps out in front of the wall. A picture that never comes does not keep him.
        if (walkPending && current && opened && walkingAt === null) {
            waited += dt;
            if (Math.abs(travel.value) < .13 && (burn.value > .5 && waited > .24 || waited > 2.5)) walkingAt = time;
        }
        const elapsed = walkingAt === null ? 0 : time - walkingAt;
        if (walkPending && elapsed >= ENTRY_TIME) skipWalk(true);
        const u = Math.min(1, elapsed / ENTRY_TIME);
        const progress = u * (1.18 - .18 * u ** 5);
        const walked = ENTRY * progress;
        const strideWeight = T.MathUtils.smoothstep(u, 0, .13) * (1 - T.MathUtils.smoothstep(u, .81, 1));
        const arrived = walkPending ? 0 : arrivedAt === null ? 1 : T.MathUtils.smoothstep(time - arrivedAt, 0, .30);
        const moveTo = DESTINATION[tab] ?? 0;
        const step = (state, target, rate) => reduce || !viewPlaced ? (state.velocity = 0, state.value = target) : spring(state, target, dt, rate);
        // On the way to Work the wall flies from where it hung on Home.
        if (!glide.on) step(clear, Number(clears()), 5.5);
        const want = phone ? bandFit() : room, sized = !phone || step(size, want.size, 7) === room.size, raised = !phone || step(rise, want.lift, 7) === room.lift;
        if (!sized || !raised || clear.value !== room.clear) fitStage();
        const trip = step(travel, moveTo, 4.6);
        if (glide.on && (free || trip === moveTo)) { glide.on = false; wall.set(room.wall); }
        const inCrew = tab === 'crew';
        const homeIdle = tab === 'home' && !free && !walkPending && !reduce && !budget.low;
        const { moving, turned } = reduce ? { moving: 0, turned: 0 } : moveHero(dt);
        reel.update(time, dt);
        const follow = homeIdle && gazeX !== null;
        const headYaw = step(glance, follow && !moving ? T.MathUtils.clamp((gazeX + .16) * .25, -.25, .25) : 0, 6);
        const headPitch = step(glancePitch, follow ? T.MathUtils.clamp((gazeY + .17) * .13, -.13, .13) : 0, 6);
        const nudgeX = step(parallaxX, follow ? gazeX * .049 : 0, 4);
        const nudgeY = step(parallaxY, follow ? -gazeY * .029 : 0, 4);
        floorScan.value = -1;
        fade.value = arrived;
        const theta = step(turns, tab === 'crew' ? .20 : .03, 7);
        const homeCameraX = step(orbitX, orbit[0], 9), homeCameraY = step(orbitY, orbit[1], 9);
        fitSlots(dt);
        // He comes in through a tear in the picture, and it closes behind him. A phone's picture is too small to be torn on arrival.
        if (walkingAt === time && !phone) tear.door({ x: jamesSlot.position.x, y: room.floor, z: jamesSlot.position.z - (ENTRY + .16) * jamesSlot.scale.x, size: jamesSlot.scale.x, time, life: ENTRY_TIME });
        if (hero.lands && !budget.low) {
            tear.step({ x: jamesSlot.position.x, y: room.floor, z: jamesSlot.position.z, way: hero.lands, size: jamesSlot.scale.x, time });
            hero.heard = true;
        }

        const viewX = TRAVEL * trip + homeCameraX;
        placeRift(time, viewX);
        lightRoom(step, viewX);
        // The moment the picture gives way, pieces of it come out into the room.
        const before = torn, place = wall.mesh.visible ? wall : workWall;
        torn = reel.opening;
        if (before < RIP && torn >= RIP && torn < 1 && place.mesh.visible && !budget.low) tear.burst({ place, from: reel.shared.from.value.toArray(), slant: reel.shared.slant.value, time });
        tear.update(time, lit);
        runDoor(time, dt, step, viewX);
        const photoVisible = !!stage.photo && Math.abs(viewX - TRAVEL) < 6.6;
        stage.photo?.setVisible(photoVisible);
        if (stage.throne) {
            const distance = Math.abs(viewX + TRAVEL);
            throneRise.root.visible = false;
            stage.throne.visible = distance < 6.6;
            if (stage.throne.visible) {
                const still = free || tab !== 'on-set' || reduce;
                if (!still && throneAt === null && distance < .85) throneAt = time;
                if (!reduce) {
                    seatedJames.pose('throne');
                    seatedJames.breathe(time);
                }
                throneRise.update(stage.throne, throneAt === null ? 0 : time - throneAt, 0, renderer.getPixelRatio(), still, budget.low);
            }
        }
        for (const id of ['work', 'computer']) {
            if (stage[id]) stage[id].root.visible = Math.abs(viewX - TRAVEL * DESTINATION[id]) < 7.4 && (id !== 'work' || !!hole);
        }
        if (stage.work?.shrine) {
            const { shrine } = stage.work;
            // He stays put while the camera turns away, and is gone only when nobody can see this wall.
            if (shrineUp()) shrine.arrive(time);
            else if (!stage.work.root.visible) shrine.clear();
            else if (tab === 'work' && !free) shrine.leave(time);
            shrine.update(time, dt, shrine.root.visible ? shrineGaze(shrine) : null, budget.low);
            stage.work.hang(shrine.plaque());
        }
        if (runner) {
            if (runner.crossing && (tab !== 'home' || free)) runner.stop();
            runner.update(time, dt);
        }
        if (stage.work?.root.visible) stage.work.update(time, dt, reduce);
        if (stage.computer?.root.visible && !reduce) {
            const { figure } = stage.computer;
            figure.pose('wall');
            figure.breathe(time);
        }
        cast.visible = Math.abs(viewX) < 6.6;
        const wasOpen = computerBlend.value;
        step(computerBlend, Number(diving), 9);
        if (stage.computer) {
            if (computerBlend.value !== wasOpen) fitRooms();
            stage.computer.glass.material.opacity = step(glassFade, screenOn ? 0 : 1, 11);
        }
        // pi.exe walks over to the computer with you: the same knight, standing in the room instead of the cast.
        watching = !!stage.computer?.root.visible && !cast.visible;
        const knightHome = watching ? stage.computer.root : cast;
        if (knightSlot.parent !== knightHome) knightHome.add(knightSlot);
        if (watching) watchScreen(time, dt);
        else if (knight) knight.root.rotation.y = 0;
        if (stage.build) {
            stage.build.root.visible = tab === 'build';
            if (tab === 'build' && cast.visible && !free) {
                if (buildAt === null && Math.abs(viewX) < .8) buildAt = time;
                welding = stage.build.update(buildAt === null ? -1 : time - buildAt, reduce, budget.low);
            }
        }
        jamesSlot.visible = contact.visible = !inCrew;
        dogSlot.visible = dogContact.visible = !inCrew && tab !== 'build' && arrived > 0;
        knightSlot.visible = !inCrew && tab !== 'build' && arrived > 0;
        if (inCrew) {
            if (crewAt === null && castReady && Math.abs(viewX) < .8) crewAt = time;
            if (crewAt !== null && cast.visible) placeCrew(time, dt);
            else {
                crewSlots.forEach((slot) => { slot.visible = false; });
                floorMarks.forEach((floor) => { floor.visible = false; });
                crewRise.forEach(({ root }) => { root.visible = false; });
            }
        } else {
            floorMarks.forEach((floor) => { floor.visible = false; });
            crewRise.forEach(({ root, reveal, energy }) => {
                root.visible = false;
                reveal.value = arrived;
                reveal.floor.value = -100;
                energy.value = 0;
            });
            placeShades(dt, viewX / TRAVEL);
        }
        if (walkPending) {
            jamesSlot.position.z -= (ENTRY - walked) * jamesSlot.scale.x;
            contact.position.z -= (ENTRY - walked) * jamesSlot.scale.x;
        }
        // On the lit stage the floor shows who stands on it. In the dark a pool of light does.
        contact.material.opacity = 1 - homeLight;
        dogContact.material.opacity = 1 - homeLight;
        const power = walkPending ? T.MathUtils.smoothstep(u, .015, .22) :
            arrivedAt === null ? .065 : .065 + .68 * Math.exp(-(time - arrivedAt) * 3.3);
        if (cast.visible) {
            if (current && jamesSlot.visible) {
                const mix = reduce ? 1 : Math.min(1, (time - poseAt) / .46);
                current.man.position.y = 0;
                current.pose(fromPose, pose, mix);
                current.man.rotation.set(0, 0, 0);
                // The tear is wide open after a tenth of a second, and he stands in it whole. Half drawn he read as a fault.
                current.reveal.value = walkPending ? T.MathUtils.smoothstep(u, .045, .07) : 1;
                current.energy.value = walkPending ? power * (.72 + .22 * Math.sin(time * 39) + .06 * Math.sin(time * 117)) : power * .34;
                const isStriding = walkPending && walkingAt !== null, strolling = moving > .02 && !walkPending;
                if (move && time - move.t >= move.end) move = null;
                const atDoor = doorHand(time, dt, .065 + turned), dressing = wardrobe.update(dt, { still: reduce, free: !atDoor && !walkPending && !move && !free && pose === 'stand' && !hero.speed }), fit = clothes(wardrobe.at);
                current.wear(fit.hood, fit.zip);
                const there = powers.update(dt, .065);
                const mine = atDoor || dressing ? null : ownAct(time, dt), hand = atDoor ?? dressing ?? mine ?? handAct(time, dt);
                current.hands?.(move || there !== null ? 'both' : hand?.out ? 'Left' : null);
                trail?.update(!hand || atDoor || dressing || budget.low ? null : mine ? doing?.name === 'cut' ? time - doing.from : null : time - act.from, mine ? 'up' : act.kind, mine ? WIND.slow : act.wind, act.count * 3.7);
                if (there !== null) {
                    current.reveal.value = there;
                    if (there < 1) current.energy.value = 1 - there;
                    // The dark under him goes where he goes, and thins out while he is in the air.
                    contact.position.x += current.man.position.x * jamesSlot.scale.x;
                } else if (isStriding || move || strolling || hand) {
                    // Both solvers use the original rig frame, before responsive cast placement.
                    current.man.removeFromParent();
                    if (isStriding) current.walk(walked, strideWeight);
                    else if (strolling) current.walk(hero.step, T.MathUtils.smoothstep(moving, .02, .55));
                    else if (move) {
                        const elapsed = time - move.t;
                        const fadeIn = T.MathUtils.smoothstep(elapsed, 0, .24);
                        const fadeOut = 1 - T.MathUtils.smoothstep(elapsed, Math.max(.24, move.end - .42), move.end);
                        current.alive.dance(move.clip, elapsed, Math.min(fadeIn, fadeOut), 0);
                    } else {
                        current.breathe(time);
                        if (homeIdle) current.settle(time, headYaw, headPitch);
                    }
                    if (hand) current.reach(hand, !strolling && !move);
                    jamesSlot.add(current.man);
                } else if (!reduce && !walkPending) {
                    current.breathe(time);
                    if (homeIdle) current.settle(time, headYaw, headPitch);
                }
                if (there === null) current.man.rotation.y = tab === 'build' ? .67 : walkPending ? 0 : .065 + turned;
                if (styleChair) {
                    styleChair.visible = tab === 'style' && (pose === 'lean' || pose === 'seated');
                    styleChair.rotation.y = current.man.rotation.y;
                }
                current.alive.eyes(time * 1000, reduce);
            }
            if (knight && knightSlot.visible) {
                // He types on Home. On Crew he stands ready, and goes back to work when you pick him.
                const work = step(typing, inCrew && crewActor !== 0 ? 0 : 1, 6);
                const gaze = gazeAt(inCrew ? (column ? .55 : .2) : phone ? .74 : .55) ?? Math.sin(time * .47) * .45;
                knightDesk.rotation.y = theta;
                // The wall is cut open behind him, and he notices.
                if (time >= act.cut) { act.cut = Infinity; knight.startle(); }
                const keys = knight.update(dt, { time, work, wait: Number(inCrew), gaze: step(knightYaw, reduce ? 0 : gaze * .8, 5), reduce });
                keyboard.root.visible = work > .04;
                keyboard.root.scale.setScalar(Math.max(.001, work));
                if (!reduce) keyboard.update(keys.left, keys.right);
            }
            if (dog) {
                // She is told where she is and what there is to see: the pointer, or else you. Her feet and the rest are her own business (dog.js).
                const s = dogSlot.scale.x, yaw = reduce ? .96 : hero.dogYaw.value;
                if (reduce) dog.group.rotation.y = yaw;
                else if (dogSlot.visible) dog.update(dt, { bed: nap.place.bed, rest: !nap.away || nap.place.bed, x: dogSlot.position.x / s, z: dogSlot.position.z / s, yaw, see: { yaw: (gazeAt(phone ? .5 : .45) ?? 0) - yaw, up: gazeY === null ? .10 : T.MathUtils.clamp((.42 - gazeY) * .5, -.12, .45) } });
            }
        }
        if (photoVisible && Math.abs(trip - 1) < .12) stage.photo.update(time * 1000, tab === 'photo', photoShot);
        const photoMix = step(photoBlend, tab === 'photo' && !free ? 1 : 0, 7);
        const photoView = photoVisible ? photoMix * (1 - T.MathUtils.smoothstep(Math.abs(trip - 1), .02, .32)) : 0;
        const view = SHOT_VIEW[photoShot];
        for (let i = 0; i < 3; i++) step(angles[i], view[i], 7);
        const [yaw0, up0, distance0] = angles.map((angle) => angle.value);
        const drift = reduce ? 0 : step(cinemaBlend, cinemaOn && !free ? 1 : 0, 2.2);
        const yaw = yaw0 + drift * Math.sin(time * .33) * .12, up = up0 + drift * Math.sin(time * .21) * .05;
        const distance = distance0 * (1 - drift * .07 * (.5 + .5 * Math.sin(time * .27)));
        // The camera travels past the edge of the cast before the shoot or throne comes into view.
        // The same path is sampled in reverse on exit, even if interrupted partway through.
        const corridor = gliding() ? 0 : Math.abs(Math.sin(Math.PI * trip));
        const camX = viewX, camY = homeCameraY + corridor * .23;
        camera.position.set(camX + nudgeX, camY + nudgeY, DISTANCE - corridor * 1.1);
        target.set(camX, camY - homeCameraY * .35, 0);
        if (photoView > 0) {
            photoTarget.copy(stage.photo.root.position);
            photoTarget.x -= stage.photo.root.scale.x * .08;
            photoTarget.y += stage.photo.root.scale.y * .78;
            const angle = yaw * photoView;
            photoCamera.set(Math.sin(angle) * distance + homeCameraX, up + homeCameraY, Math.cos(angle) * distance);
            camera.position.lerp(photoCamera.add(photoTarget), photoView);
            target.lerp(photoTarget, photoView);
        }
        homeLift = room.lift * step(lift, Number(LIFTED.has(tab)), 7) * (1 - T.MathUtils.smoothstep(Math.abs(viewX), 2, 6));
        if (gliding()) glideWall(viewX, trip / DESTINATION.work, step);
        const across = width * (phone ? 0 : column ? -.125 : .105) * photoView, down = height * (homeLift - (phone ? .155 : .047) * photoView);
        if (photoOffset !== across + down * 7) {
            photoOffset = across + down * 7;
            if (!across && !down) camera.clearViewOffset();
            else camera.setViewOffset(width, height, across, down, width, height);
        }
        {
            const withJames = ['home', 'contact', 'style', 'moves', 'on-set'].includes(tab) && jamesSlot.visible && arrived > 0 && !walkPending;
            const onBuild = tab === 'build' && stage.build?.root.visible && arrived > 0;
            const elsewhere = (guideSpot && ['work', 'on-set', 'computer'].includes(tab)) || watching;
            // On Home the wall is what there is to look at: he only comes when he has something to say.
            let scan = null, show = (withJames && (tab !== 'home' || summoned)) || elsewhere, roam = homeIdle;
            const unit = jamesSlot.scale.x;
            spiritSize = (phone ? .34 : .5) * unit * .95;
            spots.scale = unit;
            spots.perch.set(phone ? jamesBounds.min.x - .1 : jamesBounds.min.x - .5, phone ? jamesBounds.max.y * 1.06 : jamesBounds.max.y * .86, .1)
                .multiplyScalar(unit).add(jamesSlot.position);
            spots.james.copy(jamesSlot.position).y += 1.22 * unit;
            spots.knight.copy(knightSlot.position);
            spots.knight.x += .34 * knightSlot.scale.x;
            spots.knight.y += 1.02 * knightSlot.scale.x;
            spots.knight.z += .42 * knightSlot.scale.x;
            spots.dog.copy(dogSlot.position);
            spots.dog.x -= .20 * dogSlot.scale.x;
            spots.dog.y += .74 * dogSlot.scale.x;
            spots.dog.z += .22;
            spots.bot.copy(shades[1].root.position).y += 1.62 * shades[1].root.scale.x;
            spots.bot.z += .3;
            if (inCrew) {
                at(crewAnchor, phone ? .70 : column ? .78 : .540, phone ? .70 : column ? .25 : .40, .1, 1);
                spots.perch.copy(crewAnchor.position);
                spiritSize = phone ? .30 : .62;
                show = crewAt !== null;
            } else if (onBuild) {
                const sc = stage.build.root.scale.x;
                buildCenter.copy(stage.build.root.position);
                buildCenter.y += .85 * sc;
                const a = time * 1.15;
                spots.perch.set(buildCenter.x + Math.cos(a) * .95 * sc, buildCenter.y + Math.sin(a * .8) * .32 * sc, buildCenter.z + Math.sin(a) * .6 * sc + .3);
                spiritSize = .44 * sc;
                if (!guideSpot) scan = { center: buildCenter, scale: sc, sweep: (time * .45) % 1 };
                show = true;
            }
            if (watching) {
                const open = computerBlend.value;
                at(crewAnchor, phone ? .48 : .302 + .633 * open, phone ? .79 - .02 * open : .17 + .23 * open, .4, 1);
                spots.perch.copy(crewAnchor.position);
                spots.perch.x += viewX;
                spiritSize = phone ? .21 : .40;
                roam = false;
            }
            if (guideSpot) {
                at(crewAnchor, guideSpot[0], guideSpot[1] + homeLift, .55, 1);
                spots.perch.copy(crewAnchor.position);
                spots.perch.x += viewX;
                spiritSize = phone ? .24 : .40;
                roam = false;
            }
            spiritShown = !free && show && (cast.visible || !!elsewhere) && !stage.work?.shrine?.here;
            const pointer = gazeX === null || reduce ? null : onPlane((gazeX + 1) * width / 2, (gazeY + 1) * height / 2, 1.1, spiritTarget);
            const plan = flight.update({ time, places: spots, pointer, size: spiritSize, calm: reduce || budget.low, roam });
            spirit.update({ target: plan.goal, look: plan.look, rate: onBuild && !guideSpot && plan.still ? 5 : plan.rate, excite: plan.excite,
                still: plan.still && !onBuild && !guideSpot, size: plan.size, visible: spiritShown, flaring: inCrew && crewActor === 4,
                time, dt, reduce, low: budget.low, scan, cameraX: viewX });
        }
        // It comes nearer when he goes to the crack, and when it is open it goes through.
        if (passage.view.value > .001) {
            const { spot, k, now } = passage, push = now?.through ?? 0, jolt = (now?.flash ?? 0) * .022 * k;
            eye.set(spot.x - .40 * k + jolt * Math.sin(time * 67), spot.y + 1.16 * k + jolt * Math.cos(time * 53), 3.35 * k).lerp(beyond.set(spot.x + .27 * k, spot.y + 1.12 * k, spot.z + .52 * k), push);
            camera.position.lerp(eye, passage.view.value);
            target.lerp(eye.set(spot.x + (.67 * push - .40) * k, spot.y + (1.06 + .06 * push) * k, spot.z - 3 * push), passage.view.value);
        }
        camera.lookAt(target);
        viewPlaced = true;
        // Last, when everybody stands where this frame shows them. Somebody who asked for less motion gets one frame, not sixty.
        if (stageFloor.mesh.visible) stageFloor.people(Math.abs(viewX) < TRAVEL * .8 && LIFTED.has(gliding() ? glide.home : tab) ? [...doorLight(), ...standing(), ...tear.glints] : []);
        stageFloor.mirror(renderer, soft.value > .002);
        if (runner) {
            if (runner.root.visible && (runner.crossing || runner.dust.busy) && runner.ninja.root.parent === runner.root) pinBar();
            runner.draw(camera, height);
        }
        renderer.render(world, camera);
        if (save) return renderer.domElement;
        return null;
    }

    return {
        load, resize, select, prepare, action, cinema, rogue, controls, draw, company, greet, roam, walk, walkTo, screenOffset, hitJames, power, get powering() { return !!powers?.on; }, jamesMarker, pullHood, wardrobe, hitRift, openDoor, hitThrone, throneMarker, inspirationMarker, crewMarkers, focusCrew, setTheme, hitComputer, hitStageProp, feature, hitShrine, shrineMarker, swapRogue,
        /** The wall: which piece is on it, where a pointer touches it, and whether it shows anything yet. */
        reel: {
            show: reel.show, fetch: reel.fetch,
            get showing() { return reel.showing; },
            get lit() { return reel.lit; },
            get second() { return reel.second; },
            get at() { return reel.at; },
            get takes() { return reel.takes; },
            get told() { return reel.told; },
            hit(x, y) {
                cursor.set(2 * x / width - 1, 1 - 2 * y / height);
                ray.setFromCamera(cursor, camera);
                return (tab === 'work' ? workWall : tab === 'home' ? wall : null)?.hit(ray.ray) ?? null;
            },
        },
        /** Where a point of the wall is on the page while he stands on his mark: `u` along it and `v` up, each 0 to 1. */
        spot: spotOn,
        /** The ninja in person: fetched ahead of his turn, sent over the tabs, and whether he is on his way. */
        fetchRogue: () => (reduce || phone ? null : inPerson().catch((error) => console.warn('The ninja did not load', error))),
        cross,
        get crossing() { return !!runner?.crossing; },
        /** How far he has been walked from his mark, as a share of the width. */
        get walked() { return hero.x / (spanAt(frames.home[0][2]) * camera.aspect); },
        /** The page's place for the picture on the Work tab: its left, top, width and height, or null for no picture. */
        frame(place) { hole = place; fitRooms(); },
        /** A phone: the part of the screen the front room has, from under his name to above the words. */
        stand(top, bottom, least = .56, clear = true) { Object.assign(band, { top, bottom, least, clear }); },
        /** True once, when he has been walked out of the picture. */
        get leaving() { const was = hero.left; hero.left = false; return was; },
        /** True once for every step that tore the room. */
        /** He is on his way to the crack or has it open: the page keeps out of the picture. */
        get ripping() { return ripping(); },
        get stepped() { const was = hero.heard; hero.heard = false; return was; },
        dive(active) { diving = active; },
        diveAt(target) { return computerBlend.value === target && (target === 0 || Math.abs(travel.value + 2) < .13); },
        light(on) { screenOn = on; },
        dark() { return glassFade.value > .98; },
        // The monitor's glass in page pixels, so the live page can sit exactly behind it.
        glassBox() {
            if (!stage.computer) return null;
            const { glass } = stage.computer, box = [];
            for (const [x, y] of [[-.5, .5], [.5, -.5], [.5, .5], [-.5, -.5]]) {
                glassCorner.set(x, y, 0).applyMatrix4(glass.matrixWorld).project(camera);
                box.push([width * (.5 + glassCorner.x * .5), height * (.5 - glassCorner.y * .5)]);
            }
            const xs = box.map(([x]) => x), ys = box.map(([, y]) => y);
            const left = Math.floor(Math.min(...xs)), top = Math.floor(Math.min(...ys));
            return { left, top, width: Math.ceil(Math.max(...xs)) - left, height: Math.ceil(Math.max(...ys)) - top };
        },
        shot(name) { photoShot = name; },
        resetTiming() { budget.reset(); },
        /** Everybody is in and the wall has its picture: the room can take over from the page. */
        get ready() { return castReady && reel.lit; },
        /** The wall was lit in the page already, so it is lit in the room from its first frame. */
        open() {
            if (opened) return;
            opened = true;
            if (tab === 'home' && reel.lit) burn.value = 1;
        },
        point(x, y) {
            // Whoever moves the pointer is there: she does not go to bed, and if she sleeps she opens her eyes.
            if (x !== null) { nap.stir(); dog?.stir(); }
            gazeX = x === null ? null : x / width * 2 - 1;
            gazeY = x === null ? null : y / height * 2 - 1;
        },
        info() {
            return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, pixelRatio: renderer.getPixelRatio(),
                width, height, travel: travel.value, free, walking: walkPending, hero: +hero.x.toFixed(2), piece: reel.showing, crossing: !!runner?.crossing, dive: computerBlend.value,
                lowEffects: budget.low, frameTime: budget.average };
        },
    };
}
