// The rigged crew: the shadowbots and pi.exe. Both use Mixamo bone names, so one small set of
// hinge helpers drives every move, and every move is code: no clips to download.
import { FOLD, solver } from './rig.js';

const SIDES = [['Left', 1], ['Right', -1]];

// Skinned meshes share their skeleton when cloned, so each copy needs its own bones bound again.
export function cloneRigged(T, source) {
    const copy = source.clone(true), from = [], to = [];
    source.traverse((node) => from.push(node));
    copy.traverse((node) => to.push(node));
    to.forEach((node, i) => {
        if (!node.isSkinnedMesh) return;
        const { skeleton, bindMatrix } = from[i];
        node.bind(new T.Skeleton(skeleton.bones.map((bone) => to[from.indexOf(bone)]), skeleton.boneInverses), bindMatrix);
    });
    return copy;
}

/** `swagger`: how wide he swings his arms and lifts his knees.
 * `curl`: how far his fingers are bent while they do nothing. A flat open hand looks like a glove on a stick. */
export function makeActor(T, object, height, curl = 0, swagger = 1) {
    const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const root = new T.Group();
    root.add(object);
    const B = {}, skins = [];
    object.traverse((node) => {
        if (node.name.startsWith('mixamorig')) B[node.name.replace(/^mixamorig:?/, '')] = node;
        if (node.isSkinnedMesh) skins.push(node);
    });
    root.updateMatrixWorld(true);
    const wp = (name) => B[name].getWorldPosition(v());
    const toe = wp('LeftToeBase').sub(wp('LeftFoot')).add(wp('RightToeBase').sub(wp('RightFoot')));
    object.rotateY(-Math.atan2(toe.x, toe.z));
    root.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(object, true);
    object.scale.multiplyScalar(height / (box.max.y - box.min.y));
    root.updateMatrixWorld(true);
    box.setFromObject(object, true);
    object.position.y -= box.min.y;
    root.updateMatrixWorld(true);
    skins.forEach((mesh) => { mesh.frustumCulled = false; });
    if (curl) for (const [side] of SIDES) ['Index', 'Middle', 'Ring', 'Pinky'].forEach((finger, k) => {
        for (const joint of [1, 2, 3]) B[`${side}Hand${finger}${joint}`]?.rotateX(curl * (.8 + k * .14) * FOLD[side]);
    });

    // Hinges turn around the figure's own axes (x = nod, y = turn, z = lean), whatever way the
    // rig oriented the bone, by carrying the turn through the parent's resting orientation.
    const bones = Object.values(B);
    const rest = bones.map((bone) => [bone, bone.quaternion.clone(), bone.position.clone()]);
    const frames = new Map(bones.map((bone) => {
        const parent = bone.parent.getWorldQuaternion(new T.Quaternion());
        return [bone, [parent, parent.clone().invert()]];
    }));
    const e = new T.Euler(0, 0, 0, 'YXZ'), q = new T.Quaternion(), hip = v();
    const hipRest = B.Hips.position.clone(), lift = B.Hips.parent.getWorldScale(v()).y;
    function begin() {
        for (const [bone, rotation, position] of rest) {
            bone.quaternion.copy(rotation);
            bone.position.copy(position);
        }
    }
    function turn(name, x = 0, y = 0, z = 0) {
        const bone = B[name];
        if (!bone) return;
        const [parent, inverse] = frames.get(bone);
        q.setFromEuler(e.set(x, y, z));
        bone.quaternion.premultiply(q.multiply(parent).premultiply(inverse));
    }
    // Raise or drop the pelvis, in fractions of the figure's height.
    function drop(amount) {
        hip.set(0, amount * height / lift, 0).applyQuaternion(frames.get(B.Hips)[1]);
        B.Hips.position.copy(hipRest).add(hip);
    }
    const { limb } = solver(T, B);
    // Roll an arm around its own length until the thumb points this way. Left alone, the palms face the visitor and the thumbs stick out.
    function roll(side, thumb) {
        root.updateMatrixWorld(true);
        const wrist = wp(`${side}Hand`), along = wp(`${side}HandMiddle1`).sub(wrist).normalize();
        const flat = (to) => to.addScaledVector(along, -to.dot(along)).normalize();
        const now = flat(wp(`${side}HandThumb2`).sub(wrist)), goal = flat(thumb.clone());
        const angle = Math.atan2(now.clone().cross(goal).dot(along), now.dot(goal));
        for (const [name, share] of [['ForeArm', .45], ['Hand', .55]]) {
            const bone = B[side + name], parent = bone.parent.getWorldQuaternion(new T.Quaternion());
            const axis = name === 'Hand' ? along : wrist.clone().sub(wp(`${side}ForeArm`)).normalize();
            bone.quaternion.premultiply(parent.clone().invert().multiply(new T.Quaternion().setFromAxisAngle(axis, angle * share)).multiply(parent));
            root.updateMatrixWorld(true);
        }
    }
    const poses = {};
    // Solve a pose once while the figure stands alone at the origin, then only blend to it.
    function learn(name, build) {
        begin();
        root.updateMatrixWorld(true);
        build({ turn, limb, roll, wp, v });
        poses[name] = bones.map((bone) => bone.quaternion.clone());
        begin();
        root.updateMatrixWorld(true);
    }
    function blend(name, weight) {
        if (weight <= .001) return;
        poses[name].forEach((rotation, i) => bones[i].quaternion.slerp(rotation, weight));
    }
    function walk(phase, weight) {
        const a = phase * Math.PI * 2, s = Math.sin(a);
        for (const [side, sign] of SIDES) {
            const swing = s * sign;
            const raise = Math.max(0, Math.cos(a) * sign);
            turn(`${side}UpLeg`, -swing * .62 * weight - raise * .30 * swagger * weight);
            turn(`${side}Leg`, (raise * .85 * swagger + .10) * weight);
            turn(`${side}Foot`, (swing * .30 - raise * .20) * weight);
            if (swagger > 1) {
                // Short arms: bent at the elbow all the way and close to him, they only go forward and back.
                turn(`${side}Arm`, (swing * .42 + .10) * weight, 0, sign * .05 * weight);
                turn(`${side}ForeArm`, (-.42 + Math.min(0, swing) * .18) * weight);
            } else {
                turn(`${side}Arm`, swing * .55 * weight);
                turn(`${side}ForeArm`, -.30 * weight + Math.min(0, swing) * .25 * weight);
            }
        }
        turn('Hips', 0, s * .13 * weight, Math.cos(a) * .055 * weight);
        turn('Spine', .07 * weight, -s * .16 * weight, -Math.cos(a) * .045 * weight);
        drop((Math.abs(s) * -.020 + .006) * weight);
    }
    function stand(time, seed = 0, amount = 1) {
        const breath = Math.sin(time * 1.7 + seed), sway = Math.sin(time * .62 + seed * 2.1);
        turn('Spine', breath * .018 * amount, 0, sway * .030 * amount);
        turn('Spine1', breath * .015 * amount);
        turn('Hips', 0, 0, -sway * .022 * amount);
        for (const [side, sign] of SIDES) {
            turn(`${side}Arm`, breath * .03 * amount, 0, sign * (.02 + breath * .035) * amount);
            turn(`${side}UpLeg`, 0, 0, sway * .022 * amount);
        }
        drop((breath - 1) * .0022 * amount);
    }
    function look(yaw, pitch = 0, roll = 0) {
        turn('Neck', pitch * .35, yaw * .35, roll * .4);
        turn('Head', pitch * .65, yaw * .65, roll * .6);
    }
    return { root, object, B, skins, begin, turn, drop, learn, blend, walk, stand, look, wp };
}

function eyeTexture(T) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d'), glow = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    glow.addColorStop(0, '#c98bff');
    glow.addColorStop(.28, '#7a2be04d');
    glow.addColorStop(1, '#4a12a000');
    g.fillStyle = glow;
    g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(canvas);
}

const CAUTION = '#ffd400', INK = '#242329', NIGHT = '#0b0612';

// One loaded file, any number of bots, each with its own light level, blink and outline.
export function makeBots(T, source, count, height, fade, tint = { value: new T.Color('#8b4dff') }) {
    const glowMap = eyeTexture(T);
    const caution = new T.Color(CAUTION), night = new T.Color(NIGHT), ink = new T.Color(INK);
    const forward = new T.Vector3(), toward = new T.Vector3(), spin = new T.Quaternion();
    return Array.from({ length: count }, (_, i) => {
        const actor = makeActor(T, cloneRigged(T, source), height, .80, 1.45);
        const lit = { value: 0 }, eye = { value: 1 };
        // The head bone's own axes do not point where the face does, so remember the difference.
        const faceFix = actor.B.Head.getWorldQuaternion(new T.Quaternion()).invert();
        const edges = [], inks = [];
        for (const mesh of actor.skins.slice()) {
            mesh.geometry.computeBoundingBox();
            const { min, max } = mesh.geometry.boundingBox;
            const low = min.y.toFixed(6), range = (max.y - min.y).toFixed(6);
            const shade = new T.MeshStandardMaterial({ map: mesh.material.map, roughness: .9 });
            shade.onBeforeCompile = (shader) => {
                Object.assign(shader.uniforms, { gateLit: lit, gateEye: eye, gateTint: tint });
                shader.vertexShader = 'varying float gateBotHeight;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
                    #include <begin_vertex>
                    gateBotHeight = (position.y - ${low}) / ${range};
                `);
                shader.fragmentShader = 'uniform float gateEye, gateLit; uniform vec3 gateTint; varying float gateBotHeight;\n' + shader.fragmentShader
                    .replace('#include <emissivemap_fragment>', `
                        #include <emissivemap_fragment>
                        float violet = smoothstep(.027, .18, diffuseColor.b - diffuseColor.g);
                        float eyeMask = smoothstep(.50, .56, gateBotHeight) * (1. - smoothstep(.80, .85, gateBotHeight));
                        float blink = mix(1., gateEye, eyeMask);
                        totalEmissiveRadiance += violet * blink * vec3(.84, .17, 1.65);
                        diffuseColor.rgb *= mix(1., blink, violet * eyeMask * .75);
                    `).replace('#include <dithering_fragment>', `
                        #include <dithering_fragment>
                        // Drawn like the others: pale plates on black joints, and a lamp up and to the left whose shadow has a hard edge.
                        vec3 facing = normalize(vNormal);
                        float lamp = dot(facing, normalize(vec3(-.46, .62, .64))), tone = dot(diffuseColor.rgb, vec3(.30, .59, .11));
                        float shadow = smoothstep(.16, .22, lamp), shine = smoothstep(.78, .82, lamp);
                        vec3 body = gl_FragColor.rgb * mix(.24, 1.16, smoothstep(.026, .094, tone)) * vec3(.96, 1.02, 1.0);
                        body *= mix(vec3(.38, .33, .46), vec3(1.), shadow) * (1. + .55 * shine);
                        gl_FragColor.rgb = mix(body, gl_FragColor.rgb, violet) * mix(1., blink, violet * eyeMask * .72);
                        // Unlit, the eyes lead and a violet light from behind draws the body: dark, and all of it to be seen.
                        float edge = smoothstep(.50, .94, 1. - abs(dot(facing, normalize(vViewPosition))));
                        float side = .32 + .68 * smoothstep(-.3, .85, -facing.x);
                        vec3 unlit = gl_FragColor.rgb * .80 + vec3(.014, .008, .026) + vec3(.460, .235, .740) * edge * mix(.55, 1., shadow);
                        vec3 lit = gl_FragColor.rgb + gateTint * edge * side * .42 * (1. - violet);
                        gl_FragColor.rgb = mix(mix(unlit, gl_FragColor.rgb * 1.25, violet), lit, gateLit);
                    `);
            };
            shade.customProgramCacheKey = () => `gate-bot-${low}-${range}`;
            mesh.material = shade;
            const own = mesh.getWorldScale(new T.Vector3()).y.toFixed(6);
            // Two lines: dark ink on every plate, and one outside it all. That one lies behind his whole body, so it never
            // crosses him, and at work it turns yellow.
            for (const [thick, back] of [[.0052, 0], [.0105, .42]]) {
                const line = new T.MeshBasicMaterial({ color: NIGHT, side: T.BackSide, toneMapped: false });
                const width = ((max.y - min.y) * thick).toFixed(6);
                line.onBeforeCompile = (shader) => {
                    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
                        `#include <begin_vertex>\n transformed += normalize(normal) * ${width};`);
                    if (back) shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
                        vec4 behind = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - ${(back * height).toFixed(4)} * length(modelViewMatrix[1].xyz) / ${own}, 1.);
                        gl_Position.z = behind.z / behind.w * gl_Position.w;`);
                };
                line.customProgramCacheKey = () => `gate-bot-line-${width}-${back}-${own}`;
                const hull = new T.SkinnedMesh(mesh.geometry, line);
                hull.bind(mesh.skeleton, mesh.bindMatrix);
                hull.frustumCulled = false;
                hull.position.copy(mesh.position);
                hull.quaternion.copy(mesh.quaternion);
                hull.scale.copy(mesh.scale);
                mesh.parent.add(hull);
                if (back) edges.push(line);
                else inks.push(line);
            }
        }
        fade(actor.root, i);

        // Soft light around each eye, drawn after the body so it glows on black.
        const glows = SIDES.map(([, sign]) => {
            const sprite = new T.Sprite(new T.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
            sprite.position.set(sign * .087 * height, .703 * height, .207 * height);
            sprite.scale.setScalar(.30 * height);
            actor.root.add(sprite);
            actor.root.updateMatrixWorld(true);
            actor.B.Head.attach(sprite);
            return sprite;
        });

        actor.learn('weld', ({ turn, limb, wp, v }) => {
            turn('Spine', .16, -.12);
            turn('Spine1', .10, -.10);
            actor.root.updateMatrixWorld(true);
            const chest = wp('Spine2');
            limb('Right', chest.clone().add(v(-.07 * height, -.075 * height, .31 * height)), v(-1, -.7, -.1), v(.1, .1, 1));
            limb('Left', chest.clone().add(v(.12 * height, -.12 * height, .25 * height)), v(1, -.8, -.1), v(-.2, .25, 1));
        });
        actor.learn('carry', ({ turn, limb, wp, v }) => {
            turn('Spine', -.10);
            actor.root.updateMatrixWorld(true);
            const chest = wp('Spine1');
            for (const [side, sign] of SIDES)
                limb(side, chest.clone().add(v(sign * .15 * height, -.015 * height, .26 * height)), v(sign, -.9, -.3), v(-sign * .2, .25, 1));
        });
        // Nobody alive stands square. Each of the crew has a stance: the weight on one leg, the shoulders against the hips,
        // and hands that are somewhere.
        const settle = ({ turn, limb, wp, v }, way) => {
            const feet = SIDES.map(([side]) => wp(`${side}Foot`)), toes = SIDES.map(([side], k) => wp(`${side}ToeBase`).sub(feet[k]));
            turn('Hips', 0, way * .10, way * .075);
            turn('Spine', .02, -way * .08, -way * .085);
            turn('Spine1', .02, -way * .05, -way * .060);
            turn('Head', .02, way * .04, way * .055);
            actor.root.updateMatrixWorld(true);
            SIDES.forEach(([side, sign], k) => {
                const free = sign === way ? 0 : 1;
                limb(side, feet[k].clone().add(v(sign * .018 * height * free, 0, .055 * height * free)), v(sign * (.12 + .30 * free), 0, 1), toes[k].clone().add(v(sign * .030 * height * free, 0, 0)), false);
            });
            actor.root.updateMatrixWorld(true);
        };
        const down = ({ limb, roll, wp, v }, side, sign, forward = .02) => {
            limb(side, wp(`${side}Arm`).add(v(sign * .100 * height, -.210 * height, forward * height)), v(sign * .5, 0, -1), v(sign * .05, -1, .18));
            roll(side, v(-sign * .45, 0, 1));
            // Loose fingers: the first a little open, each next one bent further.
            ['Index', 'Middle', 'Ring', 'Pinky'].forEach((finger, k) => { for (const joint of [1, 2, 3]) actor.B[`${side}Hand${finger}${joint}`]?.rotateX((-.42 + k * .09) * FOLD[side]); });
        };
        actor.learn('loose', (tools) => { for (const [side, sign] of SIDES) down(tools, side, sign, .01); });
        actor.learn('builder', (tools) => { settle(tools, 1); down(tools, 'Left', 1, -.015); down(tools, 'Right', -1, .05); });
        actor.learn('thinker', (tools) => {
            const { limb, wp, v } = tools;
            settle(tools, -1);
            // On the other hand: both arms out low, palms open. He is the second opinion.
            for (const [side, sign] of SIDES) {
                limb(side, wp(`${side}Arm`).add(v(sign * .145 * height, (sign < 0 ? -.095 : -.135) * height, .120 * height)), v(sign * .3, -1, -.5), v(sign * .8, .40, .45));
                for (const finger of ['Index', 'Middle', 'Ring', 'Pinky']) for (const joint of [1, 2, 3]) actor.B[`${side}Hand${finger}${joint}`]?.rotateX(-.62 * FOLD[side]);
            }
        });
        actor.learn('leader', (tools) => {
            const { limb, wp, v } = tools;
            settle(tools, 1);
            down(tools, 'Right', -1, .01);
            // An open hand, up and clear of his body: hold on, this way. No single finger, that is misread too easily.
            limb('Left', wp('LeftArm').add(v(.215 * height, .060 * height, .080 * height)), v(.7, -1, -.1), v(.22, 1, .10));
            for (const finger of ['Index', 'Middle', 'Ring', 'Pinky']) for (const joint of [1, 2, 3]) actor.B[`LeftHand${finger}${joint}`]?.rotateX(-.66 * FOLD.Left);
        });
        actor.learn('salute', ({ limb, wp, v }) => {
            const head = wp('Head');
            limb('Right', head.clone().add(v(-.285 * height, .135 * height, .135 * height)), v(-1, -.2, .1), v(.55, .62, .1));
        });

        return {
            ...actor,
            blink(amount) { eye.value = amount; },
            // `light`: 0 = only the eyes on black, 1 = fully lit. `building`: the yellow caution edge.
            dress({ light, building, gray, camera, reveal = 1 }) {
                lit.value = gray ? 1 : light;
                inks.forEach(({ color }) => color.copy(gray ? ink : night));
                edges.forEach(({ color }) => gray ? color.copy(ink) : color.copy(night).lerp(caution, building));
                forward.set(0, 0, 1).applyQuaternion(actor.B.Head.getWorldQuaternion(spin).multiply(faceFix));
                glows[0].getWorldPosition(toward);
                toward.subVectors(camera.position, toward).normalize();
                const facing = T.MathUtils.smoothstep(forward.dot(toward), .25, .8);
                const power = facing * eye.value * reveal * (gray ? .22 : .92 - .45 * light);
                glows.forEach((sprite) => { sprite.material.opacity = power; sprite.visible = power > .01; });
            },
        };
    });
}

/** What the third bot carries to the bay: a power cell for the new body. */
export async function makePart(T, models, height) {
    const file = await models.optional('/assets/gate/cell.glb');
    if (!file) return null;
    const { scene } = file, box = new T.Box3().setFromObject(scene), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3());
    const scale = .40 * height / Math.max(size.x, size.z);
    scene.scale.multiplyScalar(scale);
    scene.position.copy(mid).multiplyScalar(-scale);
    const part = new T.Group(), meshes = [];
    part.add(scene);
    part.updateMatrixWorld(true);
    scene.traverse((node) => { if (node.isMesh) meshes.push(node); });
    for (const mesh of meshes) models.style(mesh, { width: .006, rim: .7, emission: .24, hard: .7, thin: true, plates: [.03, .10], glow: true, scale: mesh.getWorldScale(new T.Vector3()).x });
    return part;
}
