/* ships.js: "just shipped", a low display stand in front of the director's desk (4.81.0).
 *
 * One toy figure per recent project (modelled in Tripo Studio, textured, cel-shaded by anime.js like the
 * crew). Tap a figure for its card and its live link. Figures load after the set, each on its own: a
 * missing file leaves its spot empty and logs why, and the card still opens.
 */

export const SHIP_BASE = '/assets/studio/ships/';

export const SHIPS = [
    {
        id: 'onelesson', title: 'One Lesson', date: '14 NOV 26', tint: '#2fbf83', file: 'onelesson.gltf',
        what: 'Teach one home robot a skill and the whole fleet gets it. Undo it in one click. The robots are simulated.',
        call: 'A finalist among 98 projects at the MongoDB hackathon in Toronto.',
        link: { href: 'https://onelesson.jamesdare.com', text: 'Open One Lesson' },
    },
    {
        id: 'paystub', title: 'Ontario Paystub Checker', short: 'Paystub Checker', date: '30 NOV 26', tint: '#ff2d55', file: 'paystub.gltf',
        what: 'A free check of a paystub against Ontario’s Employment Standards Act, with the section beside every line. The photo is read on your phone and never uploaded.',
        call: 'It refuses rather than guesses. Information about the law, not legal advice.',
        link: { href: 'https://ontariopaystubchecker.ca', text: 'Check a paystub' },
    },
    {
        id: 'stagecheck', title: 'StageCheck', date: '16 NOV 26', tint: '#8f6bff', file: 'stagecheck.gltf',
        what: 'GO or NO-GO before you walk on stage: free guides for demo day. The Mac menu-bar app is not public yet.',
        call: 'It started with a MacBook that lost me a hackathon final.',
        link: { href: 'https://stagecheck.app', text: 'Read the guides' },
    },
];

export const STAND = { w: 1.74, h: 0.34, d: 0.5, gap: 0.57, figure: 0.55 };
/** Where the stand sits. A phone only sees about 1.4 units either side down here, so it moves in front of the chair. */
export const SHIPS_AT = { wide: { x: 2.6, z: 4.5, ry: -0.3, s: 1 }, narrow: { x: 0.98, z: 4.95, ry: -0.12, s: 0.66 } };
/** Tripo Studio exports these facing +X; a quarter turn back brings their fronts to the audience. */
export const FACING = -Math.PI / 2;
/** How far a figure sways either side of facing, in radians. */
export const SWAY = 0.14;
export const slotX = (i, n = SHIPS.length) => (i - (n - 1) / 2) * STAND.gap;
/** The next figure the pill walks to. */
export const nextShip = (id) => SHIPS[(SHIPS.findIndex((s) => s.id === id) + 1) % SHIPS.length].id;

export function createShips(THREE, { scene, hits, hitMat, narrow, reduce, onFigure }) {
    const g = new THREE.Group();
    g.name = 'ships';
    const white = new THREE.MeshStandardMaterial({ color: '#f3f4f7', roughness: 0.6 });
    const red = new THREE.MeshStandardMaterial({ color: '#ff2d55', roughness: 0.5 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(STAND.w, STAND.h, STAND.d), white);
    base.position.y = STAND.h / 2;
    base.castShadow = true;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(STAND.w + 0.01, 0.025, STAND.d + 0.01), red);
    strip.position.y = 0.03;
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0b0c10';
    ctx.font = '800 76px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JUST SHIPPED', c.width / 2, c.height / 2);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    label.position.set(0, STAND.h / 2 + 0.01, STAND.d / 2 + 0.004);
    g.add(base, strip, label);

    const figures = SHIPS.map((ship, i) => {
        const slot = new THREE.Group();
        slot.position.set(slotX(i), STAND.h, 0);
        const hit = new THREE.Mesh(new THREE.BoxGeometry(STAND.gap * 0.98, STAND.h + STAND.figure + 0.1, STAND.d + 0.1), hitMat);
        hit.position.set(slotX(i), (STAND.h + STAND.figure + 0.1) / 2, 0);
        hit.userData.hot = { type: 'ship', id: ship.id, label: `Just shipped · ${ship.title}`, tint: ship.tint };
        g.add(slot, hit);
        hits.push(hit);
        return { ship, slot, turn: 0, target: 0 };
    });

    function place(isNarrow) {
        const at = isNarrow ? SHIPS_AT.narrow : SHIPS_AT.wide;
        g.position.set(at.x, 0, at.z);
        g.rotation.y = at.ry;
        g.scale.setScalar(at.s);
        g.updateMatrixWorld(true);
    }
    place(narrow);
    scene.add(g);

    async function load() {
        const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
        const loader = new GLTFLoader();
        await Promise.all(figures.map(async (f) => {
            try {
                const root = (await loader.loadAsync(`${SHIP_BASE}${f.ship.file}`)).scene;
                const box = new THREE.Box3().setFromObject(root);
                const size = box.getSize(new THREE.Vector3());
                const k = Math.min(STAND.figure / Math.max(0.01, size.y), (STAND.gap * 0.92) / Math.max(0.01, size.x, size.z));
                root.scale.setScalar(k);
                const mid = box.getCenter(new THREE.Vector3());
                root.position.set(-mid.x * k, -box.min.y * k, -mid.z * k);
                root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
                // turned inside its own group, so the centring above stays true whatever way it faces
                const turned = new THREE.Group();
                turned.rotation.y = f.ship.facing ?? FACING;
                turned.add(root);
                f.slot.add(turned);
                onFigure?.(f.slot, 'crew');
            } catch (e) {
                console.warn(`studio: just-shipped figure ${f.ship.id} not loaded (${e.message})`);
            }
        }));
    }

    return {
        group: g,
        load,
        place,
        /** World position of a figure's middle, for the camera. */
        spot(id) {
            const f = figures.find((x) => x.ship.id === id) || figures[0];
            g.updateMatrixWorld(true);
            return f.slot.localToWorld(new THREE.Vector3(0, STAND.figure / 2, 0));
        },
        /** One full turn for the figure just picked. */
        spin(id) {
            const f = figures.find((x) => x.ship.id === id);
            if (f && !reduce) f.target += Math.PI * 2;
        },
        update(t, dt) {
            if (reduce) return;
            figures.forEach((f, i) => {
                f.turn += (f.target - f.turn) * Math.min(1, dt * 3.4);
                f.slot.rotation.y = f.turn + Math.sin(t * 0.7 + i * 2.1) * SWAY;
                f.slot.position.y = STAND.h + Math.max(0, Math.sin(t * 1.6 + i * 1.9)) * 0.018;
            });
        },
    };
}
