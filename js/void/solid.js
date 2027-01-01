/* The signs are solid. Whoever comes near one is led round it, and the stone answers with a ring of light where it was nearly touched.
 * How far something is from a sign is the same sum the sign was drawn with (pi.js), so this is its real shape and not a box round it. */
import { distance } from './pi.js';

const E = 4e-4, WIDE = .082;

/** `all` is [{ object, size, deep, stone }]: a sign, how large it was made and half of how thick it is. */
export function makeSolids(T, all) {
    const local = new T.Vector3(), way = new T.Vector3(), mid = new T.Vector3(), back = new T.Matrix4();
    /** From the surface to a point, with the way out of it left in `way`. Inside it is less than nothing. */
    function from({ object, size, deep }, point) {
        const scale = object.matrixWorld.getMaxScaleOnAxis() * size;
        local.copy(point).applyMatrix4(back.copy(object.matrixWorld).invert()).divideScalar(size);
        const { x, y, z } = local, flat = distance(x, y), thick = Math.abs(z) - deep;
        const gx = distance(x + E, y) - distance(x - E, y), gy = distance(x, y + E) - distance(x, y - E), long = Math.hypot(gx, gy) || 1, side = z < 0 ? -1 : 1;
        if (flat <= 0 && thick <= 0) { if (flat > thick) way.set(gx / long, gy / long, 0); else way.set(0, 0, side); } else { const a = Math.max(0, flat), b = Math.max(0, thick), c = Math.hypot(a, b) || 1; way.set(gx / long * a / c, gy / long * a / c, side * b / c); }
        way.transformDirection(object.matrixWorld);
        return (flat <= 0 && thick <= 0 ? Math.max(flat, thick) : Math.hypot(Math.max(0, flat), Math.max(0, thick))) * scale;
    }
    const far = ({ object, size }, point, room) => mid.setFromMatrixPosition(object.matrixWorld).distanceTo(point) > room + WIDE * size * object.matrixWorld.getMaxScaleOnAxis();
    return {
        from,
        /** Puts a point where a ball of this size fits. The sign it would have hit, or null. */
        clear(point, room) {
            let hit = null;
            for (const one of all) {
                if (one.object.visible === false || far(one, point, room)) continue;
                // In a corner the way out of one stroke can lead into the next, so it is asked again.
                for (let i = 0; i < 3; i++) { const gap = room - from(one, point); if (gap <= 1e-3) break; point.addScaledVector(way, gap); hit = one; }
                // Between two strokes there is no way out to the side: then it is the front or the back, whichever is nearer.
                if (hit === one && from(one, point) < room * .55) { const scale = one.object.matrixWorld.getMaxScaleOnAxis() * one.size, side = local.z < 0 ? -1 : 1; point.addScaledVector(way.set(0, 0, side).transformDirection(one.object.matrixWorld), room - (Math.abs(local.z) - one.deep) * scale); }
            }
            return hit;
        },
        /** Inside the stone of one of them? */
        inside: (point) => all.find((one) => one.object.visible !== false && !far(one, point, 0) && from(one, point) < 0) ?? null,
        /** A ring of light on it, from here. */
        touch(one, point, hard = 1) {
            const taps = one?.stone?.uniforms.taps?.value; if (!taps) return;
            const old = taps.reduce((a, b) => (b.age > a.age ? b : a)); old.at.copy(point); old.age = 0; old.hard = hard;
        },
        update(dt) { for (const { stone } of all) for (const one of stone?.uniforms.taps?.value ?? []) one.age = Math.min(9, one.age + dt); },
    };
}
