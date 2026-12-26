// A finer skin for the part of a model that is looked at up close. The ninja's hood is round, and its mesh is not: over the
// crown its outline had corners. Every edge that is too long gets a point in its middle, on the curve its two ends lean into
// (point-normal triangles), so the shape gets rounder while the file it comes in stays as small as it is.
//
// `split` is numbers in, numbers out. `finer` puts it on a mesh that hangs on one joint.

/** One round. `position` and `normal` hold three numbers for each point, `index` three points for each triangle. An edge between two
 *  points that are both `mine` is cut in half if it is longer than `longest`, and always on both sides of it, so nothing opens.
 *  Says which two points every new one lies between, where it is, which way it faces, and the triangles. */
export function split(position, normal, index, longest, mine = () => true) {
    const count = position.length / 3, cuts = new Map(), pairs = [], place = [], facing = [], out = [], limit = longest * longest;
    /** The point in the middle of an edge, or -1 if the edge stays whole. The triangle on the other side of it gets the same one. */
    const cut = (p, q) => {
        if (!mine(p) || !mine(q)) return -1;
        const a = Math.min(p, q), b = Math.max(p, q), key = a * count + b, known = cuts.get(key);
        if (known !== undefined) return known;
        const i = a * 3, j = b * 3, x = position[j] - position[i], y = position[j + 1] - position[i + 1], z = position[j + 2] - position[i + 2];
        let at = -1;
        if (x * x + y * y + z * z > limit) {
            at = count + pairs.length;
            pairs.push([a, b]);
            const lean = (x * normal[i] + y * normal[i + 1] + z * normal[i + 2]) / 8, back = -(x * normal[j] + y * normal[j + 1] + z * normal[j + 2]) / 8;
            let nx = normal[i] + normal[j], ny = normal[i + 1] + normal[j + 1], nz = normal[i + 2] + normal[j + 2];
            const far = Math.hypot(nx, ny, nz);
            if (far > 1e-6) { nx /= far; ny /= far; nz /= far; } else { nx = normal[i]; ny = normal[i + 1]; nz = normal[i + 2]; }
            facing.push(nx, ny, nz);
            for (let k = 0; k < 3; k++) place.push((position[i + k] + position[j + k]) / 2 - lean * normal[i + k] - back * normal[j + k]);
        }
        cuts.set(key, at);
        return at;
    };
    const spot = (v, k) => v < count ? position[v * 3 + k] : place[(v - count) * 3 + k];
    const far = (p, q) => Math.hypot(spot(p, 0) - spot(q, 0), spot(p, 1) - spot(q, 1), spot(p, 2) - spot(q, 2));
    for (let t = 0; t < index.length; t += 3) {
        let a = index[t], b = index[t + 1], c = index[t + 2], ab = cut(a, b), bc = cut(b, c), ca = cut(c, a);
        const cutEdges = (ab >= 0) + (bc >= 0) + (ca >= 0);
        if (!cutEdges) { out.push(a, b, c); continue; }
        if (cutEdges === 3) { out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); continue; }
        // Turned so that the first edge is cut, and the last one is not.
        while (ab < 0 || ca >= 0) { [a, b, c] = [b, c, a]; [ab, bc, ca] = [bc, ca, ab]; }
        if (cutEdges === 1) { out.push(a, ab, c, ab, b, c); continue; }
        out.push(ab, b, bc);
        if (far(a, bc) < far(ab, c)) out.push(a, ab, bc, a, bc, c);
        else out.push(a, ab, c, ab, bc, c);
    }
    return { pairs, place, facing, index: out };
}

/** The part of `mesh` that hangs on the joint `bone` and on nothing else, `rounds` times finer wherever an edge is longer than
 *  `longest`, in the units of the figure. The rest of it stays as it came. */
export function finer(T, mesh, { bone, longest, rounds = 2 }) {
    const { attributes, index: old } = mesh.geometry, { position, normal, skinIndex, skinWeight } = attributes, joint = mesh.skeleton.bones.indexOf(bone), limit = longest / mesh.bindMatrix.getMaxScaleOnAxis();
    if (joint < 0 || !old || !normal || !skinWeight) return mesh.geometry;
    const count = position.count, held = new Uint8Array(count), all = {};
    for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === joint && skinWeight.getComponent(i, k) > .99) held[i] = 1;
    for (const [name, from] of Object.entries(attributes)) {
        const size = from.itemSize, list = new Array(count * size);
        for (let i = 0, n = 0; i < count; i++) for (let k = 0; k < size; k++) list[n++] = from.getComponent(i, k);
        all[name] = { size, list };
    }
    let index = Array.from(old.array);
    for (let round = 0; round < rounds; round++) {
        // A new point lies between two that hang on it, so it does too.
        const made = split(all.position.list, all.normal.list, index, limit, (i) => i >= count || held[i] === 1);
        if (!made.pairs.length) break;
        ({ index } = made);
        for (const [name, { size, list }] of Object.entries(all)) {
            const own = { position: made.place, normal: made.facing }[name];
            if (own) for (const v of own) list.push(v);
            else for (const [a, b] of made.pairs) for (let k = 0; k < size; k++) list.push(name.startsWith('skin') ? list[a * size + k] : (list[a * size + k] + list[b * size + k]) / 2);
        }
    }
    const next = new T.BufferGeometry();
    for (const [name, { size, list }] of Object.entries(all)) next.setAttribute(name, name === 'skinIndex' ? new T.Uint16BufferAttribute(list, size) : new T.Float32BufferAttribute(list, size));
    next.setIndex(index);
    mesh.geometry.dispose();
    mesh.geometry = next;
    return next;
}
