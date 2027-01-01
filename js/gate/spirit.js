// Rogue: a small soul-ball head made of smoke, built in code. His cornrows are part of the same
// skin as his face (rogue-head.js) and hang free behind it. Haze licks up around him and smoke
// peels off into the room. He flies: scene.js says where to go, this file gives him weight.
import { RADIUS, headGeometry, makeTail, rowEnd } from './rogue-head.js';
const LINKS = 4, LINK = .095;

const SMOKE = `
    uniform float uTime; uniform float uFlare;
    varying vec3 vN; varying vec3 vV; varying vec3 vFace; varying vec3 vShade;
    float swirl(vec3 p) {
        p *= 6.4;
        p += 1.05 * sin(p.yzx * .9 + uTime * vec3(.33, .41, .27));
        p += .62 * sin(p.zxy * 1.7 - uTime * vec3(.22, .19, .31));
        p += .3 * sin(p.yxz * 3.1 + uTime * .2);
        return .5 + .5 * sin(p.x * 1.2 + p.y * 1.5 + p.z * .7);
    }
    vec3 smoke(float facing) {
        float s = swirl(vFace);
        vec3 dark = vec3(.115, .080, .165), mist = vec3(.47, .40, .58), violet = vec3(.50, .17, 1.);
        // Two flat steps with a soft edge, so the smoke reads as drawn bands, not a gradient.
        vec3 col = mix(dark, mist * .55, smoothstep(.30, .54, s));
        col = mix(col, mist, smoothstep(.66, .92, s) * .72);
        float low = smoothstep(.22, -.40, vFace.y);
        col = mix(col, violet * (.34 + .5 * s), low * (.42 + .22 * uFlare));
        col += vec3(.74, .58, 1.) * pow(1. - facing, 3.) * (.62 + .5 * uFlare);
        return col;
    }`;
const NOISE = `
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    float fbm(vec2 p) { return noise(p) * .54 + noise(p * 2.03 + 7.1) * .29 + noise(p * 4.1 + 3.7) * .17; }`;
const PUFFS = 30;
const VERTEX = `
    attribute vec3 base; attribute vec3 shade;
    varying vec3 vN; varying vec3 vV; varying vec3 vFace; varying vec3 vShade;
    void main() {
        vFace = base;
        vShade = shade;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
    }`;

export function makeSpirit(T) {
    const holder = new T.Group();
    holder.visible = false;
    const shared = { uTime: { value: 0 }, uFlare: { value: 0 } };
    const head = new T.Group();
    head.rotation.order = 'YXZ';
    holder.add(head);
    const blink = { value: 1 };
    // Calm half-closed eyes: a straight lid on top, a shallow curve below, outer corners up.
    // Hair and skin are the same smoke: only the creases between strands fall into shadow.
    const skin = new T.ShaderMaterial({
        uniforms: { ...shared, uBlink: blink },
        vertexShader: VERTEX,
        fragmentShader: `uniform float uBlink;
            ${SMOKE}
            void main() {
                vec3 n = normalize(vN);
                float facing = max(dot(n, normalize(vV)), 0.);
                vec3 col = smoke(facing);
                float top = smoothstep(.10, .95, dot(n, vec3(-.36, .86, .36)));
                col += vec3(.30, .20, .50) * top * .30;
                float comb = .5 + .5 * sin(vShade.z * 15. + vFace.z * 9.);
                col *= 1. - vShade.y * (.13 + .10 * comb);
                col = mix(vec3(.060, .034, .100), col, smoothstep(.10, 1., vShade.x) * .86 + .14);
                if (vShade.z > 1.99) {
                    float s = vShade.z - 2.;
                    float tie = smoothstep(.030, .012, abs(s - .84));
                    col = mix(col, vec3(.66, .38, 1.), tie);
                    col += vec3(.40, .16, .90) * smoothstep(.84, 1., s) * .55;
                } else if (vFace.z > 0.) {
                    float brow = exp(-dot(vFace.xy * vec2(1., .8), vFace.xy * vec2(1., .8)) * 26.);
                    col += vec3(.36, .10, .78) * brow * (.55 + .5 * uFlare);
                    for (int i = 0; i < 2; i++) {
                        float s = i == 0 ? -1. : 1.;
                        vec2 q = vec2(vFace.x * s - .148, vFace.y + .028);
                        q = vec2(.968 * q.x + .250 * q.y, -.250 * q.x + .968 * q.y);
                        float curve = length(q / vec2(.094, .050 * uBlink)) - 1.;
                        float d = max(curve * .06, q.y - .012 * uBlink);
                        col += vec3(.52, .2, 1.) * exp(-max(d, 0.) * 34.) * .62 * (1. + uFlare);
                        col = mix(col, vec3(.95, .87, 1.), 1. - smoothstep(-.002, .007, d));
                    }
                }
                gl_FragColor = vec4(col, 1.);
            }`,
    });
    head.add(new T.Mesh(headGeometry(T), skin));
    const mat = new T.Matrix4(), delta = new T.Vector3();

    // The haze: one camera-facing sheet behind the head that licks upward and leans as he moves.
    const gray = { value: 0 }, drag = { value: new T.Vector2() }, presence = { value: 0 };
    const haze = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { ...shared, uGray: gray, uDrag: drag, uShow: presence },
        vertexShader: `
            varying vec2 vP;
            void main() {
                vP = position.xy * vec2(2.5, 2.7) + vec2(0., .75);
                vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.);
                mv.xy += vP * ${RADIUS.toFixed(3)} * length(modelMatrix[0].xyz);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `${NOISE}
            uniform float uTime, uFlare, uGray, uShow; uniform vec2 uDrag;
            varying vec2 vP;
            void main() {
                vec2 p = vP;
                float rise = max(p.y + .9, 0.);
                p.x += uDrag.x * rise * .55 + sin(p.y * 2.1 - uTime * 1.7) * .11 * rise;
                p.y += uDrag.y * .4;
                float n = fbm(vec2(p.x * 1.5, p.y * 1.15 - uTime * .85) + fbm(p * 1.1 - vec2(0., uTime * .4)) * 1.3);
                float d = length(vec2(p.x * (1. + .20 * max(p.y, 0.)), p.y > 0. ? p.y * .60 : p.y * 1.02));
                float body = smoothstep(1.62, .86, d + (.52 - n) * 1.35);
                float a = body * smoothstep(.24, .74, n) * (.66 + .28 * uFlare) * uShow;
                vec3 col = mix(vec3(.30, .12, .60), vec3(.66, .46, .98), smoothstep(.45, .85, n) * body);
                col = mix(col, vec3(.21, .12, .34), uGray * .72);
                gl_FragColor = vec4(col, a);
            }`,
    }));
    haze.frustumCulled = false;
    haze.renderOrder = 1;
    holder.add(haze);

    // Smoke that peels off his head, then stays where it was in the room, so moving leaves a trail.
    const life = new Float32Array(PUFFS * 2);
    const puffShape = new T.PlaneGeometry(2, 2);
    const ages = new T.InstancedBufferAttribute(life, 2).setUsage(T.DynamicDrawUsage);
    puffShape.setAttribute('puff', ages);
    const smokeTrail = new T.InstancedMesh(puffShape, new T.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { ...shared, uGray: gray, uShow: presence },
        vertexShader: `
            attribute vec2 puff;
            varying vec2 vP; varying vec2 vPuff;
            void main() {
                vP = position.xy;
                vPuff = puff;
                vec4 mv = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
                float a = puff.y * 6.283 + puff.x * 1.3 * (puff.y > .5 ? 1. : -1.);
                mv.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * length(instanceMatrix[0].xyz) * length(modelMatrix[0].xyz);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `${NOISE}
            uniform float uTime, uGray, uShow;
            varying vec2 vP; varying vec2 vPuff;
            void main() {
                float n = fbm(vP * 1.7 + vPuff.y * 37. + vec2(0., uTime * .22));
                float shape = smoothstep(1., .12, length(vP * vec2(1., 1.25)) + (.5 - n) * 1.1);
                float a = shape * smoothstep(.22, .70, n) * sin(3.14159 * sqrt(vPuff.x)) * .52 * uShow;
                vec3 col = mix(vec3(.60, .42, .94), vec3(.34, .20, .56), vPuff.x);
                gl_FragColor = vec4(mix(col, vec3(.20, .12, .32), uGray * .72), a);
            }`,
    }), PUFFS);
    smokeTrail.frustumCulled = false;
    smokeTrail.renderOrder = 2;
    holder.add(smokeTrail);
    const puffs = Array.from({ length: PUFFS }, (_, i) => ({ at: new T.Vector3(), go: new T.Vector3(), age: i / PUFFS, span: 2 + Math.random() * 1.6, grow: .6 + Math.random() * .5 }));

    const ring = new T.Mesh(new T.RingGeometry(.97, 1, 64), new T.MeshBasicMaterial({
        color: 0xb27dff, transparent: true, opacity: .55, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    holder.add(ring);

    const chains = [-1, 1].map((side) => {
        const tail = makeTail(T, LINKS * LINK), mesh = new T.Mesh(tail.shape, skin);
        mesh.frustumCulled = false;
        head.add(mesh);
        return {
            tail, root: new T.Vector3().fromArray(rowEnd(side)),
            now: Array.from({ length: LINKS + 1 }, () => new T.Vector3()),
            before: Array.from({ length: LINKS + 1 }, () => new T.Vector3()),
            local: Array.from({ length: LINKS + 1 }, () => new T.Vector3()),
        };
    });
    const inverse = new T.Quaternion();
    const goal = new T.Vector3(), anchor = new T.Vector3(), last = new T.Vector3();
    const speed = new T.Vector3(), seed = Math.random() * 6.28;
    let around = 0, show = 0, flare = 0, pulse = 0, placed = false, scale = 1, girth = 0, yaw = .42, pitch = .1, roll = 0, spin = 0, lastCamera = null;

    const rootOf = (chain) => anchor.copy(chain.root).multiplyScalar(scale).applyQuaternion(head.quaternion).add(head.position);
    function hang(chain) {
        rootOf(chain);
        chain.now.forEach((point, i) => { point.copy(anchor); point.y -= i * LINK * scale; chain.before[i].copy(point); });
    }

    return {
        object: holder,
        position: head.position,
        pulse() { pulse = 1; },
        // A full barrel turn, for when somebody taps him.
        twirl() { pulse = 1; spin = 1; },
        radius: () => RADIUS * scale,
        setTheme(useGray) { gray.value = useGray ? 1 : 0; },
        // Where the name tag goes, just under the braid ends.
        labelPoint(target) { return target.copy(head.position).add(delta.set(0, -.55 * scale - .06, 0)); },
        update({ target, look, rate = 3.4, most = 7, excite = 0, still = true, turns = 1, size, visible, flaring, time, dt, reduce, low, scan, cameraX = 0 }) {
            dt = Math.min(dt || .016, .05);
            show += ((visible ? 1 : 0) - show) * (reduce ? 1 : 1 - Math.exp(-dt * 3.2));
            if (show < .01 && !visible) { holder.visible = false; placed = false; ring.visible = false; return; }
            holder.visible = true;
            const calm = reduce || low;
            const t = time + seed;
            goal.copy(target);
            // When the camera flies to another room he flies with it, a little behind.
            const ride = lastCamera === null || !placed ? 0 : (cameraX - lastCamera) * .86;
            lastCamera = cameraX;
            if (!placed || reduce) { head.position.copy(goal); speed.set(0, 0, 0); girth = size; } else {
                head.position.x += ride;
                for (const chain of chains) for (const points of [chain.now, chain.before]) for (const point of points) point.x += ride;
                for (let pass = 0; pass < 2; pass++) {
                    const h = dt / 2;
                    delta.copy(goal).sub(head.position).multiplyScalar(rate * rate).addScaledVector(speed, -2 * .74 * rate);
                    speed.addScaledVector(delta, h).clampLength(0, most);
                    head.position.addScaledVector(speed, h);
                }
            }
            girth += (size - girth) * (1 - Math.exp(-dt * 5));
            pulse = Math.max(0, pulse - dt * 1.4);
            flare += ((flaring ? 1 : 0) - flare) * (1 - Math.exp(-dt * 6));
            const glow = Math.max(flare, pulse, excite * .8);
            const breathe = calm ? 0 : Math.sin(t * 2.3) * .022;
            scale = girth * (1 + .14 * glow + breathe) * (.45 + .55 * show);
            head.scale.setScalar(scale);
            // He faces where he is going when he moves, and what he is interested in when he hovers.
            const pace = calm ? 0 : turns * T.MathUtils.smoothstep(speed.length(), .35, 1.9);
            let toYaw = .42, toPitch = .12;
            if (look && !calm) {
                delta.copy(look).sub(head.position);
                toYaw = T.MathUtils.clamp(Math.atan2(delta.x, Math.max(.5, delta.z + 1.1)), -1.15, 1.15);
                toPitch = T.MathUtils.clamp(Math.atan2(-delta.y, Math.max(1, delta.z + 1.6)), -.5, .75);
            }
            const heading = Math.atan2(speed.x, Math.max(speed.z, -.2) + .45);
            toYaw += (heading - toYaw) * pace;
            toPitch += (T.MathUtils.clamp(-speed.y * .22, -.6, .6) - toPitch) * pace;
            const turn = 1 - Math.exp(-dt * 8);
            yaw += (toYaw - yaw) * turn;
            pitch += (toPitch - pitch) * turn;
            roll += ((calm ? 0 : T.MathUtils.clamp(-speed.x * .16, -.5, .5)) - roll) * turn;
            spin = Math.max(0, spin - dt * 1.5);
            // Once in a while he takes one lazy look around, which is when the braids show.
            const lap = t % 13, lazy = still && !calm && pace < .2 && lap < 2.6;
            around += dt * (lazy ? Math.PI * 2 / 2.6 * 2 * Math.sin(Math.PI * lap / 2.6) ** 2 : 0);
            if (!lazy) around += (Math.round(around / (Math.PI * 2)) * Math.PI * 2 - around) * turn;
            head.rotation.set(pitch + (calm ? 0 : Math.sin(t * 1.1) * .05), yaw + around, roll + T.MathUtils.smootherstep(1 - spin, 0, 1) * Math.PI * 2 + (calm ? 0 : Math.sin(t * .9) * .06));
            const shut = t % 5.3;
            blink.value = (calm || shut > .2 ? 1 : 1 - .9 * Math.sin(Math.PI * shut / .2)) * (1 + .45 * excite);
            shared.uTime.value = time;
            shared.uFlare.value = glow;

            haze.position.copy(head.position);
            haze.scale.setScalar(scale);
            presence.value = show;
            if (placed && !calm) {
                delta.copy(head.position).sub(last).divideScalar(dt * scale);
                drag.value.x += (T.MathUtils.clamp(delta.x * .5, -1.2, 1.2) - drag.value.x) * (1 - Math.exp(-dt * 4));
                drag.value.y += (T.MathUtils.clamp(delta.y * .4, -.8, .8) - drag.value.y) * (1 - Math.exp(-dt * 4));
            }
            last.copy(head.position);
            smokeTrail.visible = !calm;
            if (!calm) puffs.forEach((puff, i) => {
                puff.age += dt / puff.span;
                if (puff.age >= 1 || !placed) {
                    if (placed) puff.age %= 1;
                    const turn = Math.random() * 6.283, high = Math.random() * 1.5 - .5;
                    const wide = Math.sqrt(Math.max(0, 1 - high * high));
                    puff.go.set(Math.cos(turn) * wide, high, Math.sin(turn) * wide * .8 - .15);
                    puff.at.copy(puff.go).multiplyScalar(RADIUS * .93 * scale).add(head.position);
                    puff.go.multiplyScalar(.10).y += .24 + Math.random() * .16;
                }
                puff.at.addScaledVector(puff.go, dt * scale);
                puff.at.x += Math.sin(t * 1.4 + i * 1.9 + puff.age * 5) * .10 * scale * dt;
                const girth = scale * RADIUS * (.26 + puff.age * puff.grow);
                mat.makeScale(girth, girth, girth).setPosition(puff.at);
                smokeTrail.setMatrixAt(i, mat);
                life[i * 2] = puff.age;
                life[i * 2 + 1] = (i * .618) % 1;
            });
            smokeTrail.instanceMatrix.needsUpdate = ages.needsUpdate = true;

            if (!placed || reduce) { chains.forEach(hang); placed = true; }
            const step = dt * dt, length = LINK * scale, shell = (RADIUS + .035) * scale;
            if (!reduce) for (const chain of chains) {
                const { now, before } = chain;
                for (let i = 1; i <= LINKS; i++) {
                    const p = now[i];
                    delta.copy(p).sub(before[i]).multiplyScalar(.93);
                    before[i].copy(p);
                    p.add(delta);
                    p.y -= 6.5 * scale * step;
                }
                for (let pass = 0; pass < 3; pass++) {
                    now[0].copy(rootOf(chain));
                    for (let i = 1; i <= LINKS; i++) {
                        delta.copy(now[i]).sub(now[i - 1]);
                        now[i].copy(now[i - 1]).addScaledVector(delta, length / (delta.length() || 1e-4));
                        // Hair lies on the head, never inside it.
                        delta.copy(now[i]).sub(head.position);
                        const depth = delta.length();
                        if (depth < shell) now[i].copy(head.position).addScaledVector(delta, shell / (depth || 1e-4));
                    }
                }
            }
            inverse.copy(head.quaternion).invert();
            for (const { tail, now, local } of chains) {
                local.forEach((point, i) => point.copy(now[i]).sub(head.position).applyQuaternion(inverse).divideScalar(scale));
                tail.update(local);
            }

            ring.visible = !!scan && !calm;
            if (ring.visible) {
                const sweep = scan.sweep, k = scan.scale;
                ring.position.set(scan.center.x, scan.center.y + (sweep - .5) * 1.5 * k, scan.center.z);
                ring.scale.setScalar(.62 * k * (1 + .12 * Math.sin(sweep * 6.28)));
                ring.material.opacity = .5 * Math.sin(Math.PI * sweep) * show;
            }
        },
    };
}
