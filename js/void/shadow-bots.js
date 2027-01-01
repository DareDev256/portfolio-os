/* The first shadow bots, as they stood behind James from 15 December 2026: their own model and their own light. The crew in the front
 * room got a new body on 1 January 2027 (js/gate/bots.js); the void keeps these. */
import { cloneRigged, makeActor } from '../gate/bots.js';

const SIDES = [['Left', 1], ['Right', -1]];
const NIGHT = '#0b0612';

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

/** One loaded file, any number of bots, each with its own light level and blink. */
export function makeShadowBots(T, source, count, height) {
    const glowMap = eyeTexture(T);
    const forward = new T.Vector3(), toward = new T.Vector3(), spin = new T.Quaternion();
    return Array.from({ length: count }, () => {
        const actor = makeActor(T, cloneRigged(T, source), height);
        const lit = { value: 0 }, eye = { value: 1 };
        // The head bone's own axes do not point where the face does, so remember the difference.
        const faceFix = actor.B.Head.getWorldQuaternion(new T.Quaternion()).invert();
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
                        // Unlit, the eyes lead and a violet light from behind draws the body: dark, and all of it to be seen.
                        float edge = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.7);
                        vec3 unlit = gl_FragColor.rgb * 2.1 + vec3(.034, .022, .060) + vec3(.700, .370, 1.10) * edge * mix(.75, 1.2, shadow);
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
        }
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

        return {
            ...actor,
            blink(amount) { eye.value = amount; },
            /** `light`: 0 = only the eyes on black, 1 = fully lit. */
            dress({ light, camera }) {
                lit.value = light;
                forward.set(0, 0, 1).applyQuaternion(actor.B.Head.getWorldQuaternion(spin).multiply(faceFix));
                glows[0].getWorldPosition(toward);
                toward.subVectors(camera.position, toward).normalize();
                const facing = T.MathUtils.smoothstep(forward.dot(toward), .25, .8);
                const power = facing * eye.value * (.92 - .45 * light);
                glows.forEach((sprite) => { sprite.material.opacity = power; sprite.visible = power > .01; });
            },
        };
    });
}

