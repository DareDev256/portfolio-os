import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { makeModels } from './models.js';
import { makeProps } from './props.js';
import { frameBudget, spring, screenPose, windowPose } from './logic.js';
import { dissolve, makeAura, makeRise } from './walk-in.js';
import { makeSpirit } from './spirit.js';
import { makeFlight } from './flight.js';
import { makeBots, makeKnight, makePart } from './bots.js';

const TRAVEL = 10;
const DESTINATION = { photo: 1, 'on-set': -1, work: 2, computer: -2 };
const FOV = 34;
const DISTANCE = 5;
const BOT = 1.53;
// Azimuth, camera rise and distance from the pair.
const SHOT_VIEW = {
    main: [0, .10, 5.15], close: [-.14, .20, 4.45], full: [.05, .17, 5.55],
    side: [-.90, .16, 5.35], back: [2.63, .19, 5.35],
};

export function createScene(canvas, reduce, walkIn) {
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
    const models = makeModels(T);
    const props = makeProps(T);
    let gray = false;
    function setTheme(theme) {
        gray = theme === 'gray';
        renderer.setClearAlpha(gray ? 0 : 1);
        world.fog.color.set(gray ? '#a6a8af' : '#000000');
        white.color.set(gray ? '#f8f8ff' : '#fff1f6');
        fill.color.set(gray ? '#eef0fa' : '#dbc9ef');
        fill.groundColor.set(gray ? '#696a76' : '#35134f');
        models.setTheme(gray);
        props.setTheme(gray);
        spirit.setTheme(gray);
        stage.work?.setTheme(gray);
        stage.work?.shrine?.setTheme(gray);
        stage.work?.toys?.setTheme(gray);
        stage.computer?.setTheme(gray);
        stage.photo?.setTheme(gray);
    }
    const cast = new T.Group();
    world.add(cast);

    const jamesSlot = new T.Group(), knightSlot = new T.Group(), dogSlot = new T.Group();
    const channel = () => ({ value: 0, velocity: 0 });
    // Three rigged shadowbots share one file. The third one only works Crew and Build.
    const shades = Array.from({ length: 3 }, () => ({
        root: new T.Group(), bot: null, yaw: channel(), look: channel(), nod: channel(), light: channel(), build: channel(), step: 0, from: null,
    }));
    const part = makePart(T);
    const crewSlots = [knightSlot, ...shades.map(({ root }) => root)];
    const floorMarks = crewSlots.map(() => props.blob());
    const crewRise = crewSlots.map((_, i) => makeRise(T, world, i ? 1.22 : .85, { value: walkIn ? 0 : 1 }));
    const fade = { value: walkIn ? 0 : 1 };
    const budget = frameBudget();
    let crewAt = null, castReady = false, patrolTime = 0;
    let buildAt = null, welding = null, crewActor = -1, reactionAt = null;
    let gazeX = null, gazeY = null;
    const glance = { value: 0, velocity: 0 }, glancePitch = { value: 0, velocity: 0 };
    const parallaxX = { value: 0, velocity: 0 }, parallaxY = { value: 0, velocity: 0 };
    const floorScan = { value: -1 };
    const keyboard = props.keyboard();
    const aura = makeAura(T);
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
    let walkPending = walkIn, walkingAt = null, arrivedAt = null, lastWalkStart = -Infinity;
    // The bots are still a few steps behind him when he stops, so they keep walking on their own clock.
    function skipWalk(finished = false) {
        if (!finished) walkingAt = null;
        if (!walkPending) return;
        walkPending = false;
        arrivedAt = lastT;
    }
    function replayWalk() {
        if (walkPending || reduce || budget.low || performance.now() - lastWalkStart < 4000) return;
        walkPending = true;
        walkingAt = arrivedAt = null;
    }
    const contact = props.blob(floorScan), dogContact = props.blob();
    const knightDesk = new T.Group();
    cast.add(jamesSlot, knightSlot, dogSlot, contact, dogContact);
    const spirit = makeSpirit(T);
    world.add(spirit.object);
    const flight = makeFlight(T);
    const spots = { perch: new T.Vector3(), james: new T.Vector3(), knight: new T.Vector3(), dog: new T.Vector3(), bot: new T.Vector3() };
    const pointed = new T.Vector3();
    let guideSpot = null, spiritShown = false;
    const spiritTarget = new T.Vector3(), crewAnchor = new T.Object3D(), buildCenter = new T.Vector3();
    let cinemaOn = false, spiritSize = .5;
    const cinemaBlend = { value: 0, velocity: 0 };
    jamesSlot.add(aura.root);
    fadeCrew(keyboard.root, 0);
    fadeCompany(dogContact);
    world.add(...shades.map(({ root }) => root), ...floorMarks);
    knightSlot.add(knightDesk);
    knightDesk.add(keyboard.root);
    keyboard.root.position.set(.009, .335, .225);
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
        rift.visible = free && Math.abs(viewX + TRAVEL) < 4;
        rift.material.uniforms.clock.value = reduce ? 0 : time;
    }
    function hitRift(x, y) {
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
        screen.set(-TRAVEL + (phone ? .337 : -.293) * span * camera.aspect, (phone ? -.18 : .018) * span, planeZ);
        screen.project(camera);
        return { x: width * (.5 + screen.x * .5), y: height * (.5 - screen.y * .5) };
    }
    function hitThrone(x, y) {
        if (!throneMarker()) return false;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        return ray.ray.intersectsBox(throneBounds.setFromObject(stage.throne));
    }

    let width = 1, height = 1, phone = false;
    const at = (slot, x, y, z = 0, scale = 1) => {
        const span = 2 * (DISTANCE - z) * Math.tan(T.MathUtils.degToRad(FOV / 2));
        slot.position.set((x - .5) * span * camera.aspect, (.5 - y) * span, z);
        slot.scale.setScalar(scale);
    };
    const frames = {
        home: [[.413, .826, 0], [.542, .74, -.18], [.324, .842, 0]],
        build: [[.451, .854, 0, .94], [.58, .744, -.1, .98], [.368, .854, 0, .86]],
    };
    const slots = [jamesSlot, knightSlot, dogSlot];
    const stage = { photo: null, throne: null, build: null, work: null, computer: null };
    const travel = { value: 0, velocity: 0 };
    const photoBlend = { value: 0, velocity: 0 };
    const computerBlend = { value: 0, velocity: 0 };
    // On a phone the window steps down to give Rogue his full height, at the speed the window itself moves.
    const guest = { value: 0, velocity: 0 };
    const glassFade = { value: 1, velocity: 0 }, glassCorner = new T.Vector3();
    let diving = false, screenOn = false, watching = false;
    // Which picture is open on the Work wall. Nin brings Rogue out in his real body.
    let featured = null;
    const shrineBox = new T.Box3(), shrinePoint = new T.Vector3();
    const roomOffset = new T.Vector3();
    let safeTop = 0;
    function fitRooms() {
        for (const id of ['work', 'computer']) {
            const room = stage[id];
            if (!room) continue;
            const place = (mesh, x, y, w, h, z) => {
                const span = 2 * (DISTANCE - z) * Math.tan(T.MathUtils.degToRad(FOV / 2));
                const unit = span / height;
                mesh.position.set((x - width / 2) * unit, (height / 2 - y) * unit, z);
                mesh.scale.set(w * unit, h * unit, 1);
            };
            let view = windowPose(id, width, height, safeTop);
            const lean = (other, by) => { view = view.map((value, i) => value + (other[i] - value) * by); };
            if (id === 'computer') lean(screenPose(width, height, safeTop), computerBlend.value);
            else if (guest.value) lean(windowPose(id, width, height, safeTop, true), guest.value);
            room.fit(place, width, height, phone, view, computerBlend.value);
        }
    }
    function screenOffset(id) {
        if (id !== 'work' && id !== 'computer') return 0;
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
    const typing = { value: 1, velocity: 0 }, knightYaw = channel(), knightNod = channel();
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
    function watchScreen(time) {
        const open = computerBlend.value;
        knightSlot.visible = !!knight;
        if (phone) at(knightSlot, .77, .90, .1, .40);
        // He gets smaller as the screen opens: he watches from under its edge and never stands over what is on it.
        else at(knightSlot, .925 - .705 * open, .865 + .125 * open, .12, .74 - .22 * open);
        keyboard.root.visible = false;
        if (!knight) return;
        knight.begin();
        if (!reduce) knight.stand(time, 1.1, .8);
        for (const [side, sign] of [['Left', 1], ['Right', -1]]) knight.turn(`${side}Arm`, 0, 0, sign * .17);
        // Now and then he checks on you over his shoulder.
        const glance = reduce ? 0 : ramp(Math.sin(time * .42), .86, .97);
        // Crossing over, he turns into his walk and takes real steps. Standing, he faces the screen.
        const going = reduce || phone ? 0 : T.MathUtils.clamp(Math.abs(computerBlend.velocity) * .6, 0, 1);
        if (going > .02) knight.walk(open * 2.5, going);
        const facing = T.MathUtils.lerp(-1.15, 2.55, open);
        knight.root.rotation.y = T.MathUtils.lerp(facing, diving ? -Math.PI / 2 : Math.PI / 2, going);
        knight.look((open ? -.12 : -.2) + glance * (open > .5 ? -.75 : .7), -.10 * open + glance * .06, reduce ? 0 : Math.sin(time * .9) * .025);
    }

    function fitSlots(dt) {
        const frame = frames[tab] ?? frames.home;
        for (let i = 0; i < slots.length; i++) {
            let [x, y, z, scale = 1] = frame[i];
            if (phone) {
                x = [.42, .74, .198][i];
                y = [.853, .812, .869][i];
                scale *= [.53, .55, .57][i];
                if (tab === 'build') {
                    x = [.67, .86, .49][i];
                    scale *= .72;
                }
            } else {
                // Pull the crew together when the viewport is wide enough to create extra black margins.
                x = .5 + (x - .5) * Math.min(1.16, 1.6 / camera.aspect);
            }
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
        contact.position.copy(jamesSlot.position);
        contact.position.z += .13;
        contact.position.y -= .008;
        contact.scale.set(phone ? .79 : 1.16, phone ? .82 : 1.22, 1);
        dogContact.position.copy(dogSlot.position);
        dogContact.position.x -= phone ? .016 : .055;
        dogContact.position.z -= .02;
        dogContact.position.y -= .009;
        dogContact.scale.set(phone ? .43 : .67, phone ? .64 : .95, 1);

        if (stage.build) at(stage.build.root, phone ? .31 : .235, phone ? .817 : .789, -.22, phone ? .41 : .87);
        if (stage.throne) at(stage.throne, phone ? .5 : .415, phone ? .872 : .827, 0, phone ? .48 : .97);
        if (stage.throne) stage.throne.position.x -= TRAVEL;
        if (stage.photo) {
            const photoScale = phone ? Math.min(.66, camera.aspect * 1.46) : 1;
            at(stage.photo.root, phone ? .5 : .39, phone ? .871 : .81, 0, photoScale);
            stage.photo.root.position.x += TRAVEL;
        }
    }

    function resize(w, h, top = 0) {
        width = w;
        safeTop = top;
        height = h;
        phone = w <= 760 || w / h < .8;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        // Full-resolution HUD text is DOM, so keep GPU fill bounded on large Retina displays.
        const pixelBudget = 2_600_000;
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(pixelBudget / (w * h)))));
        renderer.setSize(w, h, false);
        camera.clearViewOffset();
        photoOffset = 0;
        placed = viewPlaced = false;
        fitRooms();
    }

    const load = Promise.allSettled([
        models.james('james-j4', 1.62, true, true).then((figure) => {
            current = figure;
            figure.reveal.value = walkPending ? 0 : 1;
            jamesSlot.add(figure.man);
        }),
        models.optional('/james-mock/piknight-rig.glb').then((gl) => {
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
            makeBots(T, gl.scene, shades.length, BOT, (object, i) => fadeCrew(object, i + 1)).forEach((bot, i) => {
                shades[i].bot = bot;
                shades[i].root.add(bot.root);
            });
            part.position.set(0, .345 * BOT, .315 * BOT);
            shades[2].bot.root.add(part);
        }),
    ]).then((results) => {
        castReady = true;
        const rejected = results.filter((r) => r.status === 'rejected');
        rejected.forEach((r) => console.warn('Gate cast member unavailable', r.reason));
        return rejected.length === 0;
    });

    function select(next) {
        const returningHome = next === 'home' && tab !== 'home';
        spirit.pulse();
        tab = next;
        crewAt = reactionAt = null;
        crewActor = -1;
        throneAt = null;
        buildAt = null;
        welding = null;
        if (next !== 'home') skipWalk();
        else if (returningHome) replayWalk();
        if (next === 'photo') photoShot = 'main';
        move = null;
        setPose('stand');
        current?.alive.face('calm');
    }

    async function prepare(id) {
        if (id === 'work' || id === 'computer') {
            return once(id, async () => {
                const { makeWork, makeComputer } = await import('./rooms.js');
                const room = id === 'work' ? await makeWork(T) : makeComputer(T, await models.james('james-j4', 1.62, false, true));
                stage[id] = room;
                room.setTheme(gray);
                room.root.position.x = TRAVEL * DESTINATION[id];
                world.add(room.root);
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
                seatedJames = await models.james('james-j4', 1.62, false, true);
                const throne = props.throne();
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
                const prototype = makePrototype(T);
                const bay = props.buildBay();
                bay.add(prototype.root);
                stage.build = { root: bay, update: prototype.update };
                cast.add(bay);
            });
        }
    }

    // Each piece brings its own thing to the wall, and each is fetched the first time it is opened, never before.
    async function feature(id, wall) {
        featured = id;
        await prepare('work');
        if (id !== 'g-wiki') {
            if (wall?.figure) await once('toys', async () => {
                const { makeToys } = await import('./toys.js');
                const toys = makeToys(T, models, { reduce });
                toys.setTheme(gray);
                stage.work.setToys(toys);
            });
            // Another piece may have been opened while this one was loading.
            if (featured === id) await stage.work.choose(wall);
            return;
        }
        await once('shrine', async () => {
            const { makeShrine } = await import('./shrine.js');
            const shrine = await makeShrine(T, models, { reduce });
            await shrine.ready;
            // The theme may have changed while he was loading.
            shrine.setTheme(gray);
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
        shrineBox.min.set(phone ? -.46 : -.78, 0, -.3); shrineBox.max.set(phone ? 1.1 : .46, 1.12, .4);
        return ray.ray.intersectsBox(shrineBox.applyMatrix4(shrine.root.matrixWorld));
    }
    function shrineMarker() {
        const shrine = stage.work?.shrine;
        if (!shrine?.offered || !stage.work.root.visible || Math.abs(travel.value - DESTINATION.work) > .03) return null;
        // Under the plinth on a computer, beside it on a phone, where the window is right below.
        shrinePoint.set(phone ? -.46 : 0, phone ? .18 : -.12, .3);
        shrine.root.localToWorld(shrinePoint).project(camera);
        // The tag is a fixed 96px and he is not, so beside him it is placed from his edge, not from his middle.
        return { x: width * (.5 + shrinePoint.x * .5) - (phone ? 56 : 0), y: height * (.5 - shrinePoint.y * .5) };
    }
    const swapRogue = () => !!stage.work?.shrine?.swap(lastT);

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

    function setPose(value) {
        fromPose = pose;
        pose = value;
        poseAt = lastT;
    }

    function controls(isFree, dx = 0, dy = 0) {
        free = isFree;
        if (!free) { orbit.fill(0); return; }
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

    function greet(x, y) {
        if (!dog || free || !cast.visible || !dogSlot.visible || Math.abs(travel.value) > .13) return false;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        dogHit.copy(dog.bounds).applyMatrix4(dog.group.matrixWorld);
        if (!ray.ray.intersectsBox(dogHit)) return false;
        if (!reduce) dog.greet();
        return true;
    }

    // One frame of one bot: where it looks, how it steps, how much of it is lit.
    function moveBot(shade, i, dt, { yaw = 0, look = 0, nod = 0, walking = 0, pose = null, weight = 0, light = 0, building = 0, reveal = 1 }) {
        const { bot, root } = shade;
        if (!bot) return;
        const ease = (state, target, rate) => reduce ? (state.velocity = 0, state.value = target) : spring(state, target, dt, rate);
        const t = patrolTime;
        root.rotation.set(0, ease(shade.yaw, yaw, 6), 0);
        bot.begin();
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
            const crossing = i < 2 && (i ? trip > .50 && trip < .78 : trip > .24 && trip < .52);
            const { root } = shade;
            const building = tab === 'build' && !!stage.build;
            root.visible = crossing || ((i < 2 ? trip <= (i ? .50 : .24) : building) && trip > -.28);
            if (!root.visible) { shade.from = null; continue; }
            if (crossing) {
                root.position.set(i ? 6.5 : 3.75, i ? -.60 : -.95, i ? 2.62 : 2.48);
                root.scale.setScalar(i ? .76 : .81);
                shade.from = null;
                moveBot(shade, i, dt, { yaw: i ? -.72 : .67 });
            } else if (building) placeBuilder(shade, i, direction, dt, alive);
            else placeGuard(shade, i, direction, dt, alive);
        }
    }

    // Home: they walk in behind him, take a post on each side, and now and then stretch their legs.
    function placeGuard(shade, i, direction, dt, alive) {
        const { root } = shade;
        const march = walkingAt === null ? Number(!walkPending) : T.MathUtils.clamp((lastT - walkingAt - .22 - i * .16) / 2.85, 0, 1);
        const gone = 1 - march * (1.16 - .16 * march ** 5);
        const spread = ramp(march, .45, 1);
        const post = phone ? (i ? .885 : .115) : .5 + ((i ? .668 : .292) - .5) * Math.min(1.16, 1.6 / camera.aspect);
        const near = phone ? (i ? .60 : .25) : .5 + ((i ? .515 : .311) - .5) * Math.min(1.16, 1.6 / camera.aspect);
        const size = phone ? .29 : .44;
        at(root, near + (post - near) * spread, phone ? .748 : .722, -.86, size);
        const ground = root.position.y;
        // A short walk out and back on a long clock.
        const lap = i ? 19 : 16, clock = (patrolTime + i * 2) % lap;
        const path = (c) => ramp(c, lap - 8, lap - 6) - ramp(c, lap - 2.2, lap - .2);
        const strolling = alive && march === 1 && tab === 'home' && !free;
        const out = strolling ? path(clock) : 0;
        const speed = strolling ? (path(clock + .04) - path(clock - .04)) / .08 : 0;
        // The one on the right walks inwards, behind pi.exe: outwards is where the words are.
        const reach = phone ? -.05 * direction : i ? -.34 : -.46;
        root.position.x += out * reach;
        root.position.z -= gone * 1.9 * (phone ? .6 : 1);
        cover(shade, out * Math.abs(reach) - gone * 1.9 * (phone ? .6 : 1));
        const stepping = Math.min(1, Math.abs(speed) * 2.4);
        const marching = march > 0 && march < 1 ? ramp(march, 0, .07) * (1 - ramp(march, .84, 1)) : 0;
        const gaze = march < 1 ? 0 : gazeAt(post) ?? scanning(i);
        moveBot(shade, i, dt, {
            yaw: -direction * .16 * (1 - stepping) * spread + Math.sign(speed * reach) * 1.2 * stepping,
            look: gaze * (1 - stepping), nod: gazeY === null ? 0 : T.MathUtils.clamp(gazeY * .16, -.14, .14),
            walking: alive ? Math.max(marching, stepping) : 0, reveal: crewRise[i + 1].reveal.value,
        });
        if (tab !== 'home') return;
        shadeFoot(root, floorMarks[i + 1], crewRise[i + 1].reveal.value * (gray ? .8 : .45));
        floorMarks[i + 1].position.y = ground - .013;
    }
    const marched = (i) => walkingAt === null ? Number(!walkPending) : ramp((lastT - walkingAt - .22 - i * .16) / 2.85, .04, .62);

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
            const x = -.84 + place * 1.36;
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
    }

    // Crew: pi.exe and Rogue hold the front. The shadowbots stand back in the dark, eyes lit.
    function placeCrew(time, dt) {
        part.visible = false;
        const x = phone ? [.27, .085, .52, .915] : [.19, .062, .318, .498];
        const y = phone ? [.815, .752, .742, .752] : [.80, .700, .684, .700];
        const z = [.05, -1.35, -1.6, -1.35];
        const scales = phone ? [.60, .33, .33, .33] : [1.40, .70, .70, .70];
        for (const [i, slot] of crewSlots.entries()) {
            const foot = floorMarks[i];
            const selected = i === crewActor;
            at(slot, x[i], y[i], z[i], scales[i]);
            const ground = slot.position.y;
            if (i) {
                const shade = shades[i - 1];
                shade.from = null;
                moveBot(shade, i - 1, dt, {
                    yaw: (.42 - x[i]) * .7, look: selected ? 0 : gazeAt(x[i]) ?? scanning(i - 1),
                    pose: 'salute', weight: salute(selected ? time : null), light: selected ? .85 : 0, reveal: crewRise[i].reveal.value,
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

    function draw(time, dt, save = false, frameMs = 0) {
        lastT = time;
        budget.sample(frameMs);
        if (!budget.low && !reduce) patrolTime += dt;
        if (budget.low || free) skipWalk();
        if (walkPending && current && walkingAt === null && Math.abs(travel.value) < .13) {
            walkingAt = time;
            lastWalkStart = performance.now();
        }
        const elapsed = walkingAt === null ? 0 : time - walkingAt;
        if (walkPending && elapsed >= 2.55) skipWalk(true);
        const u = Math.min(1, elapsed / 2.55);
        const progress = u * (1.18 - .18 * u ** 5);
        const walked = 2.28 * progress;
        const strideWeight = T.MathUtils.smoothstep(u, 0, .13) * (1 - T.MathUtils.smoothstep(u, .81, 1));
        const arrived = walkPending ? 0 : arrivedAt === null ? 1 : T.MathUtils.smoothstep(time - arrivedAt, 0, .64);
        const moveTo = DESTINATION[tab] ?? 0;
        const step = (state, target, rate) => reduce || !viewPlaced ? (state.velocity = 0, state.value = target) : spring(state, target, dt, rate);
        const trip = step(travel, moveTo, 4.6);
        const inCrew = tab === 'crew';
        const homeIdle = tab === 'home' && !free && !walkPending && !reduce && !budget.low;
        const follow = homeIdle && gazeX !== null;
        const headYaw = step(glance, follow ? T.MathUtils.clamp((gazeX + .16) * .25, -.25, .25) : 0, 6);
        const headPitch = step(glancePitch, follow ? T.MathUtils.clamp((gazeY + .17) * .13, -.13, .13) : 0, 6);
        const nudgeX = step(parallaxX, follow ? gazeX * .049 : 0, 4);
        const nudgeY = step(parallaxY, follow ? -gazeY * .029 : 0, 4);
        const scan = patrolTime % 6;
        floorScan.value = homeIdle && scan < 1.4 ? scan * .37 : -1;
        fade.value = arrived;
        const theta = step(turns, tab === 'crew' ? .20 : .03, 7);
        const homeCameraX = step(orbitX, orbit[0], 9), homeCameraY = step(orbitY, orbit[1], 9);
        fitSlots(dt);

        const viewX = TRAVEL * trip + homeCameraX;
        placeRift(time, viewX);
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
            if (stage[id]) stage[id].root.visible = Math.abs(viewX - TRAVEL * DESTINATION[id]) < 7.4;
        }
        if (stage.work?.shrine) {
            const { shrine } = stage.work;
            // He stays put while the camera turns away, and is gone only when nobody can see this wall.
            if (shrineUp()) shrine.arrive(time);
            else if (!stage.work.root.visible) shrine.clear();
            else if (tab === 'work' && !free) shrine.leave(time);
            shrine.update(time, dt);
            stage.work.hang(shrine.plaque());
        }
        if (stage.work?.root.visible) stage.work.update(time, dt, reduce);
        if (stage.computer?.root.visible && !reduce) {
            const { figure } = stage.computer;
            figure.pose('wall');
            figure.breathe(time);
        }
        cast.visible = Math.abs(viewX) < 6.6;
        const wasOpen = computerBlend.value, wasGuest = guest.value;
        step(computerBlend, Number(diving), 9);
        step(guest, Number(phone && featured === 'g-wiki'), 9.5);
        if (guest.value !== wasGuest) fitRooms();
        if (stage.computer) {
            if (computerBlend.value !== wasOpen) fitRooms();
            stage.computer.glass.material.opacity = step(glassFade, screenOn ? 0 : 1, 11);
        }
        // pi.exe walks over to the computer with you: the same knight, standing in the room instead of the cast.
        watching = !!stage.computer?.root.visible && !cast.visible;
        const knightHome = watching ? stage.computer.root : cast;
        if (knightSlot.parent !== knightHome) knightHome.add(knightSlot);
        if (watching) watchScreen(time);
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
            if (tab === 'home') [0, 1].forEach((i) => { crewRise[i + 1].reveal.value = marched(i); });
            placeShades(dt, viewX / TRAVEL);
        }
        if (walkPending) {
            jamesSlot.position.z -= (2.28 - walked) * jamesSlot.scale.x;
            contact.position.z -= (2.28 - walked) * jamesSlot.scale.x;
        }
        contact.material.opacity = walkPending ? .56 * T.MathUtils.smoothstep(u, .09, .6) : 1;
        const power = walkPending ? T.MathUtils.smoothstep(u, .015, .22) :
            arrivedAt === null ? .065 : .065 + .68 * Math.exp(-(time - arrivedAt) * 3.3);
        aura.update(time, walkPending, walkPending ? power : homeIdle ? .082 : 0,
            renderer.getPixelRatio(), reduce, budget.low, walkPending ? 0 : arrived);
        aura.root.visible &&= tab === 'home' && !!current;
        if (cast.visible) {
            if (current && jamesSlot.visible) {
                const mix = reduce ? 1 : Math.min(1, (time - poseAt) / .46);
                current.man.position.y = 0;
                current.pose(fromPose, pose, mix);
                current.man.rotation.y = 0;
                current.reveal.value = walkPending ? T.MathUtils.smoothstep(u, .035, .79) : 1;
                current.energy.value = walkPending ? power * (.72 + .22 * Math.sin(time * 39) + .06 * Math.sin(time * 117)) : power * .34;
                const isStriding = walkPending && walkingAt !== null;
                if (move && time - move.t >= move.end) move = null;
                current.hands?.(!!move);
                if (isStriding || move) {
                    // Both solvers use the original rig frame, before responsive cast placement.
                    current.man.removeFromParent();
                    if (isStriding) current.walk(walked, strideWeight);
                    else {
                        const elapsed = time - move.t;
                        const fadeIn = T.MathUtils.smoothstep(elapsed, 0, .24);
                        const fadeOut = 1 - T.MathUtils.smoothstep(elapsed, Math.max(.24, move.end - .42), move.end);
                        current.alive.dance(move.clip, elapsed, Math.min(fadeIn, fadeOut), 0);
                    }
                    jamesSlot.add(current.man);
                } else if (!reduce && !walkPending) {
                    current.breathe(time);
                    if (homeIdle) current.settle(time, headYaw, headPitch);
                }
                current.man.rotation.y = tab === 'build' ? .67 : walkPending ? 0 : .065;
                if (styleChair) {
                    styleChair.visible = tab === 'style' && (pose === 'lean' || pose === 'seated');
                    styleChair.rotation.y = current.man.rotation.y;
                }
                current.alive.eyes(time * 1000, reduce);
            }
            if (knight && knightSlot.visible) {
                // He types on Home. On Crew he stands ready, and goes back to work when you pick him.
                const work = step(typing, inCrew && crewActor !== 0 ? 0 : 1, 6);
                const left = reduce ? 0 : (.5 + .5 * Math.sin(time * 19)) ** 4 * work;
                const right = reduce ? 0 : (.5 + .5 * Math.sin(time * 23 + 2.1)) ** 4 * work;
                const glanceUp = work > .5 ? ramp(Math.sin(time * .55), .72, .9) : 1;
                const gaze = gazeAt(inCrew ? .2 : phone ? .74 : .55) ?? Math.sin(time * .47) * .45;
                knightDesk.rotation.y = theta;
                knight.begin();
                if (!reduce) knight.stand(time, 1.3, .9);
                for (const [side, sign] of [['Left', 1], ['Right', -1]]) knight.turn(`${side}Arm`, 0, 0, sign * .17 * (1 - work));
                knight.blend('type', work);
                knight.turn('LeftForeArm', left * .10);
                knight.turn('RightForeArm', right * .10);
                knight.turn('Spine1', work * .05, reduce ? 0 : (left - right) * .02);
                knight.look(step(knightYaw, reduce ? 0 : gaze * glanceUp * .8, 5), step(knightNod, work * .20 * (1 - glanceUp), 5), reduce ? 0 : Math.sin(time * 1.3) * .03);
                keyboard.root.visible = work > .04;
                keyboard.root.scale.setScalar(Math.max(.001, work));
                if (!reduce) keyboard.update(left, right);
            }
            if (dog) {
                if (!reduce && dogSlot.visible) dog.update(dt);
                dog.group.rotation.y = .96;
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
        const corridor = Math.abs(Math.sin(Math.PI * trip));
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
        if (photoOffset !== photoView) {
            photoOffset = photoView;
            if (photoView === 0) camera.clearViewOffset();
            else camera.setViewOffset(width, height, width * (phone ? 0 : .105) * photoView,
                -height * (phone ? .155 : .047) * photoView, width, height);
        }
        {
            const withJames = ['home', 'contact', 'style', 'moves', 'on-set'].includes(tab) && jamesSlot.visible && arrived > 0 && !walkPending;
            const onBuild = tab === 'build' && stage.build?.root.visible && arrived > 0;
            const elsewhere = (guideSpot && ['work', 'on-set', 'computer'].includes(tab)) || watching;
            let scan = null, show = withJames || elsewhere, roam = homeIdle;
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
                at(crewAnchor, phone ? .70 : .408, phone ? .70 : .40, .1, 1);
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
                at(crewAnchor, guideSpot[0], guideSpot[1], .55, 1);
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
        camera.lookAt(target);
        viewPlaced = true;
        renderer.render(world, camera);
        if (save) return renderer.domElement;
        return null;
    }

    return {
        load, resize, select, prepare, action, cinema, rogue, controls, draw, greet, roam, replayWalk, screenOffset, hitJames, jamesMarker, hitRift, hitThrone, throneMarker, inspirationMarker, crewMarkers, focusCrew, setTheme, hitComputer, hitStageProp, feature, hitShrine, shrineMarker, swapRogue,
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
        point(x, y) {
            gazeX = x === null ? null : x / width * 2 - 1;
            gazeY = x === null ? null : y / height * 2 - 1;
        },
        info() {
            return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, pixelRatio: renderer.getPixelRatio(),
                width, height, travel: travel.value, free, walking: walkPending, dive: computerBlend.value,
                lowEffects: budget.low, frameTime: budget.average };
        },
    };
}
