import { GLTFLoader } from '../studio/vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../studio/vendor/meshopt_decoder.module.js';
import { STORMY_URL, TAP_SEQUENCE } from '../studio/stormy.js';
import { bringAlive } from '../studio/alive.js';
import { dissolve, makeHood, makeOpenHood } from './walk-in.js';
import { fetchHood, sewHood } from './hood.js';
import { solver } from './rig.js';

/** `paint` turns a photographed texture into one that sits beside drawn figures. Without it the texture stays as it is. */
export function makeModels(T, { paint = (map) => map } = {}) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const ramp = new T.DataTexture(new Uint8Array([92, 136, 188, 255]), 4, 1, T.RedFormat);
    ramp.minFilter = ramp.magFilter = T.NearestFilter;
    ramp.unpackAlignment = 1;
    ramp.needsUpdate = true;
    const outlines = new Map();
    // The light in the room: which colour falls on everybody's edges, and from how many sides. The wall sets it.
    const mood = { tint: { value: v(.69, .17, 1) }, hood: { value: v(.48, .21, .84) }, both: { value: 0 } };
    let gray = false;
    function setTheme(useGray) {
        gray = useGray;
        for (const [ink, color] of outlines) ink.color.set(gray ? '#25232a' : color);
    }

    /** `fine`: two heights in the mesh. Under the first the line is a quarter as wide: small folds, like toes, have no room for it. */
    function inkHull(mesh, width, scale, color, fine = null) {
        const ink = new T.MeshBasicMaterial({ color: gray ? '#25232a' : color, side: T.BackSide });
        outlines.set(ink, color);
        ink.onBeforeCompile = (shader) => {
            shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
                `#include <begin_vertex>\n transformed += normalize(normal) * ${(width / scale).toFixed(6)}${fine ? ` * mix(.25, 1., smoothstep(${fine[0].toFixed(3)}, ${fine[1].toFixed(3)}, position.y))` : ''};`);
        };
        ink.customProgramCacheKey = () => `gate-width-${width / scale}-${fine}`;
        let hull;
        if (mesh.isSkinnedMesh) {
            hull = new T.SkinnedMesh(mesh.geometry, ink);
            hull.bind(mesh.skeleton, mesh.bindMatrix);
            hull.bindMode = mesh.bindMode;
            mesh.frustumCulled = hull.frustumCulled = false;
            hull.position.copy(mesh.position);
            hull.quaternion.copy(mesh.quaternion);
            hull.scale.copy(mesh.scale);
            mesh.parent.add(hull);
        } else {
            hull = new T.Mesh(mesh.geometry, ink);
            mesh.add(hull);
        }
        return { ink, hull };
    }

    // His black clothes. A lamp up and to the left of the visitor gives every fold a lit side and a dark side, each with a
    // hard edge like drawn cloth, and the picture behind him lights his outline.
    const CLOTH = `
        vec3 facing = normalize(vNormal);
        float key = dot(facing, normalize(vec3(-.46, .62, .64)));
        float edge = 1. - abs(dot(facing, normalize(vViewPosition)));
        float side = mix(.32 + .68 * smoothstep(-.3, .85, -facing.x), 1., gateBoth);
        float black = 1. - smoothstep(.10, .22, dot(diffuseColor.rgb, vec3(.3, .59, .11)));
        // Cloth stretched between a raised arm and his side faces us flat: that is not an outline, so it does not light up.
        vec3 plane = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
        side *= smoothstep(.14, .52, 1. - abs(dot(plane, normalize(vViewPosition))));
        gl_FragColor.rgb *= mix(1., mix(.60, 1., smoothstep(-.02, .06, key)), black);
        gl_FragColor.rgb += black * (.010 + smoothstep(.74, .79, key) * vec3(.062, .060, .076));`;
    function clothe(material, energy, { rim, hood = false, plain = false }) {
        material.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, { gateRim: energy, gateTint: mood.tint, gateBoth: mood.both });
            if (hood) shader.vertexShader = 'attribute vec3 gateCloth; varying vec3 cloth;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n cloth = gateCloth;');
            shader.fragmentShader = `${hood ? 'varying vec3 cloth;' : ''} uniform float gateRim, gateBoth; uniform vec3 gateTint;\n` + shader.fragmentShader.replace('#include <dithering_fragment>', `
                #include <dithering_fragment>
                ${CLOTH}
                ${plain ? `// Charcoal stays charcoal: the lamps in here are violet, and only the light on his edges may show it.
                float brown = smoothstep(.20, .45, (diffuseColor.r - diffuseColor.b) / (diffuseColor.r + .0005));
                gl_FragColor.rgb = mix(gl_FragColor.rgb, dot(gl_FragColor.rgb, vec3(.30, .59, .11)) * vec3(.940, .995, 1.075), (1. - brown) * .92);` : ''}
                float glow = smoothstep(${hood ? '.50, .86' : '.48, .96'}, edge) * side * (${rim.toFixed(3)} + gateRim * .57);
                ${hood ? `
                gl_FragColor.rgb *= mix(.50, 1., smoothstep(.10, .75, cloth.r));
                gl_FragColor.rgb += cloth.b * (.045 + .22 * smoothstep(-.35, .7, facing.y + .5 * -facing.x)) * gateTint;
                float outside = smoothstep(.30, .72, cloth.g);
                gl_FragColor.rgb *= outside; glow *= outside * smoothstep(.04, .40, cloth.r);` : ''}
                gl_FragColor.rgb += glow * gateTint;`);
        };
        material.customProgramCacheKey = () => `gate-cloth-${rim}-${hood}-${plain}`;
    }

    function style(mesh, { rim = .24, emission = .31, width = .005, scale = 1, energy = { value: 0 }, line = '#130b1a', black = false, plain = false, fur = false, thin = false, fine, ink = true } = {}) {
        const source = mesh.material;
        const map = source.map;
        mesh.material = new T.MeshToonMaterial({ map, gradientMap: ramp, emissive: '#ffffff', emissiveMap: map,
            emissiveIntensity: emission, color: source.color });
        source.dispose();
        mesh.material.onBeforeCompile = (shader) => {
            shader.uniforms.gateRim = energy;
            shader.uniforms.gateTint = mood.tint;
            shader.uniforms.gateBoth = mood.both;
            shader.fragmentShader = 'uniform float gateRim, gateBoth; uniform vec3 gateTint;\n' + shader.fragmentShader.replace('#include <dithering_fragment>', `
                #include <dithering_fragment>
                float rim = smoothstep(.48, .96, 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))));
                float side = mix(.32 + .68 * smoothstep(-.3, .85, -normalize(vNormal).x), 1., gateBoth);
                ${thin ? `
                // A small hand that faces us flat is not an outline: it stays dark and only its edge lights up.
                vec3 plane = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
                side *= smoothstep(.16, .60, 1. - abs(dot(plane, normalize(vViewPosition))));` : ''}
                ${fur ? `
                float lamp = dot(normalize(vNormal), normalize(vec3(-.46, .62, .64)));
                gl_FragColor.rgb *= mix(vec3(.50, .46, .52), vec3(1.), smoothstep(.16, .20, lamp)) * (1. + .20 * smoothstep(.76, .80, lamp));` : ''}
                gl_FragColor.rgb += rim * side * gateTint * (${rim.toFixed(3)} + gateRim * .57);
            `);
        };
        mesh.material.customProgramCacheKey = () => `gate-rim-${rim}-${fur}-${thin}`;
        if (black) clothe(mesh.material, energy, { rim, plain });
        return ink ? inkHull(mesh, width, scale, line, fine) : {};
    }

    function fit(object, size, byHeight = true) {
        const b = new T.Box3().setFromObject(object);
        const s = b.getSize(v());
        object.scale.multiplyScalar(size / (byHeight ? s.y : Math.max(s.x, s.z)));
        b.setFromObject(object);
        const center = b.getCenter(v());
        object.position.add(v(-center.x, -b.min.y, -center.z));
    }

    async function prop(name, size, byHeight = true, options = {}) {
        const object = (await loader.loadAsync(`/james-mock/${name}.glb`)).scene;
        fit(object, size, byHeight);
        const group = new T.Group();
        group.add(object);
        const meshes = [];
        object.updateMatrixWorld(true);
        object.traverse((mesh) => { if (mesh.isMesh) meshes.push(mesh); });
        for (const mesh of meshes) {
            const scale = mesh.getWorldScale(v()).x;
            if (options.outline === false) {
                const { map } = mesh.material;
                mesh.material.dispose();
                mesh.material = new T.MeshToonMaterial({ map, gradientMap: ramp, emissive: '#fff', emissiveMap: map, emissiveIntensity: .35 });
            } else {
                const layers = style(mesh, { ...options, scale });
                options.animate?.(mesh, layers, group);
            }
        }
        return group;
    }

    async function dog() {
        const gl = await loader.loadAsync(STORMY_URL);
        const root = gl.scene;
        fit(root, .47);
        const group = new T.Group();
        group.add(root);
        const meshes = [];
        root.updateMatrixWorld(true);
        root.traverse((mesh) => { if (mesh.isMesh) meshes.push(mesh); });
        for (const mesh of meshes) {
            if (mesh.material.map) mesh.material.map = paint(mesh.material.map);
            // Drawn like his clothes: the same lamp, and a hard edge between its lit side and its dark side.
            style(mesh, { scale: mesh.getWorldScale(v()).x, width: .0070, emission: .30, rim: .5, fur: true, fine: [-.62, -.30] });
        }
        const mixer = new T.AnimationMixer(root);
        const actions = new Map(gl.animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
        const habits = [['lie', 6.5], ['sit', 3.8], ['happy', 0]];
        let active, queue = [], idleFor = 0, habit = 0, hold = 0;
        function play(name) {
            const next = actions.get(name);
            if (!next) return;
            next.reset().setLoop(name === 'idle' || name === 'walk' ? T.LoopRepeat : T.LoopOnce, Infinity);
            next.clampWhenFinished = true;
            if (active && active !== next) next.crossFadeFrom(active, .24, false);
            next.play();
            active = next;
        }
        mixer.addEventListener('finished', ({ action }) => {
            if (action !== active) return;
            const next = queue.shift();
            if (next) play(next);
            else if (!hold) {
                idleFor = 0;
                play('idle');
            }
        });
        play('idle');
        mixer.update(0);
        root.updateMatrixWorld(true);
        // The bind pose is standing. Ground and hit-test the evaluated idle pose.
        const bounds = new T.Box3();
        for (const mesh of meshes) {
            if (mesh.isSkinnedMesh) mesh.computeBoundingBox();
            bounds.union((mesh.boundingBox ?? mesh.geometry.boundingBox).clone().applyMatrix4(mesh.matrixWorld));
        }
        root.position.y -= bounds.min.y;
        bounds.translate(v(0, -bounds.min.y, 0)).expandByScalar(.018);
        const bone = (name) => root.getObjectByName(name);
        return {
            group, bounds,
            /** What stands on the floor and what it carries: the mirror in the floor follows them. */
            paws: ['tripo0_Left_Limb_4', 'tripo0_Right_Limb_4', 'tripo1_Left_Limb_3', 'tripo1_Right_Limb_3'].map(bone), trunk: ['tripoSpine_0', 'tripoSpine_3'].map(bone),
            /** At his heels: how many times its own pace, or nought to stand. */
            trot(pace) {
                const walking = active === actions.get('walk');
                if (pace && !walking) {
                    hold = idleFor = 0;
                    queue = [];
                    play('walk');
                } else if (!pace && walking) play('idle');
                if (pace) active.timeScale = Math.min(3, Math.max(.6, pace));
            },
            greet() {
                hold = 0;
                idleFor = 0;
                queue = TAP_SEQUENCE.slice(1);
                play(TAP_SEQUENCE[0]);
            },
            update(dt) {
                mixer.update(dt);
                if (hold && active.time >= active.getClip().duration) {
                    hold = Math.max(0, hold - dt);
                    if (!hold) play('idle');
                }
                if (active === actions.get('idle')) {
                    idleFor += dt;
                    if (idleFor >= 14 + habit * 3) {
                        const [clip, pause] = habits[habit];
                        habit = (habit + 1) % habits.length;
                        hold = pause;
                        idleFor = 0;
                        play(clip);
                    }
                }
            },
        };
    }

    // hood: true closes it over his face, 'half' rests it on the back of his head.
    async function james(name, height = 1.62, face = false, hooding = false) {
        const hood = hooding === true;
        // Asked for now, so it arrives with him and not after him.
        if (hood) fetchHood(loader).catch(() => {});
        const root = (await loader.loadAsync(`/james-mock/${name}.glb`)).scene;
        const man = new T.Group();
        man.add(root);
        const B = {};
        let skin;
        root.traverse((o) => {
            if (o.name.startsWith('mixamorig')) B[o.name.replace(/^mixamorig:?/, '')] = o;
            if (o.isSkinnedMesh) skin = o;
        });
        const wp = (n) => B[n].getWorldPosition(v());
        const front = wp('LeftToeBase').sub(wp('LeftFoot'));
        root.rotateY(-Math.atan2(front.x, front.z));
        root.scale.multiplyScalar(height * .97 / wp('HeadTop_End').y);
        root.updateMatrixWorld(true);
        root.position.y -= new T.Box3().setFromObject(root, true).min.y;
        const reveal = { value: 1, floor: { value: -100 } }, energy = { value: 0 };
        const { ink } = style(skin, { scale: skin.getWorldScale(v()).x, rim: hood ? .80 : hooding ? .64 : .58, energy, black: hood, ...(hooding === 'half' ? { line: '#7a35d6', width: .006 } : hooding ? { line: '#0d0912', width: .006 } : {}) });
        const rest = Object.values(B).map((bone) => [bone, bone.quaternion.clone(), bone.position.clone()]);
        const reset = () => {
            for (const [bone, q, p] of rest) {
                bone.quaternion.copy(q);
                bone.position.copy(p);
            }
        };
        const hips = wp('Hips'), hipY = hips.y, hx = Math.abs(wp('LeftUpLeg').x), fy = wp('LeftFoot').y;
        const sides = [['Left', 1], ['Right', -1]];

        const { aim, limb } = solver(T, B), turnTo = new T.Quaternion();
        const arm = (side, ...args) => limb(side, ...args);
        const leg = (side, ...args) => limb(side, ...args, false);
        const drop = (y) => B.Hips.position.copy(B.Hips.parent.worldToLocal(wp('Hips').setY(y)));
        const snap = () => ({ hip: B.Hips.position.clone(), q: Object.values(B).map((bone) => bone.quaternion.clone()) });

        function pockets(which = sides) {
            const hip = wp('Hips');
            for (const [side, sign] of which) {
                const pocket = hip.clone().add(v(sign * .116, -.050, .043));
                arm(side, pocket, v(sign * .93, .06, -.57), v(-sign * .32, -1, -.38));
            }
        }
        const figure = { man, B, skin, ink, reset, hipY, reveal, energy };
        if (face) figure.alive = bringAlive(T, figure);
        if (hood) {
            const neck = skin.worldToLocal(wp('Neck')), cut = neck.y - .008, unit = 1 / skin.getWorldScale(v()).x;
            // The cloth on his shoulders goes on up under the collar. His neck does not.
            const shoulder = (i) => attributes.position.getY(i) < cut + .046 * unit && Math.hypot(attributes.position.getX(i) - neck.x, attributes.position.getZ(i) - neck.z) > .098 * unit;
            const { index, attributes } = skin.geometry;
            // His hands come last in the list of triangles, the right one at the very end, so a hand in a pocket is not drawn.
            const body = [], hands = { Left: [], Right: [] };
            const owner = skin.skeleton.bones.map(({ name }) => /(Left|Right)Hand/.exec(name)?.[1]);
            const hand = (vertex) => {
                const weight = { Left: 0, Right: 0 };
                for (let j = 0; j < 4; j++) {
                    const side = owner[attributes.skinIndex.getComponent(vertex, j)];
                    if (side) weight[side] += attributes.skinWeight.getComponent(vertex, j);
                }
                return weight.Left > .55 ? 'Left' : weight.Right > .55 ? 'Right' : null;
            };
            for (let i = 0; i < index.count; i += 3) {
                const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
                if ([a, b, c].some((i) => attributes.position.getY(i) >= cut && !shoulder(i))) continue;
                const [one, two, three] = [a, b, c].map(hand);
                (hands[one && (one === two || one === three) ? one : two === three ? two : null] ?? body).push(a, b, c);
            }
            skin.geometry.setIndex(new T.BufferAttribute(new index.array.constructor([...body, ...hands.Left, ...hands.Right]), 1));
            /** Which hands are out of his pockets: none, his left, or both. */
            figure.hands = (shown) => skin.geometry.setDrawRange(0, body.length + (shown ? hands.Left.length : 0) + (shown === 'both' ? hands.Right.length : 0));
            figure.hands(null);
            dissolve(skin.material, reveal, energy);
            dissolve(ink, reveal, energy);
            try {
                const cap = await sewHood(T, loader, figure);
                // The plain cloth of his hoodie, read from its own picture, so the two are one garment.
                cap.material = new T.MeshToonMaterial({ color: '#222021', gradientMap: ramp, emissive: '#222021', emissiveIntensity: .31 });
                clothe(cap.material, energy, { rim: 1.02, hood: true });
                const { ink: seam } = inkHull(cap, .005, skin.getWorldScale(v()).x, '#0d0912');
                dissolve(cap.material, reveal, energy);
                dissolve(seam, reveal, energy);
            } catch {
                // Without the file he still has a hood: the drawn one.
                makeHood(T, B.Head, reveal, energy, mood.hood);
            }
        }
        if (hooding === 'half') {
            // Purple ink belongs to the clothes. His face keeps the dark line the rest of the shoot has.
            const chin = skin.worldToLocal(wp('Head')).y, before = ink.onBeforeCompile, key = ink.customProgramCacheKey();
            ink.onBeforeCompile = (shader) => {
                before(shader);
                shader.vertexShader = 'varying float gateFace;\n' + shader.vertexShader.replace('#include <project_vertex>',
                    `#include <project_vertex>\n gateFace = step(${chin.toFixed(5)}, position.y);`);
                shader.fragmentShader = 'varying float gateFace;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
                    '#include <opaque_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.075, .043, .10), step(.5, gateFace));');
            };
            ink.customProgramCacheKey = () => `${key}-face`;
            // Size it to his head and hair, read from the skin itself in the pose it was bound in.
            const box = new T.Box3(), point = v(), neck = wp('Neck').y;
            for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
                skin.getVertexPosition(i, point).applyMatrix4(skin.matrixWorld);
                if (point.y > neck + .05) box.expandByPoint(point);
            }
            makeOpenHood(T, B.Head, box, neck);
        }
        const feet = sides.map(([, sign]) => v(sign * .116 + hips.x, fy, hips.z + .02));
        const poses = {};
        for (const name of ['stand', 'shootUp', 'crouch', 'seated', 'lean', 'throne', 'wall']) {
            reset();
            if (['seated', 'lean', 'throne'].includes(name)) {
                drop(.71);
                leg('Left', v(hx * 1.6, .35, .40), v(0, 1, .4), v(.25, -.15, 1));
                leg('Right', v(-hx * 1.6, .35, .40), v(0, 1, .4), v(-.25, -.15, 1));
            }
            if (name === 'wall') {
                drop(hipY - .045);
                B.Hips.position.copy(B.Hips.parent.worldToLocal(wp('Hips').add(v(-.034, 0, .045))));
                aim(B.Spine, B.Spine1, v(.065, 1, -.29));
                aim(B.Neck, B.Head, v(.08, 1, .08));
                leg('Right', v(-.125, fy, .145), v(-.12, 0, 1), v(-.18, -.57, 1));
                leg('Left', v(.16, .39, -.30), v(.31, 0, 1), v(.10, 1, .21));
            }
            if (name === 'crouch') {
                drop(hipY * .43);
                leg('Left', v(hx * 2.1, fy, .2), v(.35, 1, .8), v(.35, -.12, 1));
                leg('Right', v(-hx * 2.1, fy, .2), v(-.35, 1, .8), v(-.35, -.12, 1));
            }
            if (name === 'shootUp') {
                const head = wp('Head');
                arm('Left', v(.1, head.y - .13, head.z + .27), v(1, -.6, 0), v(-.7, .5, .3));
                arm('Right', v(-.1, head.y - .13, head.z + .27), v(-1, -.6, 0), v(.7, .5, .3));
            } else if (hood) {
                if (name === 'lean') B.Spine.rotateX(.18);
                pockets();
                if (name === 'stand') sides.forEach(([side, sign], i) => {
                    leg(side, feet[i], v(sign * .12, 0, 1), v(sign * .10, -.57, 1));
                });
            } else if (['crouch', 'lean', 'throne'].includes(name)) {
                if (name === 'lean') B.Spine.rotateX(.18);
                for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
                    const knee = wp(side + 'Leg');
                    arm(side, knee.add(v(0, .06, -.03)), v(sign, -.3, -.2), v(0, -.7, .6));
                }
            } else {
                const chest = wp('Spine2');
                arm('Left', chest.clone().add(v(-.055, -.06, .17)), v(1, -.55, .15), v(-.55, .2, -1));
                arm('Right', chest.clone().add(v(.055, -.11, .14)), v(-1, -.55, .15), v(.55, .05, -1));
            }
            for (const side of ['Left', 'Right']) for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
                for (const i of [1, 2, 3]) B[side + 'Hand' + f + i]?.rotateX(.43);
            }
            poses[name] = snap();
        }
        figure.pose = (from, to = from, weight = 1) => {
            const a = poses[from], b = poses[to];
            B.Hips.position.copy(a.hip).lerp(b.hip, weight);
            rest.forEach(([bone], i) => bone.quaternion.copy(a.q[i]).slerp(b.q[i], weight));
        };
        if (hood) figure.walk = (distance, weight) => {
            const phase = distance / 1.12;
            const swing = Math.sin(phase * Math.PI * 2);
            B.Hips.rotateY(swing * .075 * weight);
            B.Spine.rotateY(-swing * .064 * weight);
            B.Spine1.rotateX(.06 * weight);
            drop(hipY - (.04 + .023 * Math.cos(phase * Math.PI * 4)) * weight);
            for (const [i, [side, sign]] of sides.entries()) {
                const progress = (phase + i * .5) % 1;
                const swingT = T.MathUtils.clamp((progress - .55) / .45, 0, 1);
                const lift = Math.sin(swingT * Math.PI);
                const stride = progress < .55 ? .308 - progress * 1.12 : -.308 + .616 * T.MathUtils.smoothstep(swingT, 0, 1);
                leg(side, feet[i].clone().add(v(0, lift * .105 * weight, stride * weight)),
                    v(sign * .13, 0, 1), v(sign * .10, -.57 - lift * .47 * weight, 1));
            }
            pockets();
        };
        figure.breathe = (time) => {
            const breath = Math.sin(time * 1.55);
            B.Spine1?.rotateX(breath * .014);
            B.Spine2?.rotateZ(Math.sin(time * .94) * .009);
            B.Head?.rotateY(Math.sin(time * .82) * .039);
            B.Head?.rotateZ(Math.sin(time * 1.17) * .016);
        };
        if (hood) figure.settle = (time, yaw, pitch) => {
            const shift = Math.sin(time * .69) * .022 + Math.sin(time * .33) * .011;
            B.Spine.rotateZ(shift);
            B.Spine1.rotateZ(-shift * .35);
            B.Spine2.rotateY(Math.sin(time * 1.09 + .6) * .021);
            B.Neck.rotateZ(-shift * .5);
            B.Head.rotateY(yaw);
            B.Head.rotateX(pitch + Math.sin(time * 1.41 - .8) * .017);
        };
        // His left hand out of its pocket: js/gate/gestures.js says where it is, and his back and knees go with it. His feet stay
        // where they are, unless he is on them.
        if (hood) figure.reach = ({ at, elbow, palm, thumb, curl, fan, turn, roll, nod, look, dip, lift, strength }, standing = true) => {
            const now = wp('LeftHand');
            if (standing) {
                drop(wp('Hips').y - dip * strength);
                sides.forEach(([side, sign], i) => leg(side, feet[i], v(sign * .12, 0, 1), v(sign * .10, -.57, 1)));
            }
            for (const [bone, part] of [['Spine', .30], ['Spine1', .34], ['Spine2', .30]]) {
                B[bone].rotateY(turn * part * strength);
                B[bone].rotateZ(roll * part * strength);
            }
            B.Neck.rotateX(nod * .4 * strength);
            B.Head.rotateY((look - turn * .55) * strength);
            B.Head.rotateX(nod * .6 * strength);
            B.LeftShoulder.rotateZ(lift * strength);
            pockets([sides[1]]);
            arm('Left', now.lerp(v(...at), strength), v(...elbow), v(...palm));
            // Which way the thumb points, half of it turned in the forearm, where a real arm does it.
            const along = v(...palm).normalize(), flat = (to) => to.addScaledVector(along, -to.dot(along)).normalize();
            const from = flat(wp('LeftHandThumb1').sub(wp('LeftHand'))), to = flat(v(...thumb)), twist = Math.atan2(along.dot(v().crossVectors(from, to)), from.dot(to)) * strength;
            const spin = (bone, axis, angle) => bone.quaternion.premultiply(turnTo.setFromAxisAngle(axis.applyQuaternion(bone.parent.getWorldQuaternion(turnTo).invert()), angle));
            spin(B.LeftForeArm, wp('LeftHand').sub(wp('LeftForeArm')).normalize(), twist * .5);
            aim(B.LeftHand, B.LeftHandMiddle1, along);
            const left = flat(wp('LeftHandThumb1').sub(wp('LeftHand')));
            spin(B.LeftHand, along.clone(), Math.atan2(along.dot(v().crossVectors(left, to)), left.dot(to)) * strength);
            for (const [finger, wide] of [['Thumb', 1.5], ['Index', 1], ['Middle', .15], ['Ring', -.7], ['Pinky', -1.5]]) {
                for (const i of [1, 2, 3]) B[`LeftHand${finger}${i}`]?.rotateX((finger === 'Thumb' ? .45 : i === 1 ? .8 : 1.15) * (curl - .43) * strength);
                B[`LeftHand${finger}1`]?.rotateZ(wide * fan * strength);
            }
        };
        figure.pose('stand');
        return figure;
    }

    async function optional(url, size) {
        // An absent override is expected. A HEAD also avoids parsing any HTML fallback.
        try {
            const response = await fetch(url, { method: 'HEAD' });
            if (!response.ok || response.headers.get('content-type')?.includes('text/html')) return null;
            const gl = await loader.loadAsync(url);
            if (size) fit(gl.scene, size);
            return gl;
        } catch (error) {
            console.warn(`Gate could not open ${url}`, error);
            return null;
        }
    }
    return { james, prop, dog, optional, style, setTheme, mood };
}
