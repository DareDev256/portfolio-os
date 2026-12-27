import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { ACTS, GREETING, PAWS, POSES, gait, makePaws, makeStormy } from '../js/gate/dog-moves.js';
import { makeNap } from '../js/gate/dog-bed.js';
import { BONES } from '../js/gate/dog.js';

// Where her paws stand in her own file: back left, front left, back right, front right.
const HOMES = [[.078, -.254], [.076, .099], [-.078, -.217], [-.076, .102]], DT = 1 / 60;

/** Stormy for a while. `go(t)` says how fast she goes along the wall; the answer is every moment of it. */
function run(seconds, go = () => 0, { dt = DT, each = () => {}, rest = true, bed = false, stormy = makeStormy(HOMES) } = {}) {
    let x = 0, yaw = .96;
    const moments = [];
    for (let i = 0; i < seconds / dt; i++) {
        const t = i * dt, v = go(t);
        x += v * dt;
        yaw += ((v > 0 ? 1.5 : v < 0 ? -1.5 : .96) - yaw) * (1 - Math.exp(-8 * dt));
        each(t, stormy);
        const was = stormy.feet.paws.map((p) => ({ ...p })), o = stormy.update(dt, { x, z: 0, yaw, see: { yaw: .4, up: .2 }, rest, bed });
        moments.push({ t, x, yaw, was, paws: stormy.feet.paws.map((p) => ({ ...p })), out: JSON.parse(JSON.stringify(o)), pose: stormy.pose, act: stormy.act });
    }
    return { moments, stormy };
}
const numbers = (value) => typeof value === 'number' ? [value] : typeof value === 'object' && value ? Object.values(value).flatMap(numbers) : [];

describe('her paws', () => {
    it('stay where they are put until they step, walking, trotting, turning and stopping', () => {
        const { moments } = run(12, (t) => t < 2 ? 0 : t < 5 ? 1.42 : t < 6 ? 0 : t < 9 ? -.6 : 0);
        let planted = 0, slid = 0;
        for (const { was, paws } of moments.slice(1)) paws.forEach((paw, i) => {
            if (paw.air || was[i].air) return;
            planted++;
            slid = Math.max(slid, Math.hypot(paw.x - was[i].x, paw.z - was[i].z), Math.abs(paw.y));
        });
        expect(planted).toBeGreaterThan(1000);
        expect(slid).toBe(0);
    });

    it('keep up with her: none is ever left further behind than a leg is long', () => {
        const { moments } = run(9, (t) => t < 1 ? 0 : t < 4 ? 1.42 : t < 7 ? -1.42 : 0);
        expect(Math.max(...moments.flatMap(({ out }) => out.paws.map((paw, i) => Math.hypot(paw.x - HOMES[i][0], paw.z - HOMES[i][1]))))).toBeLessThan(.24);
    });

    it('walk one after the other and trot two at a time', () => {
        const inAir = (speed) => run(6, () => speed).moments.slice(180).map(({ paws }) => paws.filter((p) => p.air).length);
        const share = (list, n) => list.filter((k) => k === n).length / list.length;
        const walk = inAir(.45), trot = inAir(1.42);
        expect(share(walk, 0) + share(walk, 1) + share(walk, 2)).toBe(1);
        expect(share(walk, 1)).toBeGreaterThan(.5);
        expect(share(trot, 2)).toBeGreaterThan(.6);
        expect(gait(.45).trot).toBe(0);
        expect(gait(1.42).trot).toBe(1);
    });

    it('step round one or two at a time when she turns on the spot', () => {
        const paws = makePaws(HOMES);
        paws.place(0, 0, 0);
        let most = 0, steps = 0;
        for (let i = 0; i < 180; i++) {
            const before = paws.paws.map((p) => p.air);
            paws.step(DT, { x: 0, z: 0, yaw: Math.min(1.5, i * DT * 3) });
            most = Math.max(most, paws.paws.filter((p) => p.air).length);
            paws.paws.forEach((p, k) => { if (p.air && !before[k]) steps++; });
        }
        expect(most).toBeLessThanOrEqual(2);
        expect(steps).toBeGreaterThanOrEqual(4);
        for (const paw of paws.paws) { const [a, b] = paw.home, c = Math.cos(1.5), s = Math.sin(1.5); expect(Math.hypot(paw.x - (a * c + b * s), paw.z - (b * c - a * s))).toBeLessThan(.02); }
    });

    it('are simply put down when she is somewhere else the next moment', () => {
        const paws = makePaws(HOMES);
        paws.step(DT, { x: 0, z: 0, yaw: 0 });
        paws.step(DT, { x: 4, z: 0, yaw: 0 });
        paws.paws.forEach((paw, i) => { expect(paw.air).toBe(false); expect(paw.x).toBeCloseTo(4 + HOMES[i][0], 6); });
    });
});

describe('what she does with herself', () => {
    it('sits down when nothing happens and is up again before she has gone anywhere', () => {
        const { moments } = run(14, (t) => t < 12 ? 0 : 1.2);
        expect(moments.find((m) => m.t > 5).pose).toBe('stand');
        expect(moments.find((m) => m.t > 11).pose).toBe('sit');
        expect(moments.find((m) => m.t > 11).out.hip).toBeLessThan(POSES.sit.hip * .9);
        expect(moments.find((m) => m.t > 12.3).pose).toBe('stand');
        expect(moments.at(-1).out.hip).toBeGreaterThan(-.02);
    });

    it('lies down in her bed, sleeps with her eyes and her mouth shut, and shakes herself when she gets up', () => {
        const { moments, stormy } = run(16, () => 0, { bed: true });
        expect(moments.find((m) => m.t > 4).pose).toBe('lie');
        expect(stormy.pose).toBe('sleep');
        const asleep = moments.at(-1).out;
        expect(asleep.lids).toBe(1);
        expect(asleep.jaw).toBeLessThan(.02);
        stormy.ask('stand');
        const after = run(4, () => 0, { stormy });
        expect(after.moments.some((m) => m.act === 'shake')).toBe(true);
        expect(after.stormy.pose).toBe('stand');
    });

    it('answers a tap: she bows, barks, hops and shakes, and stands again', () => {
        const stormy = makeStormy(HOMES), seen = new Set();
        run(1, () => 0, { stormy });
        stormy.greet();
        const { moments } = run(7, () => 0, { stormy, each: () => seen.add(stormy.act) });
        for (const name of GREETING) expect(seen.has(name), name).toBe(true);
        expect(Math.max(...moments.map((m) => m.out.paws[0].y))).toBeGreaterThan(.03);
        expect(stormy.act).toBe(null);
        expect(stormy.pose).toBe('stand');
    });

    it('drops whatever she was doing when she has to go', () => {
        const stormy = makeStormy(HOMES);
        run(1, () => 0, { stormy });
        stormy.greet();
        const { moments } = run(1.2, (t) => t < .4 ? 0 : 1.4, { stormy });
        expect(moments.find((m) => m.t > .2).act).not.toBe(null);
        expect(moments.at(-1).act).toBe(null);
    });

    it('knows how long everything takes', () => {
        for (const name of GREETING) expect(ACTS[name]).toBeGreaterThan(.3);
    });
});

describe('every number', () => {
    const story = (t) => t < 1 ? 0 : t < 3 ? 1.42 : t < 13 ? 0 : t < 14 ? -.7 : 0;
    it.each([[1 / 120, .055], [1 / 60, .11], [1 / 24, .28]])('is a number and never jumps, at %f seconds a picture', (dt, most) => {
        const { moments } = run(18, story, { dt });
        // Her body, not her tongue and her ears: those are meant to fly.
        const body = ({ out: o }) => numbers([o.chest, o.hip, o.ahead, o.arch, o.x, o.yaw, o.roll, o.neck, o.head]);
        expect(moments.every((m) => numbers(m.out).every(Number.isFinite))).toBe(true);
        let worst = 0;
        for (let i = 1; i < moments.length; i++) { const a = body(moments[i - 1]), b = body(moments[i]); a.forEach((n, k) => { worst = Math.max(worst, Math.abs(b[k] - n)); }); }
        expect(worst).toBeLessThan(most);
    });

    it('is the same whatever the machine can show', () => {
        const ends = [1 / 30, 1 / 60, 1 / 144].map((dt) => run(20, (t) => t > 1 && t < 3 ? 1.42 : 0, { dt }).moments.at(-1));
        for (const end of ends) { expect(end.pose).toBe('sit'); expect(end.out.hip).toBeCloseTo(POSES.sit.hip, 2); }
    });
});

describe('her bed', () => {
    const from = { x: -.2, z: .36 }, to = { x: .75, z: -.47, yaw: 1.22 };
    function live(seconds, { nap = makeNap(), may = () => true, each = () => {}, dt = DT } = {}) {
        const way = [];
        for (let i = 0; i < seconds / dt; i++) { const t = i * dt; each(t, nap); way.push({ t, ...nap.update(dt, { may: may(t), from, to, k: .88 }) }); }
        return { nap, way };
    }

    it('is where she goes when nobody has moved for a while, and not before', () => {
        const { way, nap } = live(24);
        expect(way.find((m) => m.t > 12).x).toBe(from.x);
        expect(way.at(-1)).toMatchObject({ x: to.x, z: to.z, up: 1, heading: to.yaw, bed: true });
        expect(nap.asleep).toBe(true);
    });

    it('stays empty as long as somebody is there', () => {
        const { nap } = live(60, { each: (t, nap) => { if (Math.floor(t * 60) % 300 === 0) nap.stir(); } });
        expect(nap.away).toBe(false);
    });

    it('is left at a run the moment he walks', () => {
        const { way, nap } = live(27, { may: (t) => t < 24 });
        expect(way.find((m) => m.t > 23.9).bed).toBe(true);
        expect(way.find((m) => m.t > 24.02).bed).toBe(false);
        expect(nap.away).toBe(false);
        expect(way.at(-1).heading).toBe(null);
    });

    it('takes her in at once when somebody points at it, however much the pointer moves', () => {
        const { way } = live(6, { each: (t, nap) => { if (t === 0) nap.send(); nap.stir(); } });
        expect(way.at(-1).bed).toBe(true);
    });

    it('lets her shake herself first when she is called, and she says hello once she is back with him', () => {
        const { nap } = live(24);
        let hello = 0;
        nap.rise(() => { hello++; }, 1.1);
        const { way } = live(.9, { nap });
        expect(way.at(-1)).toMatchObject({ x: to.x, bed: false });
        expect(hello).toBe(0);
        live(6, { nap });
        expect(nap.away).toBe(false);
        expect(hello).toBe(1);
        // Beside him already, she answers at once.
        nap.rise(() => { hello++; });
        expect(hello).toBe(2);
    });

    it.each([1 / 120, 1 / 60, 1 / 24])('is reached on foot: no jump on the way there or back, at %f seconds a picture', (dt) => {
        const { way } = live(32, { dt, may: (t) => t < 26 });
        const steps = way.slice(1).map((m, i) => Math.hypot(m.x - way[i].x, m.z - way[i].z) / dt);
        expect(Math.max(...steps)).toBeGreaterThan(.4);
        expect(Math.max(...steps)).toBeLessThan(1.7);
        expect(way.every((m) => [m.x, m.z, m.up].every(Number.isFinite))).toBe(true);
    });
});

describe('her file', () => {
    const glb = (name) => { const b = readFileSync(`public/assets/gate/${name}`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))); };

    it('has every bone the code moves, one skin, and stays small enough for a first visit', () => {
        const { nodes, skins, meshes } = glb('stormy.glb'), names = new Set(nodes.map((node) => node.name));
        for (const bone of BONES) expect(names.has(bone), bone).toBe(true);
        expect(skins).toHaveLength(1);
        expect(skins[0].joints).toHaveLength(BONES.length);
        expect(meshes).toHaveLength(1);
        expect(statSync('public/assets/gate/stormy.glb').size).toBeLessThan(420_000);
    });

    it('needs no clips: she moves by the code, so nothing else may move her too', () => {
        expect(glb('stormy.glb').animations ?? []).toHaveLength(0);
        expect(readFileSync('js/gate/dog.js', 'utf8')).not.toMatch(/AnimationMixer/);
        expect(PAWS).toHaveLength(HOMES.length);
    });

    it('comes with a bed that nobody waits for', () => {
        expect(statSync('public/assets/gate/stormy-bed.glb').size).toBeLessThan(80_000);
        const scene = readFileSync('js/gate/scene.js', 'utf8');
        expect(scene.indexOf('models.bed()')).toBeGreaterThan(scene.indexOf('castReady = true'));
    });

    it('has her blue eyes, light around the pupil and darker at the rim', () => {
        const iris = readFileSync('js/gate/dog.js', 'utf8').match(/vec3 blue = mix\(vec3\(([^)]+)\), vec3\(([^)]+)\)/).slice(1).map((one) => one.split(',').map(Number));
        for (const [r, g, b] of iris) { expect(b).toBeGreaterThan(g); expect(g).toBeGreaterThan(r); }
        expect(iris[0][2]).toBeGreaterThan(iris[1][2]);
    });

    it('keeps where its colours are when the room paints it over', () => {
        const painted = readFileSync('js/gate/painted.js', 'utf8');
        expect(painted).toMatch(/texture\.offset\.copy\(map\.offset\)/);
        expect(painted).toMatch(/texture\.repeat\.copy\(map\.repeat\)/);
    });
});
