// Drawn smoke, in bursts: a hard edge that eats itself away as it ages, light on top, violet underneath. In dots it is the
// game's own gray smoke (sprite.js).
import { SPRITE } from './sprite.js';

const VERTEX = `
    attribute vec3 puff;
    varying vec2 vP; varying vec3 vPuff;
    void main() {
        vP = position.xy; vPuff = puff;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        mv.xy += position.xy * puff.z * length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * mv;
    }`;
const FRAGMENT = `
    uniform float uGray, uDots;
    varying vec2 vP; varying vec3 vPuff;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
        float n = noise(vP * 2.3 + vPuff.y * 31.) * .62 + noise(vP * 5.1 + vPuff.y * 17.) * .38;
        float body = 1. - length(vP) - (1. - n) * .36;
        float cut = smoothstep(.0, .05, body - vPuff.x * vPuff.x * .82);
        if (cut < mix(.01, .5, uDots)) discard;
        float lit = smoothstep(-.30, .42, vP.y - vP.x * .5 + (n - .5) * .9);
        // Three quarters solid is how the small picture knows smoke from people.
        if (uDots > .5) { gl_FragColor = vec4(mix(vec3(.47), vec3(.95), step(.34, lit) * .71 + step(.72, lit) * .29), .75); return; }
        vec3 col = mix(vec3(.47, .38, .66), vec3(.95, .92, 1.), lit);
        gl_FragColor = vec4(mix(col, col * .92, uGray) * cut, cut);
    }`;

export function makeSmoke(T, { count = 44, dots = false } = {}) {
    const quad = new T.PlaneGeometry(2, 2), data = new Float32Array(count * 3), puffs = new T.InstancedBufferAttribute(data, 3).setUsage(T.DynamicDrawUsage), gray = { value: 0 }, place = new T.Matrix4();
    quad.setAttribute('puff', puffs);
    const mesh = new T.InstancedMesh(quad, new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uGray: gray, uDots: { value: Number(dots) } }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
        blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    }), count);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    if (dots) mesh.layers.set(SPRITE);
    const bits = Array.from({ length: count }, () => ({ at: new T.Vector3(), go: new T.Vector3(), age: 1, span: 1, wide: 0, seed: 0 }));
    let next = 0;
    return {
        mesh, gray,
        get busy() { return bits.some((bit) => bit.age < 1); },
        burst(x, y, z, many = 13, size = 1) {
            for (let i = 0; i < many; i++) {
                const bit = bits[next++ % count], turn = i / many * Math.PI * 2 + Math.random() * .5, wide = .35 + Math.random() * .65;
                bit.at.set(x + Math.cos(turn) * .05, y + Math.sin(turn) * .05, z + .16 + Math.random() * .1);
                bit.go.set(Math.cos(turn) * wide * .95, Math.sin(turn) * wide * .75 + .22, .1).multiplyScalar(size);
                bit.age = -Math.random() * .07;
                bit.span = .50 + Math.random() * .34;
                bit.wide = (.15 + Math.random() * .13) * size;
                bit.seed = Math.random();
            }
        },
        clear() { for (const bit of bits) bit.age = 1; },
        update(dt) {
            bits.forEach((bit, i) => {
                if (bit.age < 1) bit.age += dt / bit.span;
                const u = Math.min(1, Math.max(0, bit.age)), ease = 1 - (1 - u) ** 3;
                place.makeTranslation(bit.at.x + bit.go.x * ease * .42, bit.at.y + bit.go.y * ease * .42 + u * .05, bit.at.z);
                mesh.setMatrixAt(i, place);
                data[i * 3] = u;
                data[i * 3 + 1] = bit.seed;
                data[i * 3 + 2] = bit.age <= 0 || bit.age >= 1 ? 0 : bit.wide * (.45 + .85 * ease);
            });
            mesh.instanceMatrix.needsUpdate = puffs.needsUpdate = true;
        },
    };
}
