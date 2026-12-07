/* The On set shoot: her model gets a five-bone rig at load (it ships without one), then she poses, he moves, the flash fires.
 * The hand-on-hip arm is never moved: it touches her waist in the mesh and would tear. Coordinates are for a 1.6 tall figure facing +z. */
const clamp = (x) => Math.min(1, Math.max(0, x));
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function rigHer(T, wrap, ink = .007) {
    let src = null;
    wrap.updateMatrixWorld(true);
    wrap.traverse((o) => { if (o.isMesh && !src) src = o; });
    if (!src) return null;
    const to = new T.Matrix4().copy(wrap.matrixWorld).invert().multiply(src.matrixWorld), old = src.geometry, geo = new T.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) { // meshopt files are quantised: move to floats before baking the transform in
        const a = old.attributes[name]; if (!a) continue;
        const out = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
        geo.setAttribute(name, new T.BufferAttribute(out, a.itemSize));
    }
    if (old.index) geo.setIndex(old.index.clone());
    geo.applyMatrix4(to);

    const SHOULDER = [-.215, 1.17], ELBOW = [-.255, .955], WRIST = [-.278, .78], TIP = [-.255, .63];
    const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
    // measured off the mesh, height by height: outward of this x is arm, inward is waist and thigh
    const GAP = [[.6, -.2], [.66, -.214], [.72, -.238], [.76, -.241], [.8, -.232], [.92, -.228], [1, -.185], [1.08, -.17], [1.16, -.17]];
    const edge = (y) => { let i = 1; while (i < GAP.length - 1 && GAP[i][0] < y) i++; const [a, b] = [GAP[i - 1], GAP[i]]; return a[1] + (b[1] - a[1]) * clamp((y - a[0]) / (b[0] - a[0])); };
    const p = geo.attributes.position, idx = new Uint16Array(p.count * 4), wt = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        const d = Math.min(seg(x, y, SHOULDER, ELBOW), seg(x, y, ELBOW, WRIST), seg(x, y, WRIST, TIP));
        let arm = (1 - ramp(.062, .085, d)) * ramp(-.003, .005, edge(y) - x) * (1 - ramp(1.13, 1.22, y));
        if (y < 1.08) arm = arm > .45 ? 1 : 0; // below the shoulder a vertex is arm or it is not: halves stretch
        const fore = arm * (1 - ramp(.92, .99, y));
        const head = (1 - arm) * ramp(1.2, 1.38, y);
        const chest = (1 - arm - head) * ramp(.9, 1.1, y);
        const parts = [[0, Math.max(0, 1 - chest - head - arm)], [1, chest], [2, head], [3, arm - fore], [4, fore]].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const sum = parts.reduce((n, [, w]) => n + w, 0);
        parts.forEach(([b, w], k) => { idx[i * 4 + k] = b; wt[i * 4 + k] = w / sum; });
    }
    // where the arm rests against her body the export welded them: drop those faces or they stretch into a web
    const armOf = (i) => [0, 1, 2, 3].reduce((n, k) => n + (idx[i * 4 + k] >= 3 ? wt[i * 4 + k] : 0), 0);
    const faces = geo.index ? Array.from(geo.index.array) : Array.from({ length: p.count }, (_, i) => i), keep = [];
    for (let f = 0; f < faces.length; f += 3) {
        const tri = [faces[f], faces[f + 1], faces[f + 2]], a = tri.map(armOf);
        if (Math.max(...a) - Math.min(...a) > .5 && Math.max(...tri.map((i) => p.getY(i))) < 1.1) continue;
        keep.push(...tri);
    }
    // the cut leaves crumbs of dress hanging off the arm: drop any loose piece of it that is only a few faces
    const key = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`, up = new Map();
    const find = (a) => { while (up.has(a)) { const b = up.get(a); if (up.has(b)) up.set(a, up.get(b)); a = b; } return a; };
    const join = (a, b) => { const x = find(a), y = find(b); if (x !== y) up.set(x, y); };
    for (let f = 0; f < keep.length; f += 3) { const [a, b, c] = [key(keep[f]), key(keep[f + 1]), key(keep[f + 2])]; join(a, b); join(a, c); }
    const size = new Map();
    for (let f = 0; f < keep.length; f += 3) { const r = find(key(keep[f])); size.set(r, (size.get(r) || 0) + 1); }
    const solid = [];
    for (let f = 0; f < keep.length; f += 3) if (armOf(keep[f]) < .5 || size.get(find(key(keep[f]))) > 150) solid.push(keep[f], keep[f + 1], keep[f + 2]);
    geo.setIndex(solid);
    geo.setAttribute('skinIndex', new T.BufferAttribute(idx, 4));
    geo.setAttribute('skinWeight', new T.BufferAttribute(wt, 4));

    const bone = (parent, at, from = [0, 0]) => { const b = new T.Bone(); b.position.set(at[0] - from[0], at[1] - from[1], 0); parent?.add(b); return b; };
    const root = bone(null, [0, 0]), chest = bone(root, [0, .98]), head = bone(chest, [0, 1.31], [0, .98]), upper = bone(chest, SHOULDER, [0, .98]), fore = bone(upper, ELBOW, SHOULDER);
    const mesh = new T.SkinnedMesh(geo, src.material);
    mesh.add(root); mesh.castShadow = true; mesh.frustumCulled = false;
    const body = new T.Group(); body.add(mesh);
    wrap.clear(); wrap.add(body); wrap.updateMatrixWorld(true);
    const skeleton = new T.Skeleton([root, chest, head, upper, fore]);
    mesh.bind(skeleton);
    const line = new T.MeshBasicMaterial({ color: '#101014', side: T.BackSide });
    line.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal)*${ink.toFixed(5)};`); };
    const hull = new T.SkinnedMesh(geo, line); hull.frustumCulled = false; body.add(hull); hull.bind(skeleton, mesh.bindMatrix);
    return { body, chest, head, upper, fore };
}

/* turn: her whole body. arm: [lift, elbow] of the free arm. him: which way he shoots it. */
export const POSES = [
    { turn: 0, chest: [0, 0, 0], head: [0, 0, 0], arm: [0, 0], him: 'shootUp' },
    { turn: .1, chest: [0, 0, .05], head: [-.04, -.06, -.12], arm: [1.75, 2.05], him: 'crouch' },
    { turn: -.15, chest: [0, 0, -.05], head: [0, .08, .12], arm: [.75, 1.85], him: 'shootUp' },
    { turn: 2.55, chest: [0, .12, 0], head: [0, .62, .06], arm: [.12, 0], him: 'crouch' }, // over the shoulder
    { turn: -.8, chest: [-.06, -.1, 0], head: [-.1, .38, 0], arm: [.3, .35], him: 'shootUp' },
    { turn: .35, chest: [.04, 0, .09], head: [.05, -.2, .13], arm: [2.2, 1.35], him: 'crouch' },
];
const HOLD = 2.7, MOVE = .42, SNAP = 1.1; // seconds: per pose, to get there, when the flash fires

export function makeShoot(T, { rig, poseHim, aimCamera, flashAt, watching, reduce, onFlash }) {
    const fixed = new URLSearchParams(location.search).get('pose'); // ?pose=3 holds one, for checking
    const lamp = new T.PointLight('#ffffff', 0, 4.5, 1.4);
    const dot = new T.Sprite(new T.SpriteMaterial({ map: glowTexture(T), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }));
    lamp.position.set(0, .12, .12); dot.position.set(0, .12, .1);
    flashAt.add(lamp, dot);
    let t0 = null, shot = -1;
    const mix = (a, b, k) => a + (b - a) * k;
    const apply = (a, b, k, breathe) => {
        rig.body.rotation.y = mix(a.turn, b.turn, k);
        rig.chest.rotation.set(mix(a.chest[0], b.chest[0], k) + breathe, mix(a.chest[1], b.chest[1], k), mix(a.chest[2], b.chest[2], k));
        rig.head.rotation.set(mix(a.head[0], b.head[0], k), mix(a.head[1], b.head[1], k), mix(a.head[2], b.head[2], k));
        rig.upper.rotation.z = -mix(a.arm[0], b.arm[0], k);
        rig.fore.rotation.z = -mix(a.arm[1], b.arm[1], k);
        poseHim(a.him, b.him, k);
        aimCamera();
    };
    return (ms) => {
        if (fixed !== null) { const p = POSES[+fixed % POSES.length]; apply(p, p, 1, 0); return; }
        if (reduce) return;
        t0 ??= ms;
        const s = (ms - t0) / 1000, n = Math.floor(s / HOLD), at = s - n * HOLD, i = n % POSES.length;
        const from = n === 0 ? POSES[0] : POSES[(i + POSES.length - 1) % POSES.length];
        const k = clamp(at / MOVE), eased = 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; // lands with a little overshoot
        apply(from, POSES[i], eased, Math.sin(ms / 650) * .008);
        const since = at - SNAP, f = since >= 0 ? Math.exp(-since * 13) : 0;
        lamp.intensity = 22 * f; dot.material.opacity = f; dot.scale.setScalar(.15 + .6 * f);
        if (since >= 0 && shot !== n) { shot = n; if (since < .2 && watching()) onFlash(); }
    };
}

function glowTexture(T) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
}

/* the screen blinks and the shutter clicks, only while the visitor is looking at the set */
export function flashScreen() {
    const v = document.createElement('div');
    v.setAttribute('aria-hidden', 'true');
    v.style.cssText = 'position:fixed;inset:0;background:#fff;pointer-events:none;z-index:60;opacity:0';
    document.body.append(v);
    v.animate([{ opacity: .42 }, { opacity: 0 }], { duration: 240, easing: 'ease-out' }).onfinish = () => v.remove();
    shutter();
}
let audio = null;
function shutter() {
    if (!navigator.userActivation?.hasBeenActive) return;
    try {
        audio ??= new AudioContext();
        const len = Math.floor(audio.sampleRate * .09), buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) { const t = i / audio.sampleRate; d[i] = (Math.random() * 2 - 1) * (Math.exp(-t * 260) + (t > .045 ? Math.exp(-(t - .045) * 300) * .8 : 0)); }
        const src = audio.createBufferSource(), gain = audio.createGain();
        gain.gain.value = .14; src.buffer = buf; src.connect(gain).connect(audio.destination); src.start();
    } catch { /* no sound is fine */ }
}
