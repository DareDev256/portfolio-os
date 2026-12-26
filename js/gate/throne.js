/* throne.js: the chair out there in the dark, for the visitor who goes looking. Cut stone, silver trim and a quilted
 * back in the purple of his name plate, inked like everybody else in the room. The seat, the arms and the top step are
 * where his pose expects them (js/gate/models.js, "throne"). */
import { RoundedBoxGeometry } from '../studio/vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from '../studio/vendor/BufferGeometryUtils.js';

// One half of the crown over his head, from the middle spike outwards and down to the seat.
const CROWN = [[0, 2.44], [.055, 2.17], [.155, 2.05], [.235, 2.29], [.30, 2.02], [.395, 1.90], [.485, 2.13], [.525, 1.80], [.485, 1.20], [.465, .50]];

export function makeThrone(T, models) {
    const texture = (size, paint, repeat = 1) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        paint(canvas.getContext('2d'), size);
        const map = new T.CanvasTexture(canvas);
        map.colorSpace = T.SRGBColorSpace;
        map.wrapS = map.wrapT = T.RepeatWrapping;
        map.repeat.setScalar(repeat);
        map.anisotropy = 4;
        return map;
    };
    const plain = (color) => texture(4, (ctx, w) => { ctx.fillStyle = color; ctx.fillRect(0, 0, w, w); });
    const stone = texture(256, (ctx, w) => {
        ctx.fillStyle = '#2b2636';
        ctx.fillRect(0, 0, w, w);
        for (let i = 0; i < 260; i++) {
            const x = (i * 97 + i * i * 13) % w, y = (i * 61 + i * i * 29) % w, long = 8 + (i * 37) % 44;
            ctx.strokeStyle = i % 9 ? i % 2 ? '#3b354a66' : '#1b172466' : '#8c81a34d';
            ctx.lineWidth = i % 9 ? 3 + i % 5 : 1;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + long, y - long * .32);
            ctx.stroke();
        }
    }, 1.4);
    // Four buttons to a tile, and the cloth swells between them.
    const quilt = texture(128, (ctx, w) => {
        const half = w / 2;
        ctx.fillStyle = '#33125f';
        ctx.fillRect(0, 0, w, w);
        for (const [x, y] of [[half, 0], [half, w], [0, half], [w, half]]) {
            const swell = ctx.createRadialGradient(x, y - 8, 2, x, y, half * .96);
            swell.addColorStop(0, '#7a3cc4');
            swell.addColorStop(.6, '#592894');
            swell.addColorStop(1, '#33125f');
            ctx.fillStyle = swell;
            ctx.beginPath();
            ctx.moveTo(x, y - half); ctx.lineTo(x + half, y); ctx.lineTo(x, y + half); ctx.lineTo(x - half, y);
            ctx.fill();
        }
        ctx.fillStyle = '#c3b4dd';
        for (const [x, y] of [[0, 0], [w, 0], [0, w], [w, w], [half, half]]) { ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
    }, 3);
    const runner = texture(64, (ctx, w) => {
        ctx.fillStyle = '#4a1d86';
        ctx.fillRect(0, 0, w, w);
        ctx.fillStyle = '#b9accf';
        for (const x of [5, w - 8]) ctx.fillRect(x, 0, 3, w);
    });

    const kinds = { stone: { map: stone, parts: [] }, trim: { map: plain('#9189a6'), parts: [] }, quilt: { map: quilt, parts: [] }, runner: { map: runner, parts: [] }, gem: { parts: [] } };
    const put = (kind, geometry, x = 0, y = 0, z = 0) => {
        const part = geometry.index ? geometry.toNonIndexed() : geometry;
        kinds[kind].parts.push(part.translate(x, y, z));
    };
    const both = (kind, make, x, y, z) => { for (const side of [-1, 1]) put(kind, make(), side * x, y, z); };
    const cut = (points, depth, bevel, holes = []) => {
        const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
        shape.holes = holes.map((hole) => new T.Path(hole.map(([x, y]) => new T.Vector2(x, y))));
        return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 });
    };
    const mirrored = (half) => [...half, ...half.filter(([x]) => x).map(([x, y]) => [-x, y]).reverse()];
    // The quilted panel ends in a pointed arch. `out` makes the frame round it.
    const arch = (out = 0) => mirrored([[0, 1.93 + out * 1.6], [.10, 1.86 + out * 1.4], [.21, 1.73 + out * 1.2], [.30, 1.55 + out * .6], [.335 + out, 1.36], [.335 + out, .73 - out]]);

    // Three steps with their corners cut off, and the runner down the middle.
    const steps = [[1.66, 1.18], [1.42, 1.00], [1.20, .84]];
    steps.forEach(([w, d], i) => {
        const x = w / 2, z = d / 2, c = .10;
        put('stone', cut([[-x + c, -z], [x - c, -z], [x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c]], .06, .014).rotateX(-Math.PI / 2), 0, i * .0933 + .016, .1);
        put('trim', new T.BoxGeometry(w - .24, .010, .012), 0, i * .0933 + .076, .1 + z);
        const next = steps[i + 1]?.[1] / 2 + .1 || .28, front = .1 + z;
        put('runner', new T.PlaneGeometry(.46, .0933), 0, i * .0933 + .0467, front + .012);
        put('runner', new T.PlaneGeometry(.46, front - next + .012).rotateX(-Math.PI / 2), 0, i * .0933 + .096, (front + next) / 2);
    });

    // The seat.
    put('stone', new RoundedBoxGeometry(.86, .34, .72, 2, .02), 0, .44, -.05);
    put('trim', cut([[0, .57], [.13, .44], [0, .31], [-.13, .44]], .014, 0, [[[0, .545], [.105, .44], [0, .335], [-.105, .44]]]), 0, 0, .312);
    put('trim', new T.BoxGeometry(.86, .022, .74), 0, .60, -.05);
    put('quilt', new RoundedBoxGeometry(.80, .13, .69, 4, .055), 0, .67, -.05);

    // The back: the crown is cut from one slab, the frame and the quilt lie on it.
    put('stone', cut(mirrored(CROWN), .13, .022), 0, 0, -.55);
    put('trim', cut(arch(.034), .05, .008, [arch(.002)]), 0, 0, -.41);
    put('quilt', cut(arch(), .055, .03), 0, 0, -.385);

    // The arms, each with a scroll at the front, on a column.
    both('stone', () => new RoundedBoxGeometry(.15, .11, .64, 2, .03), .47, .93, -.07);
    both('stone', () => new T.CylinderGeometry(.082, .082, .165, 14).rotateZ(Math.PI / 2), .47, .925, .25);
    both('trim', () => new T.CylinderGeometry(.052, .052, .175, 14).rotateZ(Math.PI / 2), .47, .925, .25);
    both('stone', () => new T.CylinderGeometry(.050, .072, .56, 6), .47, .58, .22);
    both('trim', () => new T.CylinderGeometry(.080, .080, .035, 6), .47, .315, .22);
    both('trim', () => new T.CylinderGeometry(.066, .066, .030, 6), .47, .835, .22);
    both('stone', () => new T.BoxGeometry(.09, .54, .46), .47, .60, -.10);

    // Two posts with a crystal each.
    both('stone', () => new T.CylinderGeometry(.056, .070, 1.62, 6), .605, 1.09, -.46);
    for (const y of [.33, 1.12, 1.88]) both('trim', () => new T.CylinderGeometry(.086, .086, .042, 6), .605, y, -.46);
    both('gem', () => new T.OctahedronGeometry(.082).scale(1, 1.9, 1), .605, 2.06, -.46);
    put('gem', new T.OctahedronGeometry(.034).scale(1, 1.5, .6), 0, 2.24, -.40);
    put('gem', new T.OctahedronGeometry(.040).scale(1, 1, .6), 0, .44, .33);

    const root = new T.Group();
    for (const [kind, { map, parts }] of Object.entries(kinds)) {
        const mesh = new T.Mesh(mergeGeometries(parts), kind === 'gem' ? new T.MeshBasicMaterial({ color: '#b887ff', toneMapped: false }) : new T.MeshBasicMaterial({ map }));
        parts.forEach((part) => part.dispose());
        root.add(mesh);
        if (kind !== 'gem') models.style(mesh, { width: kind === 'runner' ? 0 : .006, rim: .42, emission: kind === 'quilt' ? .42 : .30 });
        // Light on every cut edge of the stone.
        if (kind === 'stone') root.add(new T.LineSegments(new T.EdgesGeometry(mesh.geometry, 32), new T.LineBasicMaterial({ color: '#8b7bb0', transparent: true, opacity: .55 })));
    }
    return root;
}
