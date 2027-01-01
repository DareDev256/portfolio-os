/* throne.js: the chair out there in the dark, for the visitor who goes looking. Carved stone, silver trim and a buttoned
 * back in the purple of his name plate, inked like everybody else in the room. The seat and the arms are where his pose
 * expects them (js/gate/models.js, "throne"): this height puts them there. */
const TALL = 2.50;

export async function makeThrone(T, models) {
    const root = new T.Group(), file = await models.optional('/assets/gate/throne.glb');
    if (!file) return root;
    const { scene } = file, box = new T.Box3().setFromObject(scene), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3()), scale = TALL / size.y;
    scene.scale.multiplyScalar(scale);
    scene.position.set(-mid.x * scale, -box.min.y * scale, -mid.z * scale + .09);
    root.add(scene);
    root.updateMatrixWorld(true);
    const meshes = [];
    scene.traverse((node) => { if (node.isMesh) meshes.push(node); });
    for (const mesh of meshes) models.style(mesh, { width: .006, rim: .95, emission: .20, hard: .9, thin: true, scale: mesh.getWorldScale(new T.Vector3()).x });
    // The dark under him: on the cushion and where his heels hang over the step.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d'), dark = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    dark.addColorStop(0, '#05020ae0');
    dark.addColorStop(1, '#05020a00');
    g.fillStyle = dark;
    g.fillRect(0, 0, 64, 64);
    const shade = new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false });
    const down = new T.Raycaster(), below = new T.Vector3(0, -1, 0);
    for (const [x, z, wide, deep, from] of [[0, .10, .74, .50, 1], [-.17, .46, .30, .40, .60], [.17, .46, .30, .40, .60]]) {
        down.set(new T.Vector3(x, from, z), below);
        const hit = down.intersectObjects(meshes, false)[0];
        if (!hit) continue;
        const spot = new T.Mesh(new T.PlaneGeometry(wide, deep), shade);
        spot.rotation.x = -Math.PI / 2;
        spot.position.set(x, hit.point.y + .006, z);
        root.add(spot);
    }
    return root;
}
