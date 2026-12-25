// The three small products on the Work wall. Each has the toy James made for its launch, standing on the
// same low stone Rogue stands on. One loads when its piece is opened, never before.
import { makeStone } from './shrine.js';

const TALL = .66, WIDE = .70;

export function makeToys(T, models, { reduce = false } = {}) {
    const root = new T.Group(), turn = new T.Group();
    root.visible = false;
    const stone = makeStone(T, models, root);
    turn.position.y = .10;
    root.add(turn);
    const loaded = new Map();
    let up = null;

    async function load(id) {
        if (!loaded.has(id)) loaded.set(id, models.optional(`/assets/studio/ships/${id}.gltf`).then((gl) => {
            if (!gl) return null;
            const body = gl.scene, box = new T.Box3().setFromObject(body), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3());
            const scale = Math.min(TALL / size.y, WIDE / Math.max(size.x, size.z));
            body.scale.setScalar(scale);
            body.position.set(-mid.x * scale, -box.min.y * scale, -mid.z * scale);
            // Tripo Studio exports them facing along +X; a quarter turn brings the front round.
            const facing = new T.Group();
            facing.rotation.y = -Math.PI / 2;
            facing.add(body);
            facing.updateMatrixWorld(true);
            const parts = [];
            body.traverse((node) => { if (node.isMesh) parts.push(node); });
            for (const part of parts) models.style(part, { width: .006, rim: .34, emission: .46, scale: part.getWorldScale(new T.Vector3()).x });
            facing.visible = false;
            turn.add(facing);
            return facing;
        }));
        return loaded.get(id);
    }
    return {
        root, load,
        setTheme: stone.setTheme,
        /** Show one of them, or none. Only a loaded one can be shown. */
        show(figure) {
            if (up) up.visible = false;
            up = figure;
            if (up) up.visible = true;
        },
        /** 0 is away and 1 is standing there: it grows up out of the stone with one turn. */
        update(time, amount) {
            root.visible = amount > .001;
            if (!root.visible) return;
            const grown = amount * amount * (3 - 2 * amount);
            root.scale.setScalar(root.userData.size * (.72 + .28 * grown));
            turn.rotation.y = (1 - grown) * -2.6 + (reduce ? -.18 : Math.sin(time * .55) * .26 - .10);
            turn.scale.setScalar(Math.max(.001, grown));
        },
    };
}
