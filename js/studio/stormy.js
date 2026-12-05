/* stormy.js: the studio dog (4.82.0). James's micro American bully, on her bed beside the director's chair.
 *
 * Modelled in Tripo Studio from one photo of her, rigged as a quadruped, and keyed by hand (Tripo ships one
 * quadruped motion, the walk). She lies on her bed; a tap frames her, she looks up and wags, then settles.
 * The model loads only once the set is up and the browser is idle, so it never delays the first frame;
 * a missing file leaves the bed empty and logs why.
 */

export const STORMY_URL = '/assets/studio/stormy/stormy.gltf';
/** Beside the chair, opposite the "just shipped" stand. A phone sees about 1.4 units either side, so she moves in. */
export const STORMY_AT = { wide: { x: -2.15, z: 4.75, ry: 0.42, s: 1.25 }, narrow: { x: -0.92, z: 5.1, ry: 0.16, s: 0.9 } };
/** Her bed, from the photo: black bolster bed, pink donut pillow, pink plush toy. */
export const BED = { w: 0.74, d: 0.58, h: 0.075 };
export const SLATE = {
    scene: 'Stormy', take: 'K9', date: 'ON SET', role: 'STUDIO DOG', tint: '#c9a3ff',
    what: 'Micro American bully. She runs security from her bed beside the director’s chair.',
    call: 'Built in Tripo Studio from one photo of her, then rigged and animated by hand.',
};
/** What a tap plays, in order, before she lies back down. */
export const TAP_SEQUENCE = ['stop_look', 'happy'];

export function createStormy(THREE, { scene, hits, hitMat, narrow, reduce, onFigure }) {
    const g = new THREE.Group();
    g.name = 'stormy';
    const mat = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const black = mat('#141317'), black2 = mat('#201e24'), pink = mat('#e8869a', 0.85), hot = mat('#e0457f');
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    add(new THREE.BoxGeometry(BED.w, BED.h, BED.d), black, 0, BED.h / 2, 0);
    add(new THREE.BoxGeometry(BED.w - 0.12, 0.03, BED.d - 0.12), black2, 0, BED.h + 0.012, 0.02);
    const bolster = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.31, 0.1, 0.22], [-0.32, 0.1, -0.19], [-0.22, 0.1, -0.245], [0, 0.1, -0.25], [0.22, 0.1, -0.245], [0.32, 0.1, -0.19], [0.31, 0.1, 0.22]].map((p) => new THREE.Vector3(...p))), 24, 0.055, 8);
    add(bolster, black, 0, 0, 0);
    add(new THREE.TorusGeometry(0.085, 0.04, 8, 18), pink, 0.2, 0.135, -0.1).rotation.x = Math.PI / 2 - 0.25;
    [[0, 0, 0, 0.04], [0, 0.045, 0.02, 0.03], [-0.03, 0.005, 0.04, 0.018]].forEach(([x, y, z, r]) => add(new THREE.IcosahedronGeometry(r, 1), hot, 0.27 + x, 0.12 + y, 0.13 + z));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(BED.w + 0.1, 0.6, BED.d + 0.1), hitMat);
    hit.position.set(0, 0.3, 0);
    hit.userData.hot = { type: 'stormy', id: 'stormy', label: 'Stormy · studio dog', tint: SLATE.tint };
    g.add(hit);
    hits.push(hit);

    function place(isNarrow) {
        const at = isNarrow ? STORMY_AT.narrow : STORMY_AT.wide;
        g.position.set(at.x, 0, at.z);
        g.rotation.y = at.ry;
        g.scale.setScalar(at.s);
        g.updateMatrixWorld(true);
    }
    place(narrow);
    scene.add(g);

    let mixer = null, clips = {}, current = null, queue = [], dog = null;
    function play(name, { loop = false, fade = 0.35 } = {}) {
        const clip = clips[name];
        if (!mixer || !clip) return;
        const next = mixer.clipAction(clip);
        next.reset();
        next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
        next.clampWhenFinished = !loop;
        if (current && current !== next) next.crossFadeFrom(current, fade, false);
        next.play();
        current = next;
    }
    /** The cel look's ink hull is a plain mesh; on a skinned body it would stay in the rest pose, so hers skins too. */
    function skinInk(root) {
        const bodies = [];
        root.traverse((o) => { if (o.isSkinnedMesh && !o.userData.ink) bodies.push(o); }); // collect first: adding while walking never ends
        bodies.forEach((o) => {
            o.children.filter((c) => c.userData.ink).forEach((c) => o.remove(c));
            const ink = new THREE.MeshBasicMaterial({ color: '#141018', side: THREE.BackSide });
            ink.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n\ttransformed += normalize( objectNormal ) * 0.012;'); };
            const hull = new THREE.SkinnedMesh(o.geometry, ink);
            hull.bind(o.skeleton, o.bindMatrix);
            hull.userData.ink = true;
            hull.castShadow = false;
            hull.raycast = () => {};
            o.add(hull);
        });
    }
    async function load() {
        try {
            const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
            const gl = await new GLTFLoader().loadAsync(STORMY_URL);
            dog = gl.scene;
            dog.position.set(-0.02, BED.h + 0.025, 0.02);
            dog.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
            g.add(dog);
            onFigure?.(dog, 'crew');
            skinInk(dog);
            mixer = new THREE.AnimationMixer(dog);
            gl.animations.forEach((c) => { clips[c.name] = c; });
            mixer.addEventListener('finished', () => { const n = queue.shift(); if (n) play(n); else play('lie', { loop: true, fade: 0.6 }); });
            play('lie', { loop: true, fade: 0 });
            if (reduce) mixer.setTime(0.8); // one still frame of her lying down; update() never advances it
        } catch (e) {
            console.warn(`studio: stormy not loaded (${e.message})`);
        }
    }
    /** Load once the set has drawn and the browser has a quiet moment. */
    function loadWhenIdle() {
        const go = () => load();
        if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 4000 });
        else setTimeout(go, 1500);
    }

    return {
        group: g,
        load,
        loadWhenIdle,
        place,
        /** World position of her middle, for the camera. */
        spot() {
            g.updateMatrixWorld(true);
            return g.localToWorld(new THREE.Vector3(0, 0.3, 0));
        },
        /** A tap: she looks up at you, wags, then lies back down. */
        greet() {
            if (!mixer || reduce) return;
            queue = TAP_SEQUENCE.slice(1);
            play(TAP_SEQUENCE[0], { fade: 0.3 });
        },
        update(t, dt) {
            if (mixer && !reduce) mixer.update(Math.min(dt, 0.05));
        },
    };
}
