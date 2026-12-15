import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { makeModels } from './models.js';
import { makeProps } from './props.js';
import { spring, windowPose } from './logic.js';
import { dissolve, makeAura } from './walk-in.js';

const TRAVEL = 10;
const DESTINATION = { photo: 1, 'on-set': -1, work: 2, computer: -2 };
const FOV = 34;
const DISTANCE = 5;
// Azimuth, camera rise and distance from the pair.
const SHOT_VIEW = {
    main: [0, .10, 5.15], close: [-.14, .20, 4.45], full: [.05, .17, 5.55],
    side: [-.90, .16, 5.35], back: [2.63, .19, 5.35],
};

export function createScene(canvas, reduce, walkIn) {
    let renderer;
    try {
        renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch {
        return null;
    }
    renderer.setClearColor('#000000', 1);
    const world = new T.Scene();
    const camera = new T.PerspectiveCamera(FOV, 1, .08, 34);
    const white = new T.DirectionalLight('#fff1f6', 1.65);
    const rim = new T.DirectionalLight('#a447ff', 1.55);
    white.position.set(2, 4, 6);
    rim.position.set(-2, 3, -4);
    const fill = new T.HemisphereLight('#dbc9ef', '#35134f', 1.1);
    world.add(white, rim, fill);
    const models = makeModels(T);
    const props = makeProps(T);
    const cast = new T.Group();
    world.add(cast);

    const jamesSlot = new T.Group(), knightSlot = new T.Group(), dogSlot = new T.Group();
    const shades = [props.robot(), props.robot()];
    const helper = props.helperBot();
    const crewSlots = [knightSlot, ...shades.map(({ root }) => root), helper];
    const floorMarks = crewSlots.map(() => props.blob());
    const crewRise = { value: 0, velocity: 0 };
    const fade = { value: walkIn ? 0 : 1 };
    const crewLights = shades.map(() => {
        const light = new T.PointLight('#cba7ff', 0, 1.7, 2);
        light.visible = false;
        world.add(light);
        return light;
    });
    const keyboard = props.keyboard();
    const aura = makeAura(T);
    const faded = new WeakSet();
    function fadeCompany(group) {
        group.traverse(({ material }) => {
            if (!material || faded.has(material)) return;
            faded.add(material);
            dissolve(material, fade);
        });
    }
    let walkPending = walkIn, walkingAt = null, arrivedAt = null;
    function skipWalk() {
        if (!walkPending) return;
        walkPending = false;
        arrivedAt = lastT;
    }
    const contact = props.blob(), dogContact = props.blob();
    const knightDesk = new T.Group();
    cast.add(jamesSlot, knightSlot, dogSlot, contact, dogContact);
    jamesSlot.add(aura.root);
    fadeCompany(keyboard.root);
    fadeCompany(dogContact);
    shades.forEach(({ root }) => fadeCompany(root));
    world.add(...shades.map((robot) => robot.root), helper, ...floorMarks);
    fadeCompany(helper);
    knightSlot.add(knightDesk);
    knightDesk.add(keyboard.root);
    keyboard.root.position.set(.009, .267, .205);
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

    const throneBounds = new T.Box3(), screen = new T.Vector3();
    function crewMarkers() {
        if (tab !== 'crew' || free || crewRise.value < .68) return [];
        return floorMarks.map((floor) => {
            screen.copy(floor.position);
            screen.y -= .08;
            screen.z += .14;
            screen.project(camera);
            return { x: width * (.5 + screen.x * .5), y: height * (.5 - screen.y * .5) };
        });
    }
    function throneMarker() {
        if (!stage.throne?.visible || !free) return null;
        screen.set(0, .24, .42);
        stage.throne.localToWorld(screen).project(camera);
        if (Math.abs(screen.x) > .77 || Math.abs(screen.y) > .9) return null;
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
            room.fit(place, width, height, phone, windowPose(id, width, height, safeTop));
        }
    }
    function screenOffset(id) {
        if (id !== 'work' && id !== 'computer') return 0;
        roomOffset.set(TRAVEL * DESTINATION[id], 0, -.31).project(camera);
        return width * roomOffset.x / 2;
    }
    const crewLight = { value: 0, velocity: 0 };
    const turns = { value: 0, velocity: 0 };
    const orbitX = { value: 0, velocity: 0 }, orbitY = { value: 0, velocity: 0 };
    const orbit = [0, 0];
    const castBlend = slots.map(() => Array.from({ length: 4 }, () => ({ value: 0, velocity: 0 })));
    const angles = SHOT_VIEW.main.map((value) => ({ value, velocity: 0 }));
    const photoTarget = new T.Vector3(), photoCamera = new T.Vector3(), target = new T.Vector3();
    let placed = false, viewPlaced = false;
    let free = false, tab = 'home', photoShot = 'main';
    let knight, current, original, dog, monarch, move, handUniforms, styleChair;
    let pose = 'stand', fromPose = pose, poseAt = 0, lastT = 0, photoOffset = 0;
    const cache = new Map();

    function once(key, build) {
        if (!cache.has(key)) cache.set(key, build().catch((error) => {
            cache.delete(key);
            throw error;
        }));
        return cache.get(key);
    }
    const getMonarch = () => once('monarch', () => models.james('monarch', 1.66));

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

        if (stage.build) at(stage.build, phone ? .265 : .235, phone ? .817 : .789, -.22, phone ? .41 : .87);
        if (stage.throne) at(stage.throne, phone ? .5 : .415, phone ? .872 : .827, 0, phone ? .57 : .97);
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

    function flexHands(mesh, { ink }, group) {
        // Bring the rigid model's lowered hands forward onto the keyboard in its rest pose.
        const bind = mesh.matrixWorld.clone();
        const inverse = bind.clone().invert();
        const press = new T.Vector3(0, -.021, .005).applyMatrix3(new T.Matrix3().setFromMatrix4(inverse));
        const positions = mesh.geometry.attributes.position;
        const p = new T.Vector3(), smooth = T.MathUtils.smoothstep;
        for (let i = 0; i < positions.count; i++) {
            p.fromBufferAttribute(positions, i).applyMatrix4(bind);
            const arm = smooth(Math.abs(p.x), .105, .143) * smooth(p.z, -.073, .032)
                * smooth(p.y, .165, .235) * (1 - smooth(p.y, .27, .432));
            p.y += .062 * arm;
            p.z += .148 * arm;
            p.applyMatrix4(inverse);
            positions.setXYZ(i, p.x, p.y, p.z);
        }
        positions.needsUpdate = true;
        mesh.geometry.computeBoundingBox();
        mesh.geometry.computeBoundingSphere();
        const bounds = new T.Box3().setFromObject(group);
        const low = bounds.min, high = bounds.max;
        const keys = { value: new T.Vector2() };
        // PiKnight ships as one static mesh. Use its rest-space position to move only the
        // two forward hand areas. Run the exact same deformation in the ink pass.
        for (const mat of [mesh.material, ink]) {
            const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
            mat.onBeforeCompile = (shader, render) => {
                before(shader, render);
                Object.assign(shader.uniforms, { gateKeys: keys, gateTypeBind: { value: bind } });
                shader.vertexShader = `
                    uniform vec2 gateKeys;
                    uniform mat4 gateTypeBind;
                    varying float gateKnightHeight;
                    varying float gateKnightFront;
                ` + shader.vertexShader.replace('#include <begin_vertex>', `
                    #include <begin_vertex>
                    vec3 p = (gateTypeBind * vec4(position, 1.)).xyz;
                    gateKnightHeight = p.y;
                    gateKnightFront = (p.z - ${low.z.toFixed(5)}) / ${(high.z - low.z).toFixed(5)};
                    float hand = smoothstep(.10, .138, abs(p.x)) * smoothstep(.09, .175, p.z);
                    hand *= smoothstep(.225, .28, p.y) * (1. - smoothstep(.335, .417, p.y));
                    float key = p.x < 0. ? gateKeys.x : gateKeys.y;
                    transformed += vec3(${press.x.toFixed(6)}, ${press.y.toFixed(6)}, ${press.z.toFixed(6)}) * hand * key;
                `);
                shader.fragmentShader = 'varying float gateKnightHeight;\nvarying float gateKnightFront;\n' + shader.fragmentShader.replace('#include <dithering_fragment>', `
                    float gateShadow = smoothstep(.015, .24, gateKnightHeight);
                    gl_FragColor.rgb *= mix(.72, 1., gateShadow);
                `);
                if (mat === mesh.material) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
                    #include <emissivemap_fragment>
                    float eye = smoothstep(.50, .57, gateKnightHeight / ${high.y.toFixed(5)});
                    eye *= 1. - smoothstep(.69, .74, gateKnightHeight / ${high.y.toFixed(5)});
                    eye *= smoothstep(.46, .72, gateKnightFront) * smoothstep(.55, .83, diffuseColor.b);
                    totalEmissiveRadiance += eye * vec3(.45, .12, 1.);
                `);
            };
            mat.customProgramCacheKey = () => `${key()}-gate-type`;
        }
        handUniforms = keys.value;
    }

    const load = Promise.allSettled([
        models.james('james-j4', 1.62, true, true).then((figure) => {
            current = original = figure;
            figure.reveal.value = walkPending ? 0 : 1;
            jamesSlot.add(figure.man);
        }),
        models.prop('piknight', 1.10, true, { rim: .76, emission: .44, animate: flexHands }).then((figure) => {
            fadeCompany(figure);
            knight = figure;
            knightDesk.add(figure);
        }),
        models.dog().then((figure) => {
            fadeCompany(figure.group);
            dog = figure;
            dogSlot.add(dog.group);
        }),
        models.optional('/assets/gate/shadowbot.glb', 1.53).then((gl) => {
            if (!gl) return;
            // Caution edges while the site is under construction: a yellow back-face hull per mesh.
            const bodies = [];
            gl.scene.updateMatrixWorld(true);
            gl.scene.traverse((o) => { if (o.isMesh) bodies.push(o); });
            bodies.forEach((o) => {
                const width = .012 / o.getWorldScale(new T.Vector3()).x;
                const edge = new T.MeshBasicMaterial({ color: '#ffd400', side: T.BackSide, toneMapped: false });
                edge.onBeforeCompile = (shader) => {
                    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${width.toFixed(6)};`);
                };
                edge.customProgramCacheKey = () => `gate-caution-${width.toFixed(6)}`;
                const hull = new T.Mesh(o.geometry, edge);
                hull.name = 'caution';
                o.add(hull);
            });
            gl.scene.traverse((mesh) => {
                if (!mesh.isMesh || mesh.name === 'caution' || !mesh.material.map) return;
                const { map } = mesh.material;
                mesh.material.dispose();
                const shade = new T.MeshStandardMaterial({ map, roughness: .9 });
                shade.onBeforeCompile = (shader) => {
                    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
                        #include <emissivemap_fragment>
                        float violet = smoothstep(.027, .18, diffuseColor.b - diffuseColor.g);
                        totalEmissiveRadiance += violet * vec3(.84, .17, 1.65);
                    `).replace('#include <dithering_fragment>', `
                        #include <dithering_fragment>
                        float shadow = smoothstep(-.62, .8, normalize(vNormal).x);
                        gl_FragColor.rgb *= mix(.36, 1., shadow);
                    `);
                };
                mesh.material = shade;
            });
            fadeCompany(gl.scene);
            shades.forEach((robot, i) => {
                // Keep two independently animated slots with an override as well.
                const object = i ? gl.scene.clone(true) : gl.scene;
                robot.root.clear();
                robot.root.add(object);
                if (!gl.animations.length) return;
                robot.mixer = new T.AnimationMixer(object);
                robot.mixer.clipAction(gl.animations[0]).play();
            });
        }),
    ]).then((results) => {
        const rejected = results.filter((r) => r.status === 'rejected');
        rejected.forEach((r) => console.warn('Gate cast member unavailable', r.reason));
        return rejected.length === 0;
    });

    function select(next) {
        tab = next;
        if (next !== 'home') skipWalk();
        if (next === 'photo') photoShot = 'main';
        move = null;
        setPose('stand');
        current?.alive.face('calm');
        if (next !== 'style') changeFit(original);
    }

    async function prepare(id) {
        if (id === 'work' || id === 'computer') {
            return once(id, async () => {
                const { makeWork, makeComputer } = await import('./rooms.js');
                const room = id === 'work' ? await makeWork(T) : makeComputer(T);
                stage[id] = room;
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
                world.add(photo.root);
            });
        }
        if (id === 'on-set') {
            return once(id, async () => {
                monarch = await getMonarch();
                stage.throne = props.throne();
                const seat = new T.Group();
                seat.position.set(0, -.025, .18);
                seat.add(monarch.man);
                monarch.pose('throne');
                stage.throne.add(seat);
                world.add(stage.throne);
            });
        }
        if (id === 'build') {
            return once(id, async () => {
                stage.build = await props.buildBay();
                cast.add(stage.build);
            });
        }
    }

    function changeFit(figure) {
        if (!figure || current === figure) return;
        current?.man.removeFromParent();
        current = figure;
        jamesSlot.add(figure.man);
    }

    async function action(id, stillCurrent = () => true) {
        await load;
        if (!stillCurrent()) return;
        if (id === 'timbs' || id === 'j4') {
            const figure = id === 'timbs' ? await once('timbs', () => models.james('james', 1.62, true, true)) : original;
            if (stillCurrent()) changeFit(figure);
        } else if (['stand', 'crouch', 'lean', 'seated'].includes(id)) {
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
        if (!dog || reduce || free || !cast.visible || !dogSlot.visible || Math.abs(travel.value) > .13) return;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        dogHit.copy(dog.bounds).applyMatrix4(dog.group.matrixWorld);
        if (ray.ray.intersectsBox(dogHit)) dog.greet();
    }

    function placeShades(time, dt, trip, lit) {
        for (const [i, robot] of shades.entries()) {
            const direction = i ? 1 : -1;
            const crossing = i ? trip > .50 && trip < .78 : trip > .24 && trip < .52;
            const { root, head } = robot;
            const light = crewLights[i];
            root.visible = crossing || (trip <= (i ? .50 : .24) && trip > -.28);
            light.visible = root.visible && !crossing && lit > .015;
            if (!root.visible) continue;
            if (crossing) {
                root.position.set(i ? 6.5 : 3.75, i ? -.60 : -.95, i ? 2.62 : 2.48);
                root.scale.setScalar(i ? .76 : .81);
                root.rotation.y = i ? -.72 : .67;
            } else if (tab === 'build' && stage.build) {
                root.position.copy(stage.build.position);
                root.position.x += direction * stage.build.scale.x * .76;
                root.position.y += stage.build.scale.y * .17;
                root.position.z += stage.build.scale.z * .25;
                root.scale.setScalar(stage.build.scale.x * .44);
                root.rotation.y = -direction * .57;
            } else {
                const x = phone ? (i ? .91 : .10) : (i ? .872 : .247);
                const cx = phone ? (i ? .865 : .145) : (i ? .58 : .238);
                const y = phone ? .745 : .71;
                const size = phone ? .305 : .42;
                at(root, T.MathUtils.lerp(x, cx, lit), y + lit * (phone ? .07 : .105), -.68 + lit * .95, size + .13 * lit);
                root.rotation.y = -direction * (.30 + lit * .12);
            }
            if (!reduce) {
                const base = root.position.y;
                robot.step(time * 7.5 + i * 2, Math.sin(lit * Math.PI));
                root.position.y = base + root.position.y + Math.sin(time * 1.2 + i) * .008;
                head.rotation.y = Math.sin(time * .9 + i) * .18;
                robot.mixer?.update(dt);
            }
            light.position.copy(root.position);
            light.position.x -= direction * .22;
            light.position.y += .45;
            light.position.z += .52;
            light.intensity = lit * 1.8;
        }
    }

    function placeCrew(time, rise) {
        const x = phone ? [.17, .39, .61, .82] : [.19, .30, .41, .52];
        const scales = phone ? [.62, .36, .39, .28] : [1.21, .68, .74, .51];
        for (const [i, slot] of crewSlots.entries()) {
            const reach = T.MathUtils.smoothstep(rise, i * .07, .97);
            const foot = floorMarks[i];
            at(slot, x[i], phone ? .809 : .777, i % 2 ? .03 : -.12, scales[i]);
            foot.position.copy(slot.position);
            foot.scale.set(scales[i] * .95, scales[i] * 1.12, 1);
            foot.material.opacity = reach * .84;
            slot.visible = reach > .01;
            slot.position.y -= (.48 + .54 * scales[i]) * (1 - reach);
            if (i) slot.rotation.y = (1.8 - i) * .23 + (reduce ? 0 : Math.sin(time * 1.5 + i) * .045);
        }
    }

    function draw(time, dt, save = false, frameMs = 0) {
        lastT = time;
        if (walkPending && current && walkingAt === null) walkingAt = time;
        const elapsed = walkingAt === null ? 0 : time - walkingAt;
        if (walkPending && elapsed >= 2.55) skipWalk();
        const u = Math.min(1, elapsed / 2.55);
        const progress = u * (1.18 - .18 * u ** 5);
        const walked = 2.28 * progress;
        const strideWeight = T.MathUtils.smoothstep(u, 0, .13) * (1 - T.MathUtils.smoothstep(u, .81, 1));
        const arrived = walkPending ? 0 : arrivedAt === null ? 1 : T.MathUtils.smoothstep(time - arrivedAt, 0, .64);
        const moveTo = DESTINATION[tab] ?? 0;
        const step = (state, target, rate) => reduce || !viewPlaced ? (state.velocity = 0, state.value = target) : spring(state, target, dt, rate);
        const trip = step(travel, moveTo, 4.6);
        const lit = step(crewLight, tab === 'crew' ? 1 : 0, 5);
        const rise = step(crewRise, tab === 'crew' ? 1 : 0, 4.7);
        const inCrew = tab === 'crew';
        fade.value = inCrew ? T.MathUtils.smoothstep(rise, .06, .85) : arrived;
        const theta = step(turns, tab === 'crew' ? -.68 : .03, 7);
        const homeCameraX = step(orbitX, orbit[0], 9), homeCameraY = step(orbitY, orbit[1], 9);
        fitSlots(dt);

        const viewX = TRAVEL * trip + homeCameraX;
        const photoVisible = !!stage.photo && Math.abs(viewX - TRAVEL) < 6.6;
        stage.photo?.setVisible(photoVisible);
        if (stage.throne) stage.throne.visible = Math.abs(viewX + TRAVEL) < 6.6;
        for (const id of ['work', 'computer']) {
            if (stage[id]) stage[id].root.visible = Math.abs(viewX - TRAVEL * DESTINATION[id]) < 7.4;
        }
        cast.visible = Math.abs(viewX) < 6.6;
        if (stage.build) stage.build.visible = tab === 'build';
        jamesSlot.visible = contact.visible = !inCrew;
        dogSlot.visible = dogContact.visible = !inCrew && tab !== 'build' && arrived > 0;
        knightSlot.visible = !inCrew && tab !== 'build' && arrived > 0;
        helper.visible = tab === 'build' && !!stage.build && cast.visible;
        if (helper.visible) {
            at(helper, phone ? .34 : .35, phone ? .83 : .79, .14, phone ? .29 : .52);
            helper.rotation.y = .2;
        }
        floorMarks.forEach((floor) => { floor.visible = inCrew && rise > .01; });
        placeShades(time, dt, viewX / TRAVEL, lit);
        if (inCrew && cast.visible) placeCrew(time, rise);
        else if (inCrew) floorMarks.forEach((floor) => { floor.visible = false; });
        else if (!arrived) shades.forEach(({ root }) => { root.visible = false; });
        if (walkPending) {
            jamesSlot.position.z -= (2.28 - walked) * jamesSlot.scale.x;
            contact.position.z -= (2.28 - walked) * jamesSlot.scale.x;
        }
        contact.material.opacity = walkPending ? .56 * T.MathUtils.smoothstep(u, .09, .6) : 1;
        const power = walkPending ? T.MathUtils.smoothstep(u, .015, .22) :
            arrivedAt === null ? .065 : .065 + .68 * Math.exp(-(time - arrivedAt) * 3.3);
        aura.update(time, frameMs, walkPending, power, renderer.getPixelRatio(), reduce);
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
                    const breath = Math.sin(time * 1.55) * .017;
                    current.B.Spine1?.rotateX(breath);
                    current.B.Head?.rotateY(.08 + Math.sin(time * .85) * .065);
                }
                current.man.rotation.y = tab === 'build' ? .67 : walkPending ? 0 : .065;
                if (styleChair) {
                    styleChair.visible = tab === 'style' && (pose === 'lean' || pose === 'seated');
                    styleChair.rotation.y = current.man.rotation.y;
                }
                current.alive.eyes(time * 1000, reduce);
            }
            if (knight && knightSlot.visible) {
                knightDesk.rotation.y = theta;
                knight.rotation.set(reduce ? 0 : Math.sin(time * 9) * .012, 0, reduce ? 0 : Math.sin(time * 6) * .016);
            }
            if (!reduce && handUniforms && knightSlot.visible) {
                const typing = 1 - lit * .95;
                const left = (.5 + .5 * Math.sin(time * 19)) ** 4 * typing;
                const right = (.5 + .5 * Math.sin(time * 23 + 2.1)) ** 4 * typing;
                handUniforms.set(left, right);
                keyboard.update(left, right);
            }
            if (dog) {
                if (!reduce && dogSlot.visible) dog.update(dt);
                dog.group.rotation.y = .96;
            }
        }
        if (photoVisible && Math.abs(trip - 1) < .12) stage.photo.update(time * 1000, tab === 'photo');
        const photoMix = step(photoBlend, tab === 'photo' && !free ? 1 : 0, 7);
        const photoView = photoVisible ? photoMix * (1 - T.MathUtils.smoothstep(Math.abs(trip - 1), .02, .32)) : 0;
        const view = SHOT_VIEW[photoShot];
        for (let i = 0; i < 3; i++) step(angles[i], view[i], 7);
        const [yaw, up, distance] = angles.map((angle) => angle.value);
        // The camera travels past the edge of the cast before the shoot or throne comes into view.
        // The same path is sampled in reverse on exit, even if interrupted partway through.
        const corridor = Math.abs(Math.sin(Math.PI * trip));
        const camX = viewX, camY = homeCameraY + corridor * .23;
        camera.position.set(camX, camY, DISTANCE - corridor * 1.1);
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
        camera.lookAt(target);
        viewPlaced = true;
        renderer.render(world, camera);
        if (save) return renderer.domElement;
        return null;
    }

    return {
        load, resize, select, prepare, action, controls, draw, greet, roam, skipWalk, screenOffset, hitJames, jamesMarker, hitThrone, throneMarker, crewMarkers,
        shot(name) { photoShot = name; },
        info() {
            return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, pixelRatio: renderer.getPixelRatio(),
                width, height, travel: travel.value, free, walking: walkPending, lowEffects: aura.low };
        },
    };
}
