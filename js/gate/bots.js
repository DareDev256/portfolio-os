// The rigged crew: the shadowbots and pi.exe. Both use Mixamo bone names, so one small set of
// hinge helpers drives every move, and every move is code: no clips to download.
import { solver } from './rig.js';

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

export function makeActor(T, object, height) {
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
    const poses = {};
    // Solve a pose once while the figure stands alone at the origin, then only blend to it.
    function learn(name, build) {
        begin();
        root.updateMatrixWorld(true);
        build({ turn, limb, wp, v });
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
            turn(`${side}UpLeg`, -swing * .62 * weight - raise * .30 * weight);
            turn(`${side}Leg`, (raise * .85 + .10) * weight);
            turn(`${side}Foot`, (swing * .30 - raise * .20) * weight);
            turn(`${side}Arm`, swing * .55 * weight);
            turn(`${side}ForeArm`, -.30 * weight + Math.min(0, swing) * .25 * weight);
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
export function makeBots(T, source, count, height, fade) {
    const glowMap = eyeTexture(T);
    const caution = new T.Color(CAUTION), night = new T.Color(NIGHT), ink = new T.Color(INK);
    const forward = new T.Vector3(), toward = new T.Vector3(), spin = new T.Quaternion();
    return Array.from({ length: count }, (_, i) => {
        const actor = makeActor(T, cloneRigged(T, source), height);
        const lit = { value: 0 }, eye = { value: 1 };
        // The head bone's own axes do not point where the face does, so remember the difference.
        const faceFix = actor.B.Head.getWorldQuaternion(new T.Quaternion()).invert();
        const edges = [];
        for (const mesh of actor.skins.slice()) {
            mesh.geometry.computeBoundingBox();
            const { min, max } = mesh.geometry.boundingBox;
            const low = min.y.toFixed(6), range = (max.y - min.y).toFixed(6);
            const shade = new T.MeshStandardMaterial({ map: mesh.material.map, roughness: .9 });
            shade.onBeforeCompile = (shader) => {
                Object.assign(shader.uniforms, { gateLit: lit, gateEye: eye });
                shader.vertexShader = 'varying float gateBotHeight;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
                    #include <begin_vertex>
                    gateBotHeight = (position.y - ${low}) / ${range};
                `);
                shader.fragmentShader = 'uniform float gateEye, gateLit; varying float gateBotHeight;\n' + shader.fragmentShader
                    .replace('#include <emissivemap_fragment>', `
                        #include <emissivemap_fragment>
                        float violet = smoothstep(.027, .18, diffuseColor.b - diffuseColor.g);
                        float eyeMask = smoothstep(.50, .56, gateBotHeight) * (1. - smoothstep(.80, .85, gateBotHeight));
                        float blink = mix(1., gateEye, eyeMask);
                        totalEmissiveRadiance += violet * blink * vec3(.84, .17, 1.65);
                        diffuseColor.rgb *= mix(1., blink, violet * eyeMask * .75);
                    `).replace('#include <dithering_fragment>', `
                        #include <dithering_fragment>
                        float shadow = smoothstep(-.62, .8, normalize(vNormal).x);
                        gl_FragColor.rgb *= mix(.36, 1., shadow) * mix(1., blink, violet * eyeMask * .72);
                        // On black the eyes lead and the body is a rim: enough of one to see who is standing there.
                        float edge = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.1);
                        vec3 unlit = gl_FragColor.rgb * .17 + vec3(.275, .110, .470) * edge;
                        gl_FragColor.rgb = mix(mix(unlit, gl_FragColor.rgb * 1.25, violet), gl_FragColor.rgb, gateLit);
                    `);
            };
            shade.customProgramCacheKey = () => `gate-bot-${low}-${range}`;
            mesh.material = shade;
            const line = new T.MeshBasicMaterial({ color: NIGHT, side: T.BackSide, toneMapped: false });
            const width = ((max.y - min.y) * .0078).toFixed(6);
            line.onBeforeCompile = (shader) => {
                shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
                    `#include <begin_vertex>\n transformed += normalize(normal) * ${width};`);
            };
            line.customProgramCacheKey = () => `gate-bot-line-${width}`;
            const hull = new T.SkinnedMesh(mesh.geometry, line);
            hull.bind(mesh.skeleton, mesh.bindMatrix);
            hull.frustumCulled = false;
            hull.position.copy(mesh.position);
            hull.quaternion.copy(mesh.quaternion);
            hull.scale.copy(mesh.scale);
            mesh.parent.add(hull);
            edges.push(line);
        }
        fade(actor.root, i);

        // Soft light around each eye, drawn after the body so it glows on black.
        const glows = SIDES.map(([, sign]) => {
            const sprite = new T.Sprite(new T.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }));
            sprite.position.set(sign * .108 * height, .669 * height, .235 * height);
            sprite.scale.setScalar(.36 * height);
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
            limb('Right', chest.clone().add(v(-.04 * height, .035 * height, .34 * height)), v(-1, -.7, -.1), v(.1, .1, 1));
            limb('Left', chest.clone().add(v(.09 * height, -.06 * height, .27 * height)), v(1, -.8, -.1), v(-.2, .25, 1));
        });
        actor.learn('carry', ({ turn, limb, wp, v }) => {
            turn('Spine', -.10);
            actor.root.updateMatrixWorld(true);
            const chest = wp('Spine1');
            for (const [side, sign] of SIDES)
                limb(side, chest.clone().add(v(sign * .15 * height, -.015 * height, .26 * height)), v(sign, -.9, -.3), v(-sign * .2, .25, 1));
        });
        actor.learn('salute', ({ limb, wp, v }) => {
            const head = wp('Head');
            limb('Right', head.clone().add(v(-.30 * height, .10 * height, .16 * height)), v(-1, -.2, .1), v(.7, .5, .2));
        });

        return {
            ...actor,
            blink(amount) { eye.value = amount; },
            // `light`: 0 = only the eyes on black, 1 = fully lit. `building`: the yellow caution edge.
            dress({ light, building, gray, camera, reveal = 1 }) {
                lit.value = gray ? 1 : light;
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

// pi.exe: toon body from the shared styler, lit eyes, and a typing pose solved onto the keyboard.
export function makeKnight(T, object, height, style) {
    const actor = makeActor(T, object, height);
    for (const mesh of actor.skins.slice()) {
        mesh.geometry.computeBoundingBox();
        const { min, max } = mesh.geometry.boundingBox;
        const { ink } = style(mesh, { scale: mesh.getWorldScale(new T.Vector3()).x, rim: .76, emission: .44 });
        for (const material of [mesh.material, ink]) {
            const before = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material);
            material.onBeforeCompile = (shader, renderer) => {
                before(shader, renderer);
                shader.vertexShader = 'varying vec2 gateKnight;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
                    #include <begin_vertex>
                    gateKnight = vec2((position.y - ${min.y.toFixed(5)}) / ${(max.y - min.y).toFixed(5)}, (position.z - ${min.z.toFixed(5)}) / ${(max.z - min.z).toFixed(5)});
                `);
                shader.fragmentShader = 'varying vec2 gateKnight;\n' + shader.fragmentShader.replace('#include <dithering_fragment>', `
                    gl_FragColor.rgb *= mix(.72, 1., smoothstep(.014, .22, gateKnight.x));
                `);
                if (material === mesh.material) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
                    #include <emissivemap_fragment>
                    float eye = smoothstep(.50, .57, gateKnight.x) * (1. - smoothstep(.69, .74, gateKnight.x));
                    eye *= smoothstep(.46, .72, gateKnight.y) * smoothstep(.55, .83, diffuseColor.b);
                    totalEmissiveRadiance += eye * vec3(.45, .12, 1.);
                `);
            };
            material.customProgramCacheKey = () => `${key()}-gate-knight`;
        }
    }
    actor.learn('type', ({ limb, v }) => {
        for (const [side, sign] of SIDES)
            limb(side, v(sign * .112 * height, .338 * height, .165 * height), v(sign, -.5, -.6), v(-sign * .18, -.22, 1));
    });
    return actor;
}

// The part the third bot carries to the bay.
export function makePart(T) {
    const part = new T.Group();
    const steel = new T.MeshStandardMaterial({ color: '#87878e', metalness: .25, roughness: .6 });
    const stripe = new T.MeshStandardMaterial({ color: '#dfbc35', roughness: .7 });
    const plate = new T.Mesh(new T.BoxGeometry(.46, .26, .055), steel);
    const band = new T.Mesh(new T.BoxGeometry(.466, .045, .06), stripe);
    band.position.y = -.06;
    part.add(plate, band);
    return part;
}
