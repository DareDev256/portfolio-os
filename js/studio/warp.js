/* warp.js: the jump between James's studio and Passion's rooftop. The same file ships in both, so the two halves match.
 * Nothing is drawn on top of the page: the camera flies INTO a screen in the 3D scene. That screen is a live window
 * onto a tunnel (sampled in screen space, so there is no cut when it fills the view), and the destination waits at
 * the far end as the last frame, which the next page opens on. */
const BG = '#070318';
const COL = ['#22e5ff', '#ff3d9a', '#8b5cf6'];
const LEN = 90, FOV = 62;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const clamp = (v) => Math.min(1, Math.max(0, v));

export function whoosh(dur = 2) {
    try {
        const A = window.AudioContext || window.webkitAudioContext, a = new A(), n = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = n.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), o = a.createOscillator(), og = a.createGain();
        s.buffer = n; f.type = 'bandpass'; f.Q.value = 3;
        f.frequency.setValueAtTime(140, a.currentTime); f.frequency.exponentialRampToValueAtTime(5200, a.currentTime + dur * 0.62); f.frequency.exponentialRampToValueAtTime(600, a.currentTime + dur);
        g.gain.setValueAtTime(0.001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.2, a.currentTime + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
        o.frequency.setValueAtTime(48, a.currentTime); o.frequency.exponentialRampToValueAtTime(220, a.currentTime + dur * 0.6);
        og.gain.setValueAtTime(0.001, a.currentTime); og.gain.exponentialRampToValueAtTime(0.18, a.currentTime + 0.5); og.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
        s.connect(f).connect(g).connect(a.destination); o.connect(og).connect(a.destination); s.start(); o.start(); o.stop(a.currentTime + dur);
        setTimeout(() => a.close(), dur * 1000 + 200);
    } catch { /* silent device */ }
}

const canvasTex = (T, w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

/* the digital world between the two rooms */
function buildTunnel(T, { art = [], end = null }) {
    const scene = new T.Scene();
    scene.background = new T.Color(BG);
    scene.fog = new T.FogExp2(BG, 0.045);
    const camera = new T.PerspectiveCamera(FOV, 1, 0.05, 220);
    const loader = new T.TextureLoader();
    const glow = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });

    const rings = [];
    const heavy = new T.TorusGeometry(3.3, 0.045, 4, 6), light = new T.TorusGeometry(3.3, 0.012, 3, 6);
    for (let i = 0; i < 60; i++) {
        const m = new T.Mesh(i % 4 ? light : heavy, glow(COL[i % 3], i % 4 ? 0.65 : 1));
        m.position.z = -i * 1.45 - 1;
        m.rotation.z = i * 0.17;
        scene.add(m);
        rings.push(m);
    }
    // data streaking past, and loose blocks of the old world breaking up
    const dummy = new T.Object3D(), col = new T.Color();
    const make = (geo, n, mat, place) => {
        const mesh = new T.InstancedMesh(geo, mat, n), items = [];
        for (let i = 0; i < n; i++) { items.push(place(i)); mesh.setColorAt(i, col.set(COL[i % 3])); }
        scene.add(mesh);
        return { mesh, items };
    };
    const around = (r0, r1) => () => { const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0); return { x: Math.cos(a) * r, y: Math.sin(a) * r, z: -Math.random() * (LEN - 4), s: 0.4 + Math.random(), v: 4 + Math.random() * 14 }; };
    const streaks = make(new T.BoxGeometry(0.014, 0.014, 1.6), 520, glow('#ffffff', 0.9), around(1.1, 3.2));
    const voxels = make(new T.BoxGeometry(0.13, 0.13, 0.13), 260, glow('#ffffff', 0.75), around(2.0, 3.1));

    // screens drifting by: her art, and the device naming itself
    const label = (text, small) => canvasTex(T, 512, 288, (x, w, h) => {
        x.fillStyle = 'rgba(3,20,32,.9)'; x.fillRect(0, 0, w, h);
        x.strokeStyle = '#5ff2ff'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12);
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '900 italic 58px Archivo, "Arial Narrow", sans-serif'; x.fillText(text, w / 2, h / 2 + 8);
        x.fillStyle = '#5ff2ff'; x.font = '600 24px "JetBrains Mono", monospace'; x.fillText(small, w / 2, h / 2 + 56);
    });
    const faces = [label('PASSION DEVICE', 'v1.2 · LINK OPEN'), ...art.map((u) => { const t = loader.load(u); t.colorSpace = T.SRGBColorSpace; return t; }), label('DIGITAL WORLD', 'ENTERING')];
    faces.forEach((map, i) => {
        const m = new T.Mesh(new T.PlaneGeometry(1.9, 1.07), new T.MeshBasicMaterial({ map, toneMapped: false }));
        const a = (i % 2 ? 0.25 : Math.PI - 0.25) + (i % 4 > 1 ? 0.7 : -0.35);
        m.position.set(Math.cos(a) * 2.25, Math.sin(a) * 1.5, -9 - i * (LEN - 30) / faces.length);
        m.lookAt(0, 0, m.position.z + 5);
        scene.add(m);
    });
    // infinity gates you pass straight through
    class Inf extends T.Curve { getPoint(t, v = new T.Vector3()) { const a = t * Math.PI * 2, d = 1 + Math.sin(a) ** 2; return v.set((2.5 * Math.cos(a)) / d, (2.5 * Math.sin(a) * Math.cos(a)) / d, 0); } }
    const inf = new T.TubeGeometry(new Inf(), 120, 0.06, 6, true);
    const gates = [22, 48, 70].map((z) => { const m = new T.Mesh(inf, glow('#ffc83d')); m.position.z = -z; scene.add(m); return m; });

    // the destination, at the end: sized to be exactly the whole screen when we get there
    const D = 6;
    const cardMat = new T.MeshBasicMaterial({ color: BG, toneMapped: false, fog: false });
    const card = new T.Mesh(new T.PlaneGeometry(1, 1), cardMat);
    card.position.z = -LEN - D;
    let img = null, aspect = 1;
    const cover = () => {
        const h = 2 * D * Math.tan((FOV * Math.PI) / 360);
        card.scale.set(h * aspect, h, 1);
        if (!img) return;
        const k = aspect / (img.image.width / img.image.height);
        img.repeat.set(k < 1 ? k : 1, k < 1 ? 1 : 1 / k);
        img.offset.set((1 - img.repeat.x) / 2, (1 - img.repeat.y) / 2);
    };
    if (end) loader.load(end, (t) => { t.colorSpace = T.SRGBColorSpace; img = t; cardMat.map = t; cardMat.color.set('#ffffff'); cardMat.needsUpdate = true; cover(); });
    scene.add(card);
    const rim = new T.Mesh(new T.TorusGeometry(1, 0.012, 6, 96), glow('#ffc83d'));
    rim.position.z = card.position.z + 0.02;
    scene.add(rim);

    let time = 0;
    return {
        scene, camera,
        resize(a) { aspect = a; camera.aspect = a; camera.updateProjectionMatrix(); cover(); },
        // k: how far through, 0 to 1
        set(k, dt) {
            time += dt;
            const e = ease(k), rush = Math.sin(Math.PI * k);
            camera.position.set(Math.sin(k * 9) * 0.18 * rush, Math.cos(k * 7) * 0.12 * rush, -LEN * e);
            camera.fov = FOV + 42 * rush;
            camera.rotation.set(0, 0, rush * 0.65 + Math.sin(k * 5) * 0.12 * rush);
            camera.updateProjectionMatrix();
            rings.forEach((m, i) => { m.rotation.z += dt * (i % 2 ? 0.7 : -0.45); });
            for (const [set, spin, len] of [[streaks, 0, 1 + rush * 3], [voxels, 1, 1]]) {
                set.items.forEach((p, i) => {
                    p.z += p.v * dt;
                    if (p.z > camera.position.z + 2) p.z -= 30;
                    dummy.position.set(p.x, p.y, Math.max(p.z, -LEN + 2));
                    dummy.rotation.set(spin * (time + i), spin * (time * 0.7 + i), 0);
                    dummy.scale.set(p.s, p.s, p.s * len);
                    dummy.updateMatrix();
                    set.mesh.setMatrixAt(i, dummy.matrix);
                });
                set.mesh.instanceMatrix.needsUpdate = true;
                set.mesh.material.opacity = 0.9 * clamp((0.92 - k) * 6);
            }
            gates.forEach((m, i) => { m.rotation.z = Math.sin(time * 1.5 + i) * 0.25; });
            const open = clamp((e - 0.55) / 0.42);
            rim.scale.setScalar(1.2 + open * open * 9);
        },
    };
}

/* A window into the tunnel, laid on a screen in the room. Sampling by screen position means the picture in the
   window IS the full-screen picture, so when the window swallows the view nothing jumps. */
function portal(T, renderer, tunnel) {
    const size = renderer.getDrawingBufferSize(new T.Vector2());
    const rt = new T.WebGLRenderTarget(size.x, size.y, { type: T.HalfFloatType, samples: 2 });
    const mat = new T.ShaderMaterial({
        uniforms: { map: { value: rt.texture }, res: { value: size }, open: { value: 0 } },
        vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D map; uniform vec2 res; uniform float open; varying vec2 v;
            void main(){ float r = length(v - 0.5) * 2.0; if (r > 1.0) discard;
              vec4 c = texture2D(map, gl_FragCoord.xy / res);
              float edge = smoothstep(0.82, 1.0, r) * (1.0 - open);
              gl_FragColor = vec4(mix(c.rgb, vec3(1.0, 0.62, 0.12), edge) , 1.0);
              #include <colorspace_fragment>
            }`,
        depthTest: false, depthWrite: false,
    });
    const disc = new T.Mesh(new T.CircleGeometry(1, 96), mat);
    disc.renderOrder = 999;
    disc.frustumCulled = false;
    return {
        disc, mat,
        paint(k, dt) { tunnel.set(k, dt); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(tunnel.scene, tunnel.camera); renderer.setRenderTarget(null); },
        dispose() { disc.removeFromParent(); rt.dispose(); mat.dispose(); },
    };
}

/* Camera math for a face { center, normal, radius } in the room: how close until it covers the whole view. */
function atFace(T, camera, face, radius) {
    const t = Math.tan((camera.fov * Math.PI) / 360), diag = Math.sqrt(1 + camera.aspect ** 2);
    return face.center.clone().addScaledVector(face.normal, (radius * 0.86) / (t * diag));
}

/* dive: room -> into the screen -> through the tunnel -> the destination. Returns a per-frame step(dt). */
export function dive(T, { renderer, scene, camera, look, face, art, end, arrive, onOpen, draw }) {
    // a room with its own render passes hands them in
    const room = draw || (() => renderer.render(scene, camera));
    const tunnel = buildTunnel(T, { art, end });
    tunnel.resize(camera.aspect);
    const win = portal(T, renderer, tunnel);
    win.disc.position.copy(face.center);
    win.disc.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), face.normal);
    scene.add(win.disc);
    const saved = { near: camera.near };
    camera.near = 0.004;
    camera.updateProjectionMatrix();
    const p0 = camera.position.clone(), l0 = look.clone(), R = face.radius;
    const p1 = atFace(T, camera, face, R * 2.4);
    // a slight arc, so it reads as flying down into it, not a zoom
    const mid = p0.clone().lerp(p1, 0.55).add(new T.Vector3(0, 0.22, 0));
    const DIVE = 0.85, RIDE = 1.15;
    let t = 0, done = false, from = 0;
    return (dt) => {
        // wall clock, so a slow phone drops frames and not time
        from ||= performance.now() - dt * 1000;
        t = (performance.now() - from) / 1000;
        if (t < DIVE) {
            const k = clamp(t / DIVE), e = k * k * (2.2 - 1.2 * k);
            const a = p0.clone().lerp(mid, e), b = mid.clone().lerp(p1, e);
            camera.position.copy(a.lerp(b, e));
            camera.lookAt(l0.clone().lerp(face.center, clamp(k * 2.2)));
            const open = clamp((k - 0.15) / 0.85);
            win.disc.scale.setScalar(R * (0.2 + 0.8 * clamp(k * 3) + 1.4 * open * open));
            win.mat.uniforms.open.value = clamp((k - 0.8) * 5);
            onOpen?.(k);
            win.paint(0, dt);
            room();
            return;
        }
        const k = clamp((t - DIVE) / RIDE);
        tunnel.set(k, dt);
        renderer.clear();
        renderer.render(tunnel.scene, tunnel.camera);
        if (k >= 1 && !done) { done = true; win.dispose(); camera.near = saved.near; camera.updateProjectionMatrix(); arrive(); }
    };
}

/* emerge: the way home. We start inside the tunnel and come back out of the screen to where the camera belongs. */
export function emerge(T, { renderer, scene, camera, face, home, art, done }) {
    const tunnel = buildTunnel(T, { art });
    tunnel.resize(camera.aspect);
    const win = portal(T, renderer, tunnel);
    win.disc.position.copy(face.center);
    win.disc.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), face.normal);
    scene.add(win.disc);
    const near = camera.near;
    camera.near = 0.004;
    camera.updateProjectionMatrix();
    const R = face.radius, p1 = atFace(T, camera, face, R * 2.4);
    const RIDE = 0.45, OUT = 0.95;
    let t = 0, over = false;
    return (dt) => {
        t += dt;
        if (t < RIDE) { tunnel.set(0.62 - 0.55 * (t / RIDE), dt); renderer.render(tunnel.scene, tunnel.camera); return; }
        const k = clamp((t - RIDE) / OUT), e = 1 - Math.pow(1 - k, 3);
        camera.position.copy(p1).lerp(home.pos, e);
        camera.lookAt(face.center.clone().lerp(home.look, e));
        win.disc.scale.setScalar(R * (2.4 - 2.3 * clamp(k * 1.5)));
        win.mat.uniforms.open.value = 1 - clamp(k * 4);
        win.paint(0.07, dt);
        renderer.render(scene, camera);
        if (k >= 1 && !over) { over = true; win.dispose(); camera.near = near; camera.updateProjectionMatrix(); done(); }
    };
}

/* the destination page opens on the very picture the tunnel ended on, then lets go of it */
export function warpIn(base) {
    const img = document.createElement('img');
    img.alt = '';
    img.src = `${base}-${innerWidth < innerHeight ? 'p' : 'l'}.jpg`;
    img.style.cssText = `position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:9999;background:${BG};transition:opacity .7s ease`;
    (document.body || document.documentElement).append(img);
    const uncover = () => document.documentElement.classList.remove('warped');
    img.decode().then(uncover, uncover);
    const t0 = performance.now();
    return { land() { setTimeout(() => { img.style.opacity = '0'; img.style.pointerEvents = 'none'; setTimeout(() => img.remove(), 800); }, Math.max(0, 500 - (performance.now() - t0))); } };
}
