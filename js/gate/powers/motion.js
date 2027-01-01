// Puts a row of marks on his bones and gives it weight. A move is worked out once, sixty times a second, and then only played back.
import { MOVES, STAND } from './moves.js';
import { FOLD } from '../rig.js';

export const RATE = 60, G = 9.8;
const clamp01 = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, u) => a + (b - a) * u;
const EASE = {
    snap: (u) => 1 - (1 - u) ** 4, ease: (u) => u * u * (3 - 2 * u), flow: (u) => u, accel: (u) => u * u, decel: (u) => 1 - (1 - u) ** 2,
};
// What is far from his middle follows a moment later.
const LATE = { spine: .010, neck: .024, head: .034, hL: .016, hR: .022 };
// How much of him is where, for his weight. His hood and shoes are big.
const MASS = [['Hips', .17], ['Spine1', .14], ['Spine2', .15], ['Head', .13], ['LeftUpLeg', .05], ['RightUpLeg', .05], ['LeftLeg', .065], ['RightLeg', .065], ['LeftFoot', .035], ['RightFoot', .035], ['LeftArm', .02], ['RightArm', .02], ['LeftForeArm', .018], ['RightForeArm', .018], ['LeftHand', .017], ['RightHand', .017]];
const SIDES = [['Left', 'L'], ['Right', 'R']];

export function makeMotion(T, figure) {
    const { man, B } = figure, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), at = (n) => B[n].getWorldPosition(v());
    figure.pose('stand'); man.position.set(0, 0, 0); man.quaternion.identity(); man.updateMatrixWorld(true);
    const { limb, aim } = figure.ik, hip0 = at('Hips'), names = Object.keys(B), rest = names.map((n) => B[n].quaternion.clone());
    // The ball of the foot stays on the ground when the heel comes up.
    const foot = at('LeftToeBase').sub(at('LeftFoot')), LONG = foot.length(), ANKLE = at('LeftFoot').y, BALL = ANKLE + foot.y, FLAT = Math.asin(-foot.y / LONG);
    const X = v(1), Y = v(0, 1), Z = v(0, 0, 1), q1 = new T.Quaternion(), q2 = new T.Quaternion(), euler = new T.Euler();

    /** Turn a bone by [forward, left, over] as seen by whatever carries it (`frame`), and hand on the frame it leaves behind. */
    function turn(bones, amount, frame) {
        for (const [bone, part] of bones) {
            const e = new T.Quaternion().setFromEuler(euler.set(amount[0] * part, amount[1] * part, amount[2] * part, 'YXZ'));
            const whole = frame.clone().multiply(e).multiply(frame.clone().invert()).multiply(B[bone].getWorldQuaternion(q1));
            B[bone].quaternion.copy(B[bone].parent.getWorldQuaternion(q2).invert().multiply(whole));
            frame = frame.clone().multiply(e);
        }
        return frame;
    }
    const along = (marks, t, start) => marks.reduce((now, [when, take, to, how = 'ease']) => { if (t <= when) return now; const u = EASE[how](clamp01((t - when) / take)); return Array.isArray(to) ? now.map((a, i) => mix(a, to[i], u)) : mix(now, to, u); }, start);

    function between(marks, t, key) {
        const when = t - (LATE[key] ?? 0); let i = -1;
        while (i < marks.length - 1 && when >= marks[i + 1][0]) i++;
        if (i < 0) return [STAND, STAND, 0];
        const [start, take, pose, how = 'ease'] = marks[i];
        return [i ? marks[i - 1][2] : STAND, pose, EASE[how](clamp01((when - start) / take))];
    }
    /** Where an ankle is and where its toes point, in the world, for one pose. */
    function footOf(pose, s, whole, hips) {
        const g = pose['g' + s];
        if (g) {
            const [x, z, out, up, high = 0] = g, tip = FLAT + up, d = v(Math.sin(out) * Math.cos(tip), -Math.sin(tip), Math.cos(out) * Math.cos(tip));
            // Toes up, and he is on his heel: then the ball of the foot is what leaves the ground.
            const ball = v(x + Math.sin(out) * Math.cos(FLAT) * LONG, BALL + high + (up < 0 ? (Math.sin(FLAT) - Math.sin(tip)) * LONG : 0), z + Math.cos(out) * Math.cos(FLAT) * LONG);
            return [ball.addScaledVector(d, -LONG), d];
        }
        return [v(...pose['a' + s]).applyQuaternion(whole).add(hips), v(...pose['t' + s]).normalize().applyQuaternion(whole)];
    }
    /** One moment. `whole` is how his whole body is turned, `place` where the spot under his hips is. */
    function solve(marks, t, whole, place) {
        const get = (key) => { const [a, b, u] = between(marks, t, key); return a[key].map((n, i) => mix(n, b[key][i], u)); };
        names.forEach((n, i) => B[n].quaternion.copy(rest[i]));
        man.position.copy(place); man.quaternion.copy(whole);
        const hip = v(...get('hip')).add(hip0).applyQuaternion(whole).add(place);
        man.updateMatrixWorld(true);
        B.Hips.position.copy(B.Hips.parent.worldToLocal(hip.clone()));
        let frame = turn([['Hips', 1]], get('bend'), whole.clone());
        frame = turn([['Spine', .34], ['Spine1', .36], ['Spine2', .30]], get('spine'), frame);
        frame = turn([['Neck', 1]], get('neck'), frame); turn([['Head', 1]], get('head'), frame);
        for (const [side, s] of SIDES) {
            const [a, b, u] = between(marks, t, 'g' + s), [p, d] = footOf(a, s, whole, hip), [p2, d2] = footOf(b, s, whole, hip), up = u > 0 && u < 1;
            // A foot that goes from one place on the ground to another is lifted there, unless the pose says itself how high it is.
            if (a['g' + s] && b['g' + s] && b['g' + s].length < 5) { const far = Math.hypot(a['g' + s][0] - b['g' + s][0], a['g' + s][1] - b['g' + s][1]); if (up && far > .02) p2.y += Math.min(.10, .03 + far * .22) * Math.sin(Math.PI * u) / Math.max(u, .2); }
            limb(side, p.lerp(p2, u), v(...get('k' + s)).applyQuaternion(whole), d.lerp(d2, u), false);
            const palm = [a, b].map((pose) => pose['p' + s]), [, , w] = between(marks, t, 'h' + s);
            limb(side, v(...get('h' + s)).applyQuaternion(whole).add(at(side + 'Arm')), v(...get('e' + s)).applyQuaternion(whole), null);
            if (palm[0] || palm[1]) { const straight = at(side + 'Hand').sub(at(side + 'ForeArm')).normalize(), [m, n] = palm.map((to) => to ? v(...to).normalize().applyQuaternion(whole) : straight.clone()); aim(B[side + 'Hand'], B[side + 'HandMiddle1'], m.lerp(n, w)); }
            const curl = mix(a['c' + s], b['c' + s], w), point = s === 'R' ? mix(a.point ?? 0, b.point ?? 0, w) : 0;
            for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) for (const i of [1, 2, 3]) B[side + 'Hand' + f + i]?.rotateX((f === 'Thumb' ? .45 : i === 1 ? .8 : 1.15) * ((f === 'Index' ? mix(curl, .02, point) : curl) - .43) * FOLD[side]);
        }
        return hip;
    }
    const weigh = () => { const sum = v(); for (const [n, m] of MASS) sum.addScaledVector(at(n), m); return sum; };
    const heavy = (c, axis) => MASS.reduce((sum, [n, m]) => { const d = at(n).sub(c); return sum + m * (d.lengthSq() - d.dot(axis) ** 2 + .012); }, 0);

    const cache = new Map();
    /** The whole move, worked out: for each sixtieth of a second where he is and every bone. Lengths in metres. */
    function bake(name) { if (cache.has(name)) return cache.get(name); const all = steps(name); let step; do step = all.next(); while (!step.done); return step.value; }
    /** The same a little at a time, for a page that is moving while he learns: he has to stand alone at the middle of the world between one `next` and the other. */
    function* steps(name) {
        if (cache.has(name)) return cache.get(name);
        const move = MOVES[name], { marks, air = [], lean = [], go = [], ends } = move, count = Math.ceil(ends * RATE) + 1;
        const tip = (axis, angle) => new T.Quaternion().setFromAxisAngle(axis === 'z' ? Z : X, angle), axisOf = (f) => (f?.axis === 'z' ? 'z' : 'x');
        const lay = (t, f, done = 0) => tip(axisOf(f), along(lean, t, 0) + done);
        const ground = (t) => { const f = air.find((f) => t < f.to + .8) ?? air.at(-1), [x, z] = along(go, t, [0, 0]); const turn = lay(t, f), feet = v(0, 0, f?.stands?.[t > (f.at + f.to) / 2 ? 1 : 0] ?? 0); return [turn, v(x, 0, z).add(feet).sub(feet.clone().applyQuaternion(turn))]; };
        // The two ends of every jump first: where his weight leaves the ground and where it comes back to it.
        const jumps = air.map((f) => {
            solve(marks, f.at, ...ground(f.at)); const from = weigh(); solve(marks, f.to, ...ground(f.to)); const to = weigh(), long = f.to - f.at, g = G * (f.slow ?? 1);
            if (f.drop) from.set(to.x, to.y + f.drop, to.z);
            const path = (u) => { const p = from.clone().lerp(to, u), s = u * long; p.y = f.drop ? from.y - f.drop * u * u : from.y + (to.y - from.y) * u + g * s * (long - s) / 2; return p; };
            // Then how fast he turns: his spin is what the ground gave him, so it goes up as he gets small.
            const n = 48, speed = [], turnAxis = f.axis === 'z' ? Z : X; let sum = 0; const done = [0];
            for (let i = 0; i <= n; i++) { solve(marks, f.at + long * i / n, new T.Quaternion(), v()); speed.push(1 / heavy(weigh(), turnAxis)); if (i) { sum += (speed[i] + speed[i - 1]) / 2; done.push(sum); } }
            const round = (u) => { const k = clamp01(u) * n, i = Math.min(n - 1, Math.floor(k)); return mix(done[i], done[i + 1], k - i) / sum; };
            return { ...f, path, round, apex: from.clone().lerp(to, .5).y + g * long * long / 8 };
        });
        const frames = []; let off = null;
        for (let i = 0; i < count; i++) {
            const t = Math.min(i / RATE, ends), f = jumps.find((f) => t > f.at && t < f.to); let whole, place, com;
            if (f) {
                const u = (t - f.at) / (f.to - f.at), w = f.round(u);
                whole = lay(t, f, w * f.turns * Math.PI * 2);
                if (f.twists) { const s = clamp01((u - .12) / .66); whole.multiply(tip('x', 0).setFromAxisAngle(Y, (s * s * (3 - 2 * s)) * f.twists * Math.PI * 2)); }
                com = f.path(u); place = off ? com.clone().sub(off) : com.clone().setY(0);
                for (let k = 0; k < 3; k++) { solve(marks, t, whole, place); place.add(com).sub(weigh()); }
                solve(marks, t, whole, place); off = weigh().sub(place);
            } else { [whole, place] = ground(t); solve(marks, t, whole, place); com = weigh(); off = com.clone().sub(place); }
            man.updateMatrixWorld(true);
            const points = {}; for (const n of ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot', 'LeftHand', 'RightHand', 'Hips', 'Head', 'LeftHandMiddle1', 'RightHandMiddle1', 'RightHandIndex4']) points[n] = at(n);
            if (i % 4 === 3) yield;
            frames.push({ place: place.clone(), whole: whole.clone(), hips: B.Hips.position.clone(), q: names.map((n) => B[n].quaternion.clone()), com, air: !!f, points });
        }
        const made = { name, ...move, frames, jumps }; cache.set(name, made); figure.pose('stand'); man.position.set(0, 0, 0); man.quaternion.identity();
        return made;
    }
    const spin = new T.Quaternion();
    /** Put him `t` seconds into a move that began at `from` (x, y, z) facing `heading`. */
    function show(made, t, from = v(), heading = 0) {
        const k = Math.min(made.frames.length - 1.001, Math.max(0, t * RATE)), i = Math.floor(k), u = k - i, a = made.frames[i], b = made.frames[i + 1];
        spin.setFromAxisAngle(Y, heading);
        man.position.lerpVectors(a.place, b.place, u).applyQuaternion(spin).add(from); man.quaternion.slerpQuaternions(a.whole, b.whole, u).premultiply(spin);
        B.Hips.position.lerpVectors(a.hips, b.hips, u); names.forEach((n, j) => B[n].quaternion.slerpQuaternions(a.q[j], b.q[j], u));
    }
    /** Any point of him at a moment, without moving him. */
    const point = (made, t, name, from = v(), heading = 0) => { const k = Math.min(made.frames.length - 1.001, Math.max(0, t * RATE)), i = Math.floor(k); return made.frames[i].points[name].clone().lerp(made.frames[i + 1].points[name], k - i).applyAxisAngle(Y, heading).add(from); };
    /** Where he stands when it is over. */
    const after = (made, from = v(), heading = 0) => { const m = made.marks.at(-1)[2]; return v((m.gL[0] + m.gR[0]) / 2, 0, (m.gL[1] + m.gR[1]) / 2 - .02 + (made.back ?? 0)).applyAxisAngle(Y, heading).add(from); };
    /** The move as an ordinary three.js clip, for a game or a GLB. */
    function clip(name) {
        const made = bake(name), times = made.frames.map((_, i) => i / RATE), flat = (f) => made.frames.flatMap(f);
        return new T.AnimationClip(name, times.at(-1), [new T.VectorKeyframeTrack('.position', times, flat((f) => f.place.toArray())), new T.QuaternionKeyframeTrack('.quaternion', times, flat((f) => f.whole.toArray())),
            new T.VectorKeyframeTrack(`${B.Hips.name}.position`, times, flat((f) => f.hips.toArray())), ...names.map((n, j) => new T.QuaternionKeyframeTrack(`${B[n].name}.quaternion`, times, flat((f) => f.q[j].toArray())))]);
    }
    return { bake, steps, show, point, after, clip, moves: MOVES, BALL };
}
