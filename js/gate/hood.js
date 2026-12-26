/* His hood. It was made for him in Tripo, cut at the seam under its collar and sized to his own hoodie, and it hangs from
   the same bones as the rest of him. The colour of each point says what it is: red is open cloth (1) or deep in a fold (0),
   green is the outside (1) or the dark inside (0), blue is the rolled edge, and alpha is how much it follows his head. */

export const HOOD_URL = '/assets/gate/hood.glb';

// He stands in several rooms and is loaded once.
let file = null;
export function fetchHood(loader) {
    file ??= loader.loadAsync(HOOD_URL).catch((error) => { file = null; throw error; });
    return file;
}

/** A skinned mesh in the space his own cloth is bound in. */
export async function sewHood(T, loader, { B, skin }) {
    let source;
    (await fetchHood(loader)).scene.traverse((node) => { if (node.isMesh) source = node; });
    source.updateWorldMatrix(true, false);
    const { position, normal, color } = source.geometry.attributes, { count } = position;
    const to = skin.matrixWorld.clone().invert().multiply(source.matrixWorld), turn = new T.Matrix3().getNormalMatrix(to);
    const at = new Float32Array(count * 3), facing = new Float32Array(count * 3), cloth = new Float32Array(count * 3);
    const bones = new Uint16Array(count * 4), weights = new Float32Array(count * 4), p = new T.Vector3();
    const [chest, neck, head] = ['Spine2', 'Neck', 'Head'].map((name) => skin.skeleton.bones.indexOf(B[name]));
    for (let i = 0; i < count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(to).toArray(at, i * 3);
        p.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize().toArray(facing, i * 3);
        cloth.set([color.getX(i), color.getY(i), color.getZ(i)], i * 3);
        const up = color.getW(i);
        bones.set(up > .5 ? [head, neck] : [neck, chest], i * 4);
        weights.set(up > .5 ? [up * 2 - 1, 2 - up * 2] : [up * 2, 1 - up * 2], i * 4);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(at, 3));
    geometry.setAttribute('normal', new T.BufferAttribute(facing, 3));
    geometry.setAttribute('gateCloth', new T.BufferAttribute(cloth, 3));
    geometry.setAttribute('skinIndex', new T.BufferAttribute(bones, 4));
    geometry.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
    geometry.setIndex(source.geometry.index);
    const hood = new T.SkinnedMesh(geometry);
    hood.bind(skin.skeleton, skin.bindMatrix);
    hood.position.copy(skin.position);
    hood.quaternion.copy(skin.quaternion);
    hood.scale.copy(skin.scale);
    skin.parent.add(hood);
    return hood;
}
