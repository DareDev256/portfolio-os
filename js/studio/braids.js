/* Hanging braids for the shooting figure: the model's cornrows stop at the skull, which reads as a bare dome from behind.
 * Roots are found on the model's own head, so they sit on its surface whatever the export's scale. */
export function addBraids(T, { man, skin, B }, gradientMap) {
    if (!skin || !B.Head) return null;
    const { bones, boneInverses } = skin.skeleton, head = bones.indexOf(B.Head);
    const at = (bone) => new T.Vector3().setFromMatrixPosition(boneInverses[bones.indexOf(bone)].clone().invert());
    const ours = new Set(bones.map((b, i) => (/Head/.test(b.name) ? i : -1)).filter((i) => i >= 0));
    const pos = skin.geometry.attributes.position, idx = skin.geometry.attributes.skinIndex, wt = skin.geometry.attributes.skinWeight;
    const pts = [], box = new T.Box3(), v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
        let w = 0;
        for (let k = 0; k < 4; k++) if (ours.has(idx.getComponent(i, k))) w += wt.getComponent(i, k);
        if (w < .5) continue;
        v.fromBufferAttribute(pos, i).applyMatrix4(skin.bindMatrix);
        pts.push(v.clone()); box.expandByPoint(v);
    }
    if (pts.length < 50) return null;
    const mid = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()), H = size.y;
    // which way he faces comes from his shoulders: exports do not agree on an axis
    const left = at(B.LeftShoulder).sub(at(B.RightShoulder)).setY(0).normalize(), fwd = new T.Vector3().crossVectors(left, new T.Vector3(0, 1, 0));
    // how far the skull reaches from its axis, in one direction at one height
    const skull = (a, y) => pts.reduce((r, p) => {
        if (Math.abs(p.y - y) > H * .08) return r;
        const d = v.copy(p).sub(mid).setY(0), len = d.length(), turn = Math.atan2(d.dot(left), d.dot(fwd)) - a;
        return len > r && Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < .22 ? len : r;
    }, 0);
    const point = (a, r, y) => new T.Vector3(mid.x, y, mid.z).addScaledVector(left, Math.sin(a) * r).addScaledVector(fwd, Math.cos(a) * r);
    const knotShape = new T.SphereGeometry(1, 8, 6);
    const merge = (list) => { // one draw call per material
        const pos = [], nor = [], idx = [], col = [];
        let base = 0;
        for (const g of list) {
            pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
            if (g.attributes.color) col.push(...g.attributes.color.array);
            for (const i of g.index.array) idx.push(base + i);
            base += g.attributes.position.count;
        }
        const out = new T.BufferGeometry();
        out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        if (col.length) out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        out.setIndex(idx);
        return out;
    };
    const SHADES = [0x4e2f20, 0x3a2216].map((c) => new T.Color(c));
    const tint = (g, c) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
    const hair = new T.MeshToonMaterial({ vertexColors: true, gradientMap, emissive: 0x1c0c05 }), ink = new T.MeshBasicMaterial({ color: 0x07040a, side: T.BackSide });
    const gold = new T.MeshToonMaterial({ color: 0xd9a826, gradientMap, emissive: 0x6a4d00 });
    const group = new T.Group();
    const toBone = boneInverses[head], parts = { hair: [], ink: [], gold: [] };
    // three tiers round the back, ear to ear, plus one braid in front of each ear
    const tiers = [{ y: .66, n: 10, len: .80, from: 2.0 }, { y: .52, n: 11, len: .82, from: 1.8 }, { y: .38, n: 9, len: .74, from: 2.1 }];
    const rows = tiers.flatMap((tier, t) => Array.from({ length: tier.n }, (_, i) => ({ y: tier.y, len: tier.len, i, t, a: tier.from + (Math.PI * 2 - tier.from * 2) * (i / (tier.n - 1)) })));
    rows.push({ y: .62, len: .86, i: 0, t: 3, a: 1.45 }, { y: .62, len: .86, i: 1, t: 4, a: -1.45 });
    for (const { a, y: rootY, len: long, i, t } of rows) {
        const y = box.min.y + H * rootY, r = skull(a, y);
        if (!r) continue;
        const len = H * long * (1 + ((i * 7 + t * 3) % 5 - 2) * .05), low = skull(a, y - H * .2) || r * .85, R = H * .031, stray = ((i * 5 + t) % 3 - 1) * .05;
        const curve = new T.CatmullRomCurve3([point(a, r * .9, y + H * .08), point(a, r * 1.05, y - H * .04), point(a + stray, Math.max(low, r * .82) * 1.13, y - len * .45), point(a + stray * 1.6, r * .98, y - len * .8), point(a + stray, r * 1.02, y - len)]);
        const taper = (u) => R * (1 - .4 * u * u);
        // a drawn braid: fat knots crossing left and right down the curve, shrinking to a point
        let done = 0, n = 0;
        while (done < .985) {
            const size = taper(done) * (done > .9 ? .3 + .7 * (1 - done) / .1 : 1), way = n % 2 ? 1 : -1;
            const at = curve.getPointAt(done), along = curve.getTangentAt(done), out = at.clone().sub(mid).setY(0);
            out.addScaledVector(along, -out.dot(along)).normalize();
            const side = new T.Vector3().crossVectors(along, out).normalize();
            const long = along.clone().addScaledVector(side, way * .75).normalize(), wide = new T.Vector3().crossVectors(long, out).normalize(); // right handed, or the knot turns inside out
            const knot = knotShape.clone().applyMatrix4(new T.Matrix4().makeBasis(wide, long, out).scale(new T.Vector3(size * .66, size * 1.3, size * .82)));
            const c = at.addScaledVector(side, way * size * .34);
            knot.translate(c.x, c.y, c.z);
            parts.hair.push(tint(knot, SHADES[n % 2]));
            const rim = knotShape.clone().applyMatrix4(new T.Matrix4().makeBasis(wide, long, out).scale(new T.Vector3(size * .66 + H * .0022, size * 1.3 + H * .0022, size * .82 + H * .0022)));
            rim.translate(c.x, c.y, c.z);
            parts.ink.push(rim);
            done += size * 1.2 / curve.getLength(); n++;
        }
        if ((i + t) % 3 === 0) {
            const at = curve.getPointAt(.86), cuff = new T.CylinderGeometry(taper(.86) * 1.35, taper(.86) * 1.35, H * .035, 10);
            cuff.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), curve.getTangentAt(.86)));
            cuff.translate(at.x, at.y, at.z);
            parts.gold.push(cuff);
        }
    }
    for (const [name, mat] of [['hair', hair], ['ink', ink], ['gold', gold]]) {
        if (!parts[name].length) continue;
        const m = new T.Mesh(merge(parts[name]).applyMatrix4(toBone), mat);
        m.frustumCulled = false; group.add(m);
    }
    B.Head.add(group);
    man.updateMatrixWorld(true);
    return group;
}
