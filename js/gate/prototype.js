// PROTO 01, the body the crew is building for pi.exe. One figure from a file, cut into the five pieces it is put together
// from: legs, trunk, the bare arm, the armoured arm and the head. They fly in one after the other and lock.
import { PI, lines } from './knight.js';

const TALL = 2.05, FLOOR = .17;
/** Where each piece turns while it flies, where it comes from, how it tumbles and when it sets off. In the bay's own units. */
const PIECES = {
    legs: [[0, .57, 0], [0, -.60, -.51], .29, 0],
    trunk: [[0, 1.245, 0], [.11, .42, -.88], -.44, .20],
    bare: [[.30, 1.14, 0], [.99, .13, -.20], -.48, .40],
    plated: [[-.30, 1.14, 0], [-.86, .42, .35], .54, .65],
    head: [[0, 1.74, 0], [0, .78, -.50], .39, .88],
};
/** Which piece a point of him belongs to. `x` is out to his left and `y` up, in parts of his height. */
export function pieceAt(x, y) {
    const out = Math.abs(x);
    // The shoulders reach higher than the neck.
    if (y > .722 || (y > .684 && out < .078)) return 'head';
    const side = x > 0 ? 'bare' : 'plated';
    if (y > .46 ? out > .088 : out > .140 && y > .28) return side;
    return y < .435 ? 'legs' : 'trunk';
}
/** What shines: his eyes and the core in his chest. */
export const shines = (x, y, z) => z > 0 && ((y > .70 && y < .80 && Math.abs(x) < .10) || Math.hypot(x, y - .592) < .048);

export async function makePrototype(T, models) {
    const root = new T.Group(), batches = [], v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const file = await models.optional('/assets/gate/proto.glb');
    if (file) build(file.scene);

    function build(scene) {
        scene.updateMatrixWorld(true);
        let source;
        scene.traverse((node) => { if (node.isMesh) source = node; });
        const from = source.geometry, count = from.attributes.position.count, spot = new Float32Array(count * 3), facing = new Float32Array(count * 3), light = new Float32Array(count);
        const p = v(), turn = new T.Matrix3().getNormalMatrix(source.matrixWorld), box = new T.Box3().setFromObject(source, true), high = box.max.y - box.min.y, mid = box.getCenter(v());
        for (let i = 0; i < count; i++) {
            p.fromBufferAttribute(from.attributes.position, i).applyMatrix4(source.matrixWorld).sub(mid).divideScalar(high);
            p.y += .5;
            light[i] = Number(shines(p.x, p.y, p.z));
            p.toArray(spot, i * 3);
            p.fromBufferAttribute(from.attributes.normal, i).applyMatrix3(turn).normalize().toArray(facing, i * 3);
        }
        const faces = Object.fromEntries(Object.keys(PIECES).map((name) => [name, []])), index = from.index;
        for (let i = 0; i < index.count; i += 3) {
            const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)), at = (k) => (spot[a * 3 + k] + spot[b * 3 + k] + spot[c * 3 + k]) / 3;
            faces[pieceAt(at(0), at(1))].push(a, b, c);
        }
        for (const [name, [pivot, offset, tilt, delay]] of Object.entries(PIECES)) {
            const geometry = new T.BufferGeometry(), seat = v(...pivot), used = new Map(), list = [];
            const ids = faces[name].map((id) => { if (!used.has(id)) { used.set(id, list.length); list.push(id); } return used.get(id); });
            const pick = (array, size) => new T.BufferAttribute(Float32Array.from({ length: list.length * size }, (_, i) => array(list[Math.floor(i / size)], i % size)), size);
            geometry.setAttribute('position', pick((id, k) => spot[id * 3 + k] * TALL + (k === 1 ? FLOOR : 0), 3));
            geometry.setAttribute('normal', pick((id, k) => facing[id * 3 + k], 3));
            geometry.setAttribute('uv', pick((id, k) => k ? from.attributes.uv.getY(id) : from.attributes.uv.getX(id), 2));
            geometry.setAttribute('coreLight', pick((id) => light[id], 1));
            geometry.setIndex(ids);
            geometry.translate(...seat.clone().negate());
            const mesh = new T.Mesh(geometry, source.material.clone());
            models.style(mesh, { width: .0092, rim: .46, emission: .17, hard: .9, thin: true, plates: [.045, .135], bands: true });
            shine(mesh.material);
            if (name === 'trunk') mesh.add(sign(spot, seat));
            root.add(mesh);
            batches.push({ mesh, seat, offset: v(...offset), tilt, delay });
        }
        from.dispose();
        source.material.dispose();
    }
    function shine(material) {
        const before = material.onBeforeCompile, key = material.customProgramCacheKey();
        material.onBeforeCompile = (shader, renderer) => {
            before(shader, renderer);
            shader.vertexShader = 'attribute float coreLight; varying float protoLight;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n protoLight = coreLight;');
            shader.fragmentShader = 'varying float protoLight;\n' + shader.fragmentShader.replace('#include <dithering_fragment>', `
                #include <dithering_fragment>
                float violet = smoothstep(.10, .30, diffuseColor.b - diffuseColor.g) * smoothstep(.16, .40, diffuseColor.r);
                gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.86, .46, 1.) * (.55 + 1.1 * diffuseColor.b), protoLight * violet);`);
        };
        material.customProgramCacheKey = () => `gate-proto-${key}`;
    }
    /** The pi on the plate over his core: pi.exe's own pen strokes, so it always has its right shape. */
    function sign(spot, seat) {
        const middle = .661, size = .70, points = [], ids = [];
        // The front of the plate where each corner lies, so the sign follows it.
        const front = (x, y) => { let z = 0, near = 1e9; for (let i = 0; i < spot.length; i += 3) { const far = Math.hypot(spot[i] - x, spot[i + 1] - y); if (spot[i + 2] > 0 && far < near) { near = far; z = spot[i + 2]; } } return z; };
        const depth = Math.max(front(0, middle), front(-.03, middle), front(.03, middle), front(0, middle - .02)) + .004;
        for (const [[ax, ay], [bx, by], ra, rb] of lines(PI.strokes)) {
            const long = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / long, ny = (bx - ax) / long, at = points.length / 3;
            for (const [x, y] of [[ax + nx * ra, ay + ny * ra], [ax - nx * ra, ay - ny * ra], [bx + nx * rb, by + ny * rb], [bx - nx * rb, by - ny * rb]])
                points.push(x * size * TALL * .55 - seat.x, (middle + y * size * .55) * TALL + FLOOR - seat.y, depth * TALL - seat.z);
            ids.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
        }
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
        geometry.setIndex(ids);
        return new T.Mesh(geometry, new T.MeshBasicMaterial({ color: '#e6c4ff', side: T.DoubleSide, toneMapped: false }));
    }

    const sparkGeometry = new T.BufferGeometry();
    const sparkPositions = new Float32Array(18 * 6);
    const vertices = new T.BufferAttribute(sparkPositions, 3).setUsage(T.DynamicDrawUsage);
    sparkGeometry.setAttribute('position', vertices);
    const sparks = new T.LineSegments(sparkGeometry,
        new T.LineBasicMaterial({ color: '#f0b7ff', transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    sparks.frustumCulled = false;
    root.add(sparks);
    const flight = .66;
    const workPoint = v();
    function update(time, still, low) {
        let age = Infinity;
        let origin = null;
        for (const { mesh, seat, offset, tilt, delay } of batches) {
            const t = still ? 1 : T.MathUtils.clamp((time - delay) / flight, 0, 1);
            const settle = Math.sin(Math.PI * T.MathUtils.smoothstep(t, .82, 1)) * .019;
            const remaining = (1 - t) ** 2.5 - settle;
            mesh.visible = still || time >= delay;
            mesh.position.copy(seat).addScaledVector(offset, remaining);
            mesh.rotation.set(tilt * remaining, tilt * remaining * 1.8, -tilt * remaining);
            if (time >= delay + flight && time - delay - flight < age) {
                origin = seat;
                age = time - delay - flight;
            }
        }
        const workTime = time - 1.8;
        const strike = Math.floor(workTime / 2.1);
        const cycle = workTime % 2.1;
        const hit = workTime >= 0 ? { side: strike % 2, cycle } : null;
        if (hit && cycle >= .58) {
            origin = workPoint.set(hit.side ? .265 : -.235, hit.side ? 1.25 : 1.07, .16);
            age = cycle - .58;
        }
        sparks.visible = !still && !low && !!origin && age < .22;
        if (!sparks.visible) return hit;
        sparks.material.opacity = 1 - age / .22;
        for (let i = 0; i < sparkPositions.length / 6; i++) {
            const angle = i * 2.39996, speed = 1.05 + (i % 4) * .45;
            const dx = Math.cos(angle) * speed, dy = Math.sin(angle) * speed * .78, dz = .85 - (i % 6) * .28;
            const tail = Math.max(0, age - .045);
            vertices.setXYZ(i * 2, origin.x + dx * tail, origin.y + dy * tail - 2.3 * tail ** 2, origin.z + dz * tail);
            vertices.setXYZ(i * 2 + 1, origin.x + dx * age, origin.y + dy * age - 2.3 * age ** 2, origin.z + dz * age);
        }
        vertices.needsUpdate = true;
        return hit;
    }

    return { root, update };
}
