/* Everywhere at once. It does not fit on a stage, so it happens in the void itself: he leaves where he stands and is in every place there is, near
 * and far and upside down, faster and faster, until the page is full of him. Then all of them go back into the one. */
import { makeGhosts } from '../gate/powers/world.js';

/** It is dark for a moment before he goes: `DARK` is how long it takes from the first shadow until the clock starts. */
export const DARK = .55;
const MANY = 36, FEW = 26, GO = .55, ALL = 3.5, PULL = 4.55, HIT = 5.15, END = 6.9, TALL = 1.62;
const dice = (n) => { const x = Math.sin(n * 91.3458) * 47453.5453; return x - Math.floor(x); }, smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** Where on the page (-1 to 1, his middle), how tall there (1 is half of the page), how deep, and how he hangs. The last ones are close. */
export function spots(wide) {
    const many = (wide ? MANY : FEW) - 4, all = Array.from({ length: many }, (_, i) => { const a = i * 2.39996 + .5, r = .30 + .72 * Math.sqrt((i * 7 % many + .5) / many), h = .30 + .42 * dice(i + 3); return { x: Math.cos(a) * r, y: Math.sin(a) * r * .92, h: wide ? h : h * .72, z: -4 + 7 * dice(i + 9), roll: i % 5 === 3 ? Math.PI : i % 4 === 1 ? (dice(i + 5) - .5) * 2.4 : (dice(i + 5) - .5) * .3, face: (dice(i + 7) - .5) * (i % 6 === 2 ? 5 : 1.3) }; });
    const close = wide ? [[-.66, -.52, 1.5, .12, .5], [.72, .42, 1.25, Math.PI - .2, -.3], [.66, -.62, 1.7, -.10, -.55], [-.10, -1.02, 3.1, .05, .10]] : [[-.55, -.45, .95, .12, .5], [.60, .46, .85, Math.PI - .2, -.3], [.58, -.58, 1.05, -.10, -.55], [-.06, -.95, 2.1, .05, .10]];
    return [...all, ...close.map(([x, y, h, roll, face], i) => ({ x, y, h, z: 4 + i * 1.2, roll, face }))];
}
/** When the one after the other comes: slowly first. */
export const comes = (i, many = MANY) => GO + .22 + (ALL - GO - .22) * (i / (many - 1)) ** .6;
const POSES = [['surges', .6], ['rises', 2.6], ['rises', .5], ['frontFlip', 1.0], ['surges', 1.3], ['corkscrew', 1.15], ['doubleFlip', 1.0], ['backFlip', .9], ['rises', 1.4], ['doubleFlip', 1.2]];

export function makeStorm(T, { scene, camera, him, motion, home, pageAt, clear = () => null, hit = () => {}, step = () => {} }) {
    const holder = new T.Group(), to = new T.Vector3(), head = new T.Vector3(), was = new T.Vector3(), way = new T.Vector3(1.5, 0, 0);
    let crowd = null, all = null, t = 0, did = 0, done = null, struck = false;
    scene.add(holder);
    const make = () => crowd ??= makeGhosts(T, him(), scene, MANY, { dark: true });
    /** He is posed where the double has to be, and goes back. */
    function pose(i, spot) {
        const { man } = him(), { parent } = man, [name, at] = POSES[i % POSES.length];
        pageAt(holder.position, spot.x, spot.y, spot.z);
        const reach = Math.tan(camera.fov * Math.PI / 360) * (camera.position.z - spot.z);
        // None of them stands in the stone: head, middle and feet all have room.
        for (const part of [0, .55, -.55]) { const tall = spot.h * reach * part; head.copy(holder.position); head.x -= Math.sin(spot.roll) * tall; head.y += Math.cos(spot.roll) * tall; was.copy(head); if (clear(head, spot.h * reach * .28)) holder.position.add(head.sub(was)); }
        holder.scale.setScalar(spot.h * reach / TALL); holder.rotation.set(0, 0, spot.roll);
        holder.add(man);
        motion().show(motion().bake(name), at, undefined, spot.face);
        man.position.set(0, -.84, 0); holder.updateMatrixWorld(true);
        crowd.put(i, { tint: i % 3 === 1 ? '#e9dcff' : '#8f4dff', way });
        spot.at = holder.position.clone();
        parent?.add(man); man.position.set(0, 0, 0); man.quaternion.identity();
    }
    return {
        get on() { return !!all; }, get time() { return t; }, END, HIT, make,
        begin(wide, then) { if (all || !him()) return false; make(); all = spots(wide); t = -DARK; did = 0; struck = false; done = then; return true; },
        stop() { if (!all) return; all = null; crowd.letGo(); him().man.visible = true; const then = done; done = null; then?.(false); },
        /** After he has been put where he stands. */
        update(dt) {
            if (!all) return;
            t += dt;
            him().man.visible = t < GO || t > HIT;
            while (did < all.length && t > comes(did, all.length)) { pose(did, all[did]); step(did, all[did]); did++; }
            home(to);
            for (let i = 0; i < did; i++) {
                const late = PULL + (all.length - i) * .007, k = Math.max(0, (t - late) / (HIT - late)), age = Math.max(0, 1 - (t - comes(i, all.length)) / .16);
                crowd.wear(i, Math.max(age * .9, k * .55), { from: all[i].at, to, k: Math.min(1, k) ** 2.2 });
            }
            if (!struck && t > HIT) { struck = true; hit(); }
            if (t > END) { all = null; crowd.letGo(); const then = done; done = null; then?.(true); }
        },
        /** How dark it is round him. The light comes back in the moment he is gone. */
        get dark() { return all ? smooth((t + DARK) / .42) * (1 - smooth((t - GO) / .13)) : 0; }, get gone() { return !!all && t > GO; },
        /** 1 while he is nowhere in particular. */
        get torn() { return !!all && t > GO && t < HIT; }, shake: () => (all ? smooth((t - GO) / 2.4) * (1 - smooth((t - HIT) / .5)) : 0),
    };
}
