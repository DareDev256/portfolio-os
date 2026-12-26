import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { finer, split } from '../js/gate/finer.js';

// A ball of twenty triangles, one across.
const g = (1 + Math.sqrt(5)) / 2, points = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map((p) => p.map((v) => v / Math.hypot(...p)));
const BALL = points.flat(), FACES = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
const twice = (position, normal, index, longest, mine) => { let p = [...position], n = [...normal], f = [...index]; for (let i = 0; i < 2; i++) { const made = split(p, n, f, longest, mine); p = [...p, ...made.place]; n = [...n, ...made.facing]; f = made.index; } return { p, n, f }; };
const size = ({ p, f }) => { let sum = 0; for (let t = 0; t < f.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => p.slice(f[t + k] * 3, f[t + k] * 3 + 3)); sum += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return sum; };
/** Every edge has a triangle on both sides of it, which run along it in opposite directions. */
const shut = (f) => { const seen = new Map(); for (let t = 0; t < f.length; t += 3) for (let k = 0; k < 3; k++) { const a = f[t + k], b = f[t + (k + 1) % 3]; seen.set(`${a}>${b}`, (seen.get(`${a}>${b}`) ?? 0) + 1); } return [...seen].every(([edge, n]) => n === 1 && seen.get(edge.split('>').reverse().join('>')) === 1); };

describe('A finer skin', () => {
    it('makes a ball rounder, not only finer', () => {
        const flat = size({ p: BALL, f: FACES }), round = twice(BALL, BALL, FACES, .1);
        expect(round.f).toHaveLength(FACES.length * 16);
        for (let i = 0; i < round.p.length; i += 3) expect(Math.hypot(...round.p.slice(i, i + 3))).toBeGreaterThan(.95);
        // A true ball holds 4.19, the twenty flat sides hold 2.54.
        expect(flat).toBeCloseTo(2.536, 2);
        expect(size(round)).toBeGreaterThan(3.7);
        expect(size(round)).toBeLessThan(4.19);
    });

    it('never opens a gap, wherever it stops', () => {
        for (const mine of [() => true, (i) => i % 12 < 7, (i) => i % 3 > 0, (i) => i < 4]) for (const longest of [.1, .6, 1.02]) {
            const made = twice(BALL, BALL, FACES, longest, mine);
            expect(shut(made.f)).toBe(true);
            expect(size(made)).toBeGreaterThanOrEqual(size({ p: BALL, f: FACES }) - 1e-9);
        }
        expect(shut(FACES)).toBe(true);
        expect(shut(FACES.slice(3))).toBe(false);
    });

    it('cuts one, two or three edges of a side, whichever they are, and loses nothing of it', () => {
        const side = [[0, 0, 0], [4, 0, 0], [4.1, 1, 0]], up = [0, 0, 1, 0, 0, 1, 0, 0, 1], seen = new Set();
        for (let turn = 0; turn < 3; turn++) for (const longest of [.5, 2, 4.05, 9]) {
            const p = [...side.slice(turn), ...side.slice(0, turn)].flat(), made = split(p, up, [0, 1, 2], longest), all = [...p, ...made.place];
            let sum = 0;
            for (let t = 0; t < made.index.length; t += 3) {
                const [a, b, c] = [0, 1, 2].map((k) => all.slice(made.index[t + k] * 3, made.index[t + k] * 3 + 3)), area = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
                expect(area).toBeGreaterThan(0);
                sum += area;
            }
            expect(sum).toBeCloseTo(2, 9);
            seen.add(made.pairs.length);
        }
        expect([...seen].sort()).toEqual([0, 1, 2, 3]);
    });

    it('leaves what is fine enough alone', () => {
        const made = split(BALL, BALL, FACES, 1.1);
        expect(made.pairs).toHaveLength(0);
        expect(made.index).toEqual(FACES);
    });

    it('puts a flat side in the middle of a flat side', () => {
        const flat = split([0, 0, 0, 2, 0, 0, 0, 2, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 1, 2], .5);
        expect(flat.place).toEqual([1, 0, 0, 1, 1, 0, 0, 1, 0]);
        expect(flat.index).toHaveLength(12);
    });

    it('takes only what hangs on that one joint, and gives every new point its picture and its joint', () => {
        class Attribute { constructor(list, size) { this.array = Float32Array.from(list); this.itemSize = size; this.count = list.length / size; } getComponent(i, k) { return this.array[i * this.itemSize + k]; } }
        class Geometry { attributes = {}; setAttribute(name, a) { this.attributes[name] = a; } setIndex(list) { this.index = { array: list }; } dispose() { this.gone = true; } }
        const T = { BufferGeometry: Geometry, Float32BufferAttribute: Attribute, Uint16BufferAttribute: Attribute }, head = {}, arm = {}, was = new Geometry();
        was.setAttribute('position', new Attribute(BALL, 3));
        was.setAttribute('normal', new Attribute(BALL, 3));
        was.setAttribute('uv', new Attribute(points.flatMap(([x, y]) => [x, y]), 2));
        // Two of the points hang on the arm.
        was.setAttribute('skinIndex', new Attribute(points.flatMap((_, i) => [i < 2 ? 1 : 0, 0, 0, 0]), 4));
        was.setAttribute('skinWeight', new Attribute(points.flatMap(() => [1, 0, 0, 0]), 4));
        was.setIndex(FACES);
        const mesh = { geometry: was, skeleton: { bones: [head, arm] }, bindMatrix: { getMaxScaleOnAxis: () => 2 } }, now = finer(T, mesh, { bone: head, longest: 1.2, rounds: 1 });
        expect(mesh.geometry).toBe(now);
        expect(was.gone).toBe(true);
        const { position, uv, skinIndex, skinWeight, normal } = now.attributes, made = position.count - 12;
        // Thirty edges, nine of them touch the two on the arm. 1.05 in the mesh is 2.1 on the figure.
        expect(made).toBe(21);
        for (const a of [uv, skinIndex, skinWeight, normal]) expect(a.count).toBe(position.count);
        for (let i = 12; i < position.count; i++) { expect(skinIndex.getComponent(i, 0)).toBe(0); expect(skinWeight.getComponent(i, 0)).toBe(1); expect(Math.abs(uv.getComponent(i, 0))).toBeLessThan(1); }
        expect(shut(now.index.array)).toBe(true);
        // A joint that is not in it changes nothing.
        expect(finer(T, { geometry: was, skeleton: { bones: [] }, bindMatrix: { getMaxScaleOnAxis: () => 1 } }, { bone: head, longest: .1 })).toBe(was);
    });

    it('is on both of the ninja’s hoods before their outline is drawn', () => {
        const ninja = readFileSync('js/gate/ninja.js', 'utf8');
        expect(ninja.indexOf('finer(T, mesh,')).toBeGreaterThan(0);
        expect(ninja.indexOf('finer(T, mesh,')).toBeLessThan(ninja.indexOf('models.style(mesh,'));
    });
});
