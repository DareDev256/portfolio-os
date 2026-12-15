// Rogue: the ghost-flame companion, built in code. A flame-shaped body with shader eyes and
// core glow (1 draw call), plus two plaited braids that really dangle and lag behind it
// (instanced capsules, 1 draw call) and their glowing beads (1 draw call).
const SEGMENTS = 7, SEGMENT = .115;

export function makeSpirit(T) {
    const holder = new T.Group();
    holder.visible = false;

    const profile = [];
    for (let i = 0; i <= 28; i++) {
        const u = i / 28;
        const radius = .37 * Math.pow(Math.sin(Math.PI * Math.pow(u, .7)), .8) * (1 - .15 * u);
        profile.push(new T.Vector2(radius, -.42 + u * 1.2));
    }
    const uniforms = { uTime: { value: 0 }, uFlare: { value: 0 } };
    const body = new T.Mesh(new T.LatheGeometry(profile, 22), new T.ShaderMaterial({
        uniforms,
        vertexShader: `
            uniform float uTime;
            varying vec3 vN; varying vec3 vPos; varying vec3 vV;
            void main() {
                vec3 p = position;
                float tip = smoothstep(.05, .75, p.y);
                p.x += sin(p.y * 7. + uTime * 5.) * .035 * tip;
                p.z += cos(p.y * 6. + uTime * 4.2) * .03 * tip;
                vPos = p;
                vN = normalize(normalMatrix * normal);
                vec4 mv = modelViewMatrix * vec4(p, 1.);
                vV = normalize(-mv.xyz);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: `
            uniform float uTime; uniform float uFlare;
            varying vec3 vN; varying vec3 vPos; varying vec3 vV;
            void main() {
                float fres = pow(1. - max(dot(normalize(vN), normalize(vV)), 0.), 2.2);
                float h = smoothstep(-.4, .75, vPos.y);
                vec3 base = mix(vec3(.5, .48, .62), vec3(.82, .78, .93), h);
                float core = smoothstep(.34, 0., length(vec2(vPos.x, (vPos.y - .02) * .85)));
                vec3 violet = vec3(.56, .22, 1.);
                vec3 col = base * .72 + violet * core * (.95 + .55 * uFlare) + violet * fres * (1.1 + .6 * uFlare);
                float eyes = 0.;
                if (vPos.z > .05) {
                    for (int i = 0; i < 2; i++) {
                        float s = i == 0 ? -1. : 1.;
                        vec2 q = vec2(vPos.x - s * .13, vPos.y - .04);
                        float c = cos(s * .55), sn = sin(s * .55);
                        q = vec2(c * q.x - sn * q.y, sn * q.x + c * q.y);
                        float d = max(abs(q.x) - .07, abs(q.y) - .014);
                        eyes = max(eyes, 1. - smoothstep(0., .012, d));
                    }
                }
                col = mix(col, vec3(.92, .8, 1.), eyes);
                gl_FragColor = vec4(col, 1.);
            }`,
    }));
    body.frustumCulled = false;
    holder.add(body);

    const segment = new T.CapsuleGeometry(.045, .07, 3, 8);
    const plaits = new T.InstancedMesh(segment, new T.MeshLambertMaterial({ color: 0xffffff }), SEGMENTS * 2);
    const beads = new T.InstancedMesh(new T.SphereGeometry(.055, 10, 8), new T.MeshBasicMaterial({ color: 0xb27dff, toneMapped: false }), 2);
    plaits.frustumCulled = beads.frustumCulled = false;
    const light = new T.Color(.62, .6, .78), dark = new T.Color(.34, .32, .5);
    for (let i = 0; i < SEGMENTS * 2; i++) plaits.setColorAt(i, i % 2 ? dark : light);
    holder.add(plaits, beads);

    const ring = new T.Mesh(new T.RingGeometry(.97, 1, 64), new T.MeshBasicMaterial({
        color: 0xb27dff, transparent: true, opacity: .55, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    holder.add(ring);

    const chains = [-1, 1].map((side) => ({
        side,
        now: Array.from({ length: SEGMENTS + 1 }, () => new T.Vector3()),
        before: Array.from({ length: SEGMENTS + 1 }, () => new T.Vector3()),
    }));
    const goal = new T.Vector3(), anchor = new T.Vector3(), delta = new T.Vector3();
    const up = new T.Vector3(0, 1, 0), quat = new T.Quaternion(), mat = new T.Matrix4(), one = new T.Vector3(), mid = new T.Vector3();
    const seed = Math.random() * 6.28;
    let show = 0, flare = 0, pulse = 0, placed = false, scale = 1;

    function hang(chain, scaleNow) {
        anchor.set(chain.side * .33 * scaleNow, .05 * scaleNow, -.02 * scaleNow).add(body.position);
        chain.now.forEach((point, i) => { point.copy(anchor); point.y -= i * SEGMENT * scaleNow; chain.before[i].copy(point); });
    }

    return {
        object: holder,
        position: body.position,
        pulse() { pulse = 1; },
        // Where the name tag goes, just under the tail.
        labelPoint(out) { return out.copy(body.position).add(delta.set(0, -.55 * scale - .06, 0)); },
        update({ target, size, visible, flaring, time, dt, reduce, low, scan }) {
            dt = Math.min(dt || .016, .05);
            show += ((visible ? 1 : 0) - show) * (1 - Math.exp(-dt * 3.2));
            if (show < .01 && !visible) { holder.visible = false; placed = false; ring.visible = false; return; }
            holder.visible = true;
            const calm = reduce || low;
            const t = time + seed;
            goal.copy(target);
            if (!calm) {
                goal.x += Math.sin(t * .7) * .06 * size;
                goal.y += Math.sin(t * 1.6) * .07 * size + Math.sin(t * 3.1) * .012 * size;
                goal.z += Math.cos(t * .5) * .05 * size;
            }
            if (!placed) body.position.copy(goal);
            else body.position.lerp(goal, 1 - Math.exp(-dt * 3.6));
            pulse = Math.max(0, pulse - dt * 1.4);
            flare += ((flaring ? 1 : 0) - flare) * (1 - Math.exp(-dt * 6));
            const glow = Math.max(flare, pulse);
            const breathe = calm ? 0 : Math.sin(t * 2.3) * .035;
            scale = size * .85 * (1 + .22 * glow + breathe) * (.45 + .55 * show);
            body.scale.setScalar(scale);
            body.rotation.z = calm ? 0 : Math.sin(t * .9) * .09;
            body.rotation.y = calm ? 0 : Math.sin(t * .6) * .3;
            uniforms.uTime.value = time;
            uniforms.uFlare.value = glow;

            if (!placed) { chains.forEach((chain) => hang(chain, scale)); placed = true; }
            const step = dt * dt, length = SEGMENT * scale;
            for (const chain of chains) {
                anchor.set(chain.side * .33 * scale, .05 * scale, -.02 * scale).add(body.position);
                const { now, before } = chain;
                now[0].copy(anchor);
                if (reduce) hang(chain, scale);
                else {
                    for (let i = 1; i <= SEGMENTS; i++) {
                        const p = now[i];
                        delta.copy(p).sub(before[i]).multiplyScalar(.93);
                        before[i].copy(p);
                        p.add(delta);
                        p.x += (chain.side * .16 + Math.sin(t * 1.3 + i * .6) * .22) * scale * step * 6;
                        p.y -= 6.5 * scale * step;
                    }
                    for (let pass = 0; pass < 3; pass++) {
                        now[0].copy(anchor);
                        for (let i = 1; i <= SEGMENTS; i++) {
                            delta.copy(now[i]).sub(now[i - 1]);
                            const d = delta.length() || 1e-4;
                            now[i].copy(now[i - 1]).addScaledVector(delta, length / d);
                        }
                    }
                }
            }
            chains.forEach((chain, c) => {
                for (let i = 0; i < SEGMENTS; i++) {
                    const a = chain.now[i], b = chain.now[i + 1];
                    mid.copy(a).add(b).multiplyScalar(.5);
                    delta.copy(b).sub(a).normalize();
                    quat.setFromUnitVectors(up, delta.lengthSq() ? delta : up);
                    const thick = scale * (i % 2 ? 1 : .86);
                    one.set(thick, length * 1.05 / .16, thick);
                    mat.compose(mid, quat, one);
                    plaits.setMatrixAt(c * SEGMENTS + i, mat);
                }
                mat.compose(chain.now[SEGMENTS], quat.identity(), one.setScalar(scale));
                beads.setMatrixAt(c, mat);
            });
            plaits.instanceMatrix.needsUpdate = beads.instanceMatrix.needsUpdate = true;
            if (plaits.instanceColor) plaits.instanceColor.needsUpdate = true;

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
