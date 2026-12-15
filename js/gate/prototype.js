import { mergeGeometries } from '../studio/vendor/BufferGeometryUtils.js';

const STEEL = '#87878e';
const EDGE = '#a9a7b2';
const FRAME = '#292831';
const DARK = '#14131d';
const JOINT = '#565761';
const CAUTION = '#dfbc35';
const VIOLET = '#bc73ff';

export function makePrototype(T) {
    const root = new T.Group();
    const material = new T.MeshStandardMaterial({ vertexColors: true, metalness: .29, roughness: .58 });
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = 'attribute float coreLight; varying float protoLight;\n' + shader.vertexShader
            .replace('#include <color_vertex>', '#include <color_vertex>\n protoLight = coreLight;');
        shader.fragmentShader = 'varying float protoLight;\n' + shader.fragmentShader
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * protoLight;');
    };
    material.customProgramCacheKey = () => 'gate-prototype';
    const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
    const batches = [];
    let pieces = [];
    function add(source, color, light = 0) {
        const geometry = source.index ? source.toNonIndexed() : source;
        if (geometry !== source) source.dispose();
        geometry.deleteAttribute('uv');
        const count = geometry.attributes.position.count;
        const tint = new T.Color(color);
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
        geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
        geometry.setAttribute('coreLight', new T.BufferAttribute(new Float32Array(count).fill(light), 1));
        pieces.push(geometry);
    }
    function box(w, h, d, x, y, z, color = FRAME, twist = 0) {
        add(new T.BoxGeometry(w, h, d).rotateZ(twist).translate(x, y, z), color);
    }
    function ball(radius, x, y, z, color = JOINT, sx = 1, sy = 1, sz = 1, light = 0) {
        add(new T.SphereGeometry(radius, 12, 8).scale(sx, sy, sz).translate(x, y, z), color, light);
    }
    function rod(a, b, r, color = FRAME, light = 0) {
        const start = v(...a), end = v(...b), axis = end.clone().sub(start);
        const rotation = new T.Quaternion().setFromUnitVectors(v(0, 1), axis.clone().normalize());
        const geometry = new T.CylinderGeometry(r, r, axis.length(), 7);
        geometry.applyQuaternion(rotation).translate(...start.lerp(end, .5));
        add(geometry, color, light);
    }
    function bevel(shape, z, depth, color, thickness = .009, light = 0) {
        const geometry = new T.ExtrudeGeometry(shape, {
            depth, bevelEnabled: thickness > 0, bevelThickness: thickness, bevelSize: thickness,
            bevelSegments: 1, curveSegments: 8,
        });
        add(geometry.translate(0, 0, z), color, light);
    }
    function plate(points, z, depth, color, thickness, light) {
        const path = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
        path.closePath();
        bevel(path, z, depth, color, thickness, light);
    }
    function batch(pivot, from, tilt, delay) {
        const seat = v(...pivot);
        const geometry = mergeGeometries(pieces).translate(...seat.clone().negate());
        pieces.forEach((part) => part.dispose());
        pieces = [];
        const mesh = new T.Mesh(geometry, material);
        root.add(mesh);
        batches.push({ mesh, seat, offset: v(...from), tilt, delay });
    }

    // Exposed steel legs, one partial shin plate and two wide, rounded boots.
    for (const side of [-1, 1]) {
        const x = side * .16;
        const hip = [x, .91, 0], knee = [side * .184, .58, .025], ankle = [side * .205, .24, -.012];
        rod(hip, knee, .028);
        rod(knee, ankle, .029);
        ball(.061, ...hip);
        ball(.066, ...knee);
        ball(.046, ...ankle, STEEL);
        ball(.115, ankle[0], .208, .043, DARK, 1.10, .52, 1.45);
        ball(.108, ankle[0], .228, .092, STEEL, 1.08, .54, 1.18);
        if (side > 0) box(.092, .054, .073, ankle[0] - .015, .37, .006, EDGE, .07);
    }
    batch([0, .57, 0], [0, -.60, -.51], .29, 0);

    // A narrow exposed spine, crossbars, piping and a suspended violet chest core.
    rod([0, .89, 0], [0, 1.49, 0], .043, JOINT);
    box(.27, .062, .086, 0, .91, 0, FRAME);
    box(.128, .036, .081, 0, 1.027, .022, EDGE);
    box(.115, .038, .071, 0, 1.145, .023, JOINT);
    rod([-.27, 1.434, 0], [.27, 1.434, 0], .034, JOINT);
    ball(.110, 0, 1.271, .006, DARK, 1.08, 1.08, .85);
    ball(.078, 0, 1.271, .052, VIOLET, 1, 1, .85, 1.7);
    rod([0, 1.194, .113], [0, 1.347, .113], .012, EDGE);
    for (const side of [-1, 1]) {
        rod([side * .086, 1.274, .069], [side * .155, 1.294, .010], .013, STEEL);
        rod([side * .155, 1.294, .010], [side * .144, 1.417, -.003], .011, JOINT);
    }
    rod([-.089, 1.27, -.003], [-.104, 1.16, .039], .009, CAUTION);
    rod([-.104, 1.16, .039], [-.042, 1.12, .041], .009, CAUTION);
    plate([[-.126, 1.452], [.129, 1.452], [.109, 1.377], [.063, 1.35], [-.097, 1.361], [-.135, 1.405]],
        .055, .022, FRAME);
    for (const x of [-.106, .105]) ball(.012, x, 1.426, .090, EDGE);
    // Pi marking on the chassis.
    rod([-.041, 1.422, .09], [.041, 1.422, .09], .006, VIOLET, .6);
    rod([-.021, 1.423, .09], [-.027, 1.376, .09], .006, VIOLET, .6);
    rod([.019, 1.423, .09], [.017, 1.381, .09], .006, VIOLET, .6);
    rod([.017, 1.381, .09], [.035, 1.377, .09], .006, VIOLET, .6);
    batch([0, 1.245, 0], [.11, .42, -.88], -.44, .20);

    // Ball joints, thin armatures, adjustable clamps and articulated glove silhouettes.
    for (const side of [-1, 1]) {
        const shoulder = [side * .264, 1.433, 0], elbow = [side * .354, 1.161, .018], wrist = [side * .410, .891, .038];
        ball(.064, ...shoulder);
        ball(.044, ...elbow);
        rod(shoulder, elbow, .024);
        rod(elbow, wrist, .025);
        ball(.038, ...wrist, STEEL);
        ball(.052, side * .418, .844, .054, DARK, .82, 1.15, .66);
        for (let j = 0; j < 3; j++) {
            const x = side * (.403 + j * .019);
            rod([x, .829, .068], [x + side * .009, .778 + j * .008, .087], .009, JOINT);
        }
        rod([side * .389, .851, .067], [side * .379, .806, .077], .011, JOINT);
        if (side > 0) {
            box(.085, .051, .067, .370, 1.106, .025, STEEL, .20);
            box(.073, .040, .062, .403, .926, .036, EDGE, .19);
        }
    }
    batch([0, 1.14, 0], [.99, .13, -.20], -.48, .40);

    // Unfinished armor wears caution triangles on one side, as on the turnaround.
    plate([[-.337, 1.477], [-.260, 1.521], [-.186, 1.493], [-.205, 1.411], [-.363, 1.377]], -.034, .116, STEEL);
    plate([[-.343, 1.421], [-.314, 1.435], [-.327, 1.401]], .092, 0, CAUTION, 0);
    plate([[-.398, 1.156], [-.336, 1.104], [-.389, .909], [-.466, .892], [-.447, 1.011]], .013, .055, STEEL);
    plate([[-.429, 1.026], [-.399, 1.048], [-.402, 1.012]], .078, 0, CAUTION, 0);
    plate([[-.186, .995], [-.112, .939], [-.170, .843], [-.245, .790], [-.238, .915]], .024, .039, STEEL);
    plate([[-.230, .479], [-.160, .442], [-.163, .254], [-.297, .239], [-.272, .395]], .031, .065, STEEL);
    plate([[-.251, .335], [-.209, .335], [-.231, .301]], .108, 0, CAUTION, 0);
    for (const [x, y, z] of [[-.249, 1.454, .097], [-.375, 1.085, .079], [-.425, .932, .079],
        [-.192, .917, .076], [-.242, .421, .108], [-.260, .274, .108]]) ball(.012, x, y, z, EDGE);
    batch([-.26, 1.04, .05], [-.86, .42, .35], .54, .65);

    // Three horns, a beveled brow and the tapered violet eyes from the front view.
    rod([0, 1.45, 0], [0, 1.62, 0], .046, JOINT);
    ball(.206, 0, 1.691, -.014, DARK, 1.08, 1.03, .84);
    for (const side of [-1, 1]) {
        const horn = new T.Shape();
        horn.moveTo(side * .128, 1.724);
        horn.quadraticCurveTo(side * .319, 1.778, side * .387, 2.035);
        horn.quadraticCurveTo(side * .339, 2.115, side * .269, 2.155);
        horn.quadraticCurveTo(side * .318, 2.042, side * .216, 1.929);
        horn.lineTo(side * .125, 1.849);
        horn.closePath();
        bevel(horn, -.045, .131, STEEL);
        plate([[.100, 1.712], [.191, 1.757], [.178, 1.679], [.108, 1.609]].map(([x, y]) => [side * x, y]),
            .082, .049, JOINT);
        plate([[.051, 1.691], [.157, 1.747], [.143, 1.706], [.101, 1.667], [.058, 1.672]].map(([x, y]) => [side * x, y]),
            .146, .012, VIOLET, .003, 2.1);
        for (let j = 0; j < 3; j++) box(.033, .013, .009, side * (.246 + j * .022), 1.853 + j * .026, .093, DARK, side * -.57);
    }
    plate([[-.191, 1.771], [-.139, 1.838], [0, 1.764], [.139, 1.838], [.191, 1.771], [.043, 1.699], [0, 1.658], [-.043, 1.699]],
        .109, .054, STEEL);
    plate([[-.049, 1.851], [-.042, 1.974], [0, 2.221], [.038, 1.974], [.060, 1.851], [0, 1.81]],
        .058, .084, EDGE, .006);
    batch([0, 1.74, 0], [0, .78, -.50], .39, .88);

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
