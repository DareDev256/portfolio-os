/* What he wears: a black jacket whose hood and zip open, two braids under it, and the dark in the hood while it is up.
   He is one file of parts on one set of bones, told apart by the names of their materials. The jacket carries six shapes:
   the hood lifted, pushed back, over his crown, behind his head and lying on his back, and the zip open. */

import { dissolve } from './walk-in.js';

/** How far the hood is off (0 low over his face, 1 pushed back, 2 lying on his back) and which shape stands there. */
const HOOD = [[0, null], [.5, 'lift'], [1, 'back'], [1.33, 'over'], [1.67, 'behind'], [2, 'down']];
const SHAPES = ['lift', 'back', 'over', 'behind', 'down', 'open'];
/** The part of each shape for a hood at `hood` and a zip at `zip`, in the order the file keeps them. */
export function shapes(hood, zip) {
    const parts = Object.fromEntries(SHAPES.map((name) => [name, 0])), at = Math.min(2, Math.max(0, hood));
    const next = Math.max(1, HOOD.findIndex(([value]) => value >= at)), [low, from] = HOOD[next - 1], [high, to] = HOOD[next], share = (at - low) / (high - low);
    if (from) parts[from] = 1 - share;
    parts[to] = share;
    parts.open = Math.min(1, Math.max(0, zip));
    return SHAPES.map((name) => parts[name]);
}
/** How dark it is in the hood. His face comes out of it as the hood goes back. */
export const darkness = (hood) => { const t = Math.min(1, Math.max(0, (hood - .12) / .70)); return 1 - t * t * (3 - 2 * t); };

/** `parts`: his meshes by name. `tools`: how this room paints cloth, skin and lines. */
export function dress(T, { parts, B, reveal, energy, tools: { style, inkHull, ramp }, scale }) {
    const { body, head, handL, handR, hair, hairline, tee, coat } = parts, dark = { value: 1 }, line = '#0d0912';
    const shade = (material) => {
        const before = material.onBeforeCompile, key = material.customProgramCacheKey();
        material.onBeforeCompile = (shader, renderer) => {
            before.call(material, shader, renderer);
            shader.uniforms.gateDark = dark;
            const { fragmentShader } = shader, end = fragmentShader.lastIndexOf('}');
            shader.fragmentShader = `uniform float gateDark;\n${fragmentShader.slice(0, end)} gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.0035, .0025, .0055), gateDark);\n}`;
        };
        material.customProgramCacheKey = () => `${key}-dark`;
    };
    const face = style(head, { scale, rim: .58, energy, line, width: .005 });
    const inks = { body: style(body, { scale, rim: .80, energy, black: true, line, width: .006 }).ink, head: face.ink };
    const hands = [handL, handR].map((mesh) => { const { ink, hull } = style(mesh, { scale, rim: .58, energy, line, width: .005 }); inks[mesh.material.uuid] = ink; return [mesh, hull]; });
    style(hair, { scale, rim: .50, energy, ink: false });
    hair.material.alphaTest = .5;
    hairline.material.dispose();
    hairline.material = new T.MeshBasicMaterial({ color: '#0b080b', side: T.BackSide });
    tee.material.dispose();
    tee.material = new T.MeshToonMaterial({ color: '#17151a', gradientMap: ramp, emissive: '#17151a', emissiveIntensity: .31, side: T.DoubleSide });
    style(coat, { scale, rim: 1.02, energy, black: true, ink: false });
    coat.material.side = T.DoubleSide;
    const { ink: seam, hull } = inkHull(coat, .005, scale, line);
    // The line round the jacket opens with it.
    hull.morphTargetInfluences = coat.morphTargetInfluences;
    for (const mesh of [hair, hairline, tee]) mesh.frustumCulled = false;

    /* Up, the hood turns with his head. Lying on his back it stays with his shoulders. So each point has two ways to hang
     * from his bones, and what is between them is mixed when the hood moves. */
    const { skinIndex, skinWeight, uv1 } = coat.geometry.attributes, { count } = skinIndex;
    const [skull, neck, chest] = ['Head', 'Neck', 'Spine2'].map((name) => coat.skeleton.bones.indexOf(B[name]));
    const bones = new Uint16Array(count * 4), up = new Float32Array(count * 4), down = new Float32Array(count * 4), open = new Float32Array(count * 4);
    let hoodMost = 1e-6, collarMost = 1e-6;
    for (let i = 0; i < count; i++) { hoodMost = Math.max(hoodMost, uv1.getX(i)); collarMost = Math.max(collarMost, uv1.getY(i)); }
    for (let i = 0; i < count; i++) {
        const own = {}, isHood = uv1.getX(i) / hoodMost, isCollar = uv1.getY(i) / collarMost;
        for (let j = 0; j < 4; j++) own[skinIndex.getComponent(i, j)] = (own[skinIndex.getComponent(i, j)] ?? 0) + skinWeight.getComponent(i, j);
        const high = isHood > .01 || isCollar > .01, rest = Object.keys(own).map(Number).filter((bone) => !high || ![skull, neck, chest].includes(bone)).sort((a, b) => own[b] - own[a]);
        const four = high ? [skull, neck, chest, rest[0] ?? 0] : [...rest, 0, 0, 0, 0].slice(0, 4), seen = new Set();
        const weight = four.map((bone) => { if (seen.has(bone)) return 0; seen.add(bone); return own[bone] ?? 0; }), sum = weight.reduce((a, b) => a + b, 0) || 1;
        for (let j = 0; j < 4; j++) {
            const now = weight[j] / sum, low = high ? [.06, .44, .50, 0][j] : now, loose = high ? [weight[0] * .35, weight[1] + weight[0] * .40, weight[2] + weight[0] * .25, weight[3]][j] / sum : now;
            bones[i * 4 + j] = four[j];
            up[i * 4 + j] = now;
            down[i * 4 + j] = low * isHood;
            open[i * 4 + j] = loose * isCollar;
            // What is neither hood nor collar never changes.
        }
        coat.geometry.userData.free ??= new Float32Array(count * 2);
        coat.geometry.userData.free.set([isHood, isCollar], i * 2);
    }
    const free = coat.geometry.userData.free, hang = new T.BufferAttribute(up.slice(), 4).setUsage(T.DynamicDrawUsage);
    coat.geometry.setAttribute('skinIndex', new T.BufferAttribute(bones, 4));
    coat.geometry.setAttribute('skinWeight', hang);
    coat.geometry.deleteAttribute('uv1');

    for (const mesh of [head, hair]) shade(mesh.material);
    const paints = [body, head, handL, handR, hair, hairline, tee, coat].map((mesh) => mesh.material);
    const worn = { hood: -1, zip: -1 };
    /** Hood and zip, any time: numbers in, cloth and light follow. */
    function wear(hood, zip) {
        if (hood === worn.hood && zip === worn.zip) return;
        shapes(hood, zip).forEach((value, i) => { coat.morphTargetInfluences[i] = value; });
        dark.value = darkness(hood);
        // In the dark not even the line round his face shows.
        face.hull.visible = dark.value < .995;
        // With the hood low nobody sees his hair or his collar from inside, so the page does not draw them.
        hair.visible = hairline.visible = hood > .02;
        tee.visible = zip > .01;
        const lying = Math.max(0, hood - 1), was = Math.max(0, worn.hood - 1);
        if (lying !== was || zip !== worn.zip) {
            const { array } = hang;
            for (let i = 0; i < count; i++) {
                const a = free[i * 2] * lying, b = free[i * 2 + 1] * zip;
                if (!free[i * 2] && !free[i * 2 + 1]) continue;
                for (let j = i * 4; j < i * 4 + 4; j++) array[j] = up[j] * (1 - a - b) + down[j] * lying + open[j] * zip;
            }
            hang.needsUpdate = true;
        }
        Object.assign(worn, { hood, zip });
    }
    wear(0, 0);
    return {
        wear, worn, skin: head, ink: inks.head,
        /** What his hood, his jacket and his pockets cover. No copy of him is made from any of it. */
        under: [head, hair, hairline, tee, handL, handR],
        /** Which hands are out of his pockets: none, his left, or both. */
        hands(shown) { hands.forEach((pair, i) => pair.forEach((mesh) => { mesh.visible = shown === 'both' || (!!shown && !i); })); },
        /** After his eyes were given to his face: he comes and goes in tiles, all of him alike. */
        seal() { for (const material of [...paints, ...Object.values(inks), seam]) dissolve(material, reveal, energy); },
    };
}
