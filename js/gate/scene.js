import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { makeModels } from './models.js';
import { makeProps } from './props.js';
import { frameBudget, spring, windowPose } from './logic.js';
import { dissolve, makeAura, makeRise } from './walk-in.js';
import { makeSpirit } from './spirit.js';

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
    const botOutlines = [];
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
        for (const edge of botOutlines) edge.color.set(gray ? '#242329' : '#ffd400');
        stage.work?.setTheme(gray);
        stage.computer?.setTheme(gray);
        stage.photo?.setTheme(gray);
    }
    const cast = new T.Group();
    world.add(cast);

    const jamesSlot = new T.Group(), knightSlot = new T.Group(), dogSlot = new T.Group();
    const shades = [props.robot(), props.robot()];
    const shadeMotion = shades.map(() => ({ value: 0, velocity: 0 }));
    const helper = props.helperBot();
    const crewSlots = [knightSlot, ...shades.map(({ root }) => root), helper];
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
    function skipWalk() {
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
    cast.add(spirit.object);
    const spiritTarget = new T.Vector3(), crewAnchor = new T.Object3D(), buildCenter = new T.Vector3();
    let cinemaOn = false, spiritSize = .5;
    const cinemaBlend = { value: 0, velocity: 0 };
    jamesSlot.add(aura.root);
    fadeCrew(keyboard.root, 0);
    fadeCompany(dogContact);
    shades.forEach(({ root }, i) => fadeCrew(root, i + 1));
    world.add(...shades.map((robot) => robot.root), helper, ...floorMarks);
    fadeCrew(helper, 3);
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
        const visible = cast.visible ? [knightSlot, ...shades.map(({ root }) => root), helper, stage.build?.root] : [];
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
            return { x: width * (.5 + screen.x * .5), y: height * (.5 - screen.y * .5) };
        }).concat([(() => {
            if (!reduce && lastT - crewAt < 4 * .25 + .62) return null;
            spirit.labelPoint(screen).project(camera);
            return { x: width * (.5 + screen.x * .5), y: height * (.5 - screen.y * .5) };
        })()]);
    }
    function cinema(on) { cinemaOn = !!on; }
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
    const monitorCenter = new T.Vector3(), monitorCamera = new T.Vector3();
    let diving = false;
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
    function hitComputer(x, y) {
        if (free || tab !== 'computer' || !stage.computer?.root.visible) return false;
        cursor.set(2 * x / width - 1, 1 - 2 * y / height);
        ray.setFromCamera(cursor, camera);
        return ray.intersectObject(stage.computer.chassis, false).length > 0;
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
    let knight, current, dog, seatedJames, throneRise, throneAt, move, handUniforms, styleChair;
    let pose = 'stand', fromPose = pose, poseAt = 0, lastT = 0, photoOffset = 0;
    const cache = new Map();

    function once(key, build) {
        if (!cache.has(key)) cache.set(key, build().catch((error) => {
            cache.delete(key);
            throw error;
        }));
        return cache.get(key);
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
            current = figure;
            figure.reveal.value = walkPending ? 0 : 1;
            jamesSlot.add(figure.man);
        }),
        models.prop('piknight', 1.10, true, { rim: .76, emission: .44, animate: flexHands }).then((figure) => {
            fadeCrew(figure, 0);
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
            // Each actor needs its own material uniforms so its entrance can run independently.
            const actors = [gl.scene, gl.scene.clone(true)];
            shades.forEach((robot, i) => {
                const object = actors[i];
                object.updateMatrixWorld(true);
                const reach = { value: 0 }, eye = { value: 1 };
                const bodies = [];
                object.traverse((o) => { if (o.isMesh) bodies.push(o); });
                bodies.forEach((mesh) => {
                    const { map } = mesh.material;
                    mesh.geometry.computeBoundingBox();
                    const { min, max } = mesh.geometry.boundingBox;
                    const midX = ((min.x + max.x) * .5).toFixed(7);
                    const lowY = min.y.toFixed(7), range = (max.y - min.y).toFixed(7);
                    // Build's existing weld reach uses the same deformation in the body and ink.
                    const attachWeld = (material, body = false) => {
                        const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
                        material.onBeforeCompile = (shader, renderer) => {
                            compile.call(material, shader, renderer);
                            shader.uniforms.gateReach = reach;
                            shader.vertexShader = 'uniform float gateReach;\n' + shader.vertexShader
                                .replace('#include <project_vertex>', `
                                    if (gateReach > 0.) {
                                        float level = (position.y - ${lowY}) / ${range};
                                        float hand = smoothstep(.12, .26, abs(position.x - ${midX}) / ${range})
                                            * smoothstep(.23, .44, level) * (1. - smoothstep(.47, .62, level));
                                        transformed.z += gateReach * ${range} * .20 * hand;
                                        transformed.y += gateReach * ${range} * .16 * hand;
                                    }
                                    #include <project_vertex>
                                `);
                            if (body) {
                                shader.uniforms.gateEye = eye;
                                shader.vertexShader = 'varying float gateBotHeight;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
                                    #include <begin_vertex>
                                    gateBotHeight = (position.y - ${lowY}) / ${range};
                                `);
                                shader.fragmentShader = 'uniform float gateEye; varying float gateBotHeight;\n' + shader.fragmentShader;
                            }
                        };
                        material.customProgramCacheKey = () => `${key}-gate-bot-${lowY}-${range}`;
                    };
                    const shade = new T.MeshStandardMaterial({ map, roughness: .9 });
                    shade.onBeforeCompile = (shader) => {
                        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
                            #include <emissivemap_fragment>
                            float violet = smoothstep(.027, .18, diffuseColor.b - diffuseColor.g);
                            float eyeMask = smoothstep(.56, .62, gateBotHeight) * (1. - smoothstep(.83, .87, gateBotHeight));
                            float blink = mix(1., gateEye, eyeMask);
                            totalEmissiveRadiance += violet * blink * vec3(.84, .17, 1.65);
                            diffuseColor.rgb *= mix(1., blink, violet * eyeMask * .75);
                        `).replace('#include <dithering_fragment>', `
                            #include <dithering_fragment>
                            float shadow = smoothstep(-.62, .8, normalize(vNormal).x);
                            gl_FragColor.rgb *= mix(.36, 1., shadow) * mix(1., blink, violet * eyeMask * .72);
                        `);
                    };
                    mesh.material = shade;
                    const width = .012 / mesh.getWorldScale(new T.Vector3()).x;
                    const edge = new T.MeshBasicMaterial({ color: gray ? '#242329' : '#ffd400', side: T.BackSide, toneMapped: false });
                    botOutlines.push(edge);
                    edge.onBeforeCompile = (shader) => {
                        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${width.toFixed(6)};`);
                    };
                    edge.customProgramCacheKey = () => `gate-caution-${width.toFixed(6)}`;
                    attachWeld(shade, true);
                    attachWeld(edge);
                    mesh.add(new T.Mesh(mesh.geometry, edge));
                });
                fadeCrew(object, i + 1);
                robot.root.clear();
                robot.root.add(object);
                robot.animate = (_yaw, _sway, amount) => { reach.value = amount; };
                robot.blink = (amount) => { eye.value = amount; };
            });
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

    function placeShades(dt, trip) {
        for (const [i, robot] of shades.entries()) {
            const direction = i ? 1 : -1;
            const crossing = i ? trip > .50 && trip < .78 : trip > .24 && trip < .52;
            const { root } = robot;
            root.visible = crossing || (trip <= (i ? .50 : .24) && trip > -.28);
            if (!root.visible) continue;
            root.rotation.x = root.rotation.z = 0;
            robot.blink(1);
            if (crossing) {
                root.position.set(i ? 6.5 : 3.75, i ? -.60 : -.95, i ? 2.62 : 2.48);
                root.scale.setScalar(i ? .76 : .81);
                root.rotation.y = i ? -.72 : .67;
            } else if (tab === 'build' && stage.build) {
                const bay = stage.build.root;
                const working = welding?.side === i;
                const cycle = working ? welding.cycle : 0;
                const reach = T.MathUtils.smoothstep(cycle, .12, .55) * (1 - T.MathUtils.smoothstep(cycle, .62, 1.22));
                root.position.copy(bay.position);
                root.position.x += direction * bay.scale.x * ((phone ? .66 : .78) - .20 * reach);
                root.position.y += bay.scale.y * .17;
                root.position.z += bay.scale.z * (.27 - .12 * reach);
                root.scale.setScalar(bay.scale.x * .52);
                root.rotation.y = -direction * (1.04 + .27 * reach);
                root.rotation.z = -direction * .095 * reach;
                robot.animate(-direction * .32 * reach, Math.sin(cycle * 13) * .2 * reach, reach);
                shadeFoot(root, floorMarks[i + 1], .72);
                continue;
            } else {
                const x = phone ? (i ? .91 : .10) : (i ? .872 : .247);
                at(root, x, phone ? .745 : .71, -.68, phone ? .305 : .42);
                root.rotation.y = -direction * .30;
            }
            robot.animate(0, 0, 0);
            if (!crossing && !free && cast.visible) {
                const ground = root.position.y;
                patrol(robot, i, dt, phone ? (i ? .91 : .10) : (i ? .872 : .247), tab === 'home' ? 1 : .25);
                if (tab === 'home' && !walkPending) {
                    shadeFoot(root, floorMarks[i + 1], fade.value * .7);
                    floorMarks[i + 1].position.y = ground - .013;
                }
            }
        }
    }

    function shadeFoot(robot, mark, opacity) {
        mark.material.color.setHex(0xffffff);
        mark.position.copy(robot.position);
        mark.position.y -= .013;
        mark.material.opacity = opacity;
        mark.scale.set(robot.scale.x * 1.08, robot.scale.y * 1.18, 1);
        mark.visible = opacity > .001;
    }

    function patrol(robot, i, dt, screenX, radius) {
        if (reduce || budget.low) return;
        const { root } = robot;
        const t = patrolTime;
        const phase = t * (i ? .31 : .39) + (i ? 2.5 : .2);
        const stride = Math.sin(phase);
        root.position.x += stride * (phone ? .10 : .27) * radius;
        root.position.z += (1 - Math.cos(phase)) * .070 * radius;

        const sweep = Math.sin(t * (i ? .82 : .68) + i * 2.3);
        const scanning = Math.max(0, Math.sin(t * (i ? .41 : .36) + i * 1.1)) ** 6;
        const aim = gazeX === null ? 1.39 : (gazeX + 1);
        const focus = T.MathUtils.clamp((aim - screenX * 2) * .97, -.78, .78);
        const turn = Math.cos(phase) * .32 + focus * (1 - .72 * scanning) + sweep * .45 * scanning;
        root.rotation.y = spring(shadeMotion[i], turn, dt, 5);

        const hop = Math.max(0, Math.sin(t * (i ? .88 : 1.14) + (i ? 2.6 : .5))) ** 29;
        const aerial = Math.sin(t * (i ? 3.8 : 4.6) + i * 1.8);
        root.position.y += hop * root.scale.y * .12 + (1 + aerial) * .005 * radius;
        root.rotation.x = hop * -.086 + aerial * .024 * (1 + scanning);
        root.rotation.z = sweep * .12 * scanning + aerial * .025;
        robot.animate(0, aerial * .12, 0);

        const blink = ((t + (i ? 3.1 : 1.5)) % (i ? 6.7 : 4.9)) / .17;
        robot.blink(blink < 1 ? 1 - .97 * Math.sin(Math.PI * blink) ** .65 : 1);
    }

    function focusCrew(actor) {
        crewActor = actor;
        reactionAt = null;
    }

    function placeCrew(time, dt) {
        const x = phone ? [.163, .39, .62, .84] : [.19, .30, .41, .52];
        const scales = phone ? [.57, .32, .34, .28] : [1.21, .68, .74, .51];
        for (const [i, slot] of crewSlots.entries()) {
            const foot = floorMarks[i];
            at(slot, x[i], phone ? .809 : .777, i % 2 ? .03 : -.12, scales[i]);
            if (i) slot.rotation.y = (1.8 - i) * .23;
            slot.rotation.x = slot.rotation.z = 0;
            const ground = slot.position.y;
            if (i === 1 || i === 2) {
                const shade = shades[i - 1];
                shade.blink(1);
                shade.animate(0, 0, 0);
                if (time - crewAt > i * .25 + .62) patrol(shade, i - 1, dt, x[i], phone ? .30 : .48);
            }
            foot.position.copy(slot.position);
            foot.position.y = ground;
            const selected = i === crewActor;
            foot.scale.set(scales[i] * (selected ? 1.28 : .95), scales[i] * (selected ? 1.42 : 1.12), 1);
            foot.material.color.setHex(selected ? 0xe5b9ff : 0xffffff);
            const reach = crewRise[i].update(slot, time - crewAt, i * .25, renderer.getPixelRatio(), reduce, budget.low);
            foot.visible = slot.visible;
            foot.material.opacity = reach * (selected ? 1 : .73);
            if (selected && reach === 1 && !reduce && !budget.low) {
                reactionAt ??= time;
                const phase = Math.min(1, (time - reactionAt) / .76);
                const turn = Math.sin(Math.PI * phase);
                slot.rotation.y += turn * (i % 2 ? -.29 : .29);
                slot.rotation.z += turn * Math.sin(phase * Math.PI * 4) * .075;
            }
        }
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
        const theta = step(turns, tab === 'crew' ? -.68 : .03, 7);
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
        if (stage.computer?.root.visible && !reduce) {
            const { figure } = stage.computer;
            figure.pose('wall');
            figure.breathe(time);
        }
        cast.visible = Math.abs(viewX) < 6.6;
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
        helper.visible = false;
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
            if (!arrived) shades.forEach(({ root }) => { root.visible = false; });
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
        const monitorView = budget.low
            ? (computerBlend.velocity = 0, computerBlend.value = Number(diving))
            : step(computerBlend, Number(diving), 13);
        if (stage.computer && monitorView > 0) {
            const { chassis } = stage.computer;
            chassis.getWorldPosition(monitorCenter);
            monitorCenter.z += .071;
            const halfHeight = Math.min(chassis.scale.y, chassis.scale.x / camera.aspect) / 2;
            const distance = halfHeight / Math.tan(T.MathUtils.degToRad(FOV / 2));
            monitorCamera.copy(monitorCenter).z += distance * .98;
            camera.position.lerp(monitorCamera, monitorView);
            target.lerp(monitorCenter, monitorView);
        }
        {
            const withJames = ['home', 'contact', 'style', 'moves', 'on-set'].includes(tab) && jamesSlot.visible && arrived > 0 && !walkPending;
            const onBuild = tab === 'build' && stage.build?.root.visible && arrived > 0;
            let scan = null, show = withJames;
            if (inCrew) {
                at(crewAnchor, phone ? .91 : .365, phone ? .615 : .325, .1, 1);
                spiritTarget.copy(crewAnchor.position);
                spiritSize = phone ? .2 : .36;
                show = crewAt !== null;
            } else if (onBuild) {
                const sc = stage.build.root.scale.x;
                buildCenter.copy(stage.build.root.position);
                buildCenter.y += .85 * sc;
                const a = time * 1.15;
                spiritTarget.set(buildCenter.x + Math.cos(a) * .95 * sc, buildCenter.y + Math.sin(a * .8) * .32 * sc, buildCenter.z + Math.sin(a) * .6 * sc + .3);
                spiritSize = .44 * sc;
                scan = { center: buildCenter, scale: sc, sweep: (time * .45) % 1 };
                show = true;
            } else {
                spiritTarget.set(phone ? jamesBounds.min.x - .1 : jamesBounds.min.x - .5, phone ? jamesBounds.max.y * 1.06 : jamesBounds.max.y * .86, .1)
                    .multiplyScalar(jamesSlot.scale.x).add(jamesSlot.position);
                spiritSize = (phone ? .34 : .5) * jamesSlot.scale.x * .95;
            }
            spirit.update({ target: spiritTarget, size: spiritSize, visible: cast.visible && !free && show, flaring: inCrew && crewActor === 4,
                time, dt, reduce, low: budget.low, scan });
        }
        camera.lookAt(target);
        viewPlaced = true;
        renderer.render(world, camera);
        if (save) return renderer.domElement;
        return null;
    }

    return {
        load, resize, select, prepare, action, cinema, controls, draw, greet, roam, replayWalk, screenOffset, hitJames, jamesMarker, hitRift, hitThrone, throneMarker, inspirationMarker, crewMarkers, focusCrew, setTheme, hitComputer, hitStageProp,
        dive(active) { diving = active; },
        diveAt(target) { return computerBlend.value === target && (target === 0 || Math.abs(travel.value + 2) < .13); },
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
