import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { HOOD_URL } from '../js/gate/hood.js';

/* His hood is a small model of its own, sewn onto the figure when it loads. These hold what he asked for
 * (his own figure stays, only the hood is new) and what keeps the front page fast and never headless. */

const FILE = `public${HOOD_URL}`;

function glb(path) {
    const file = readFileSync(path);
    const length = file.readUInt32LE(12);
    return { magic: file.toString('latin1', 0, 4), json: JSON.parse(file.toString('utf8', 20, 20 + length)) };
}

describe('his hood', () => {
    it('is one light mesh that carries the colours its shader and its bones read', () => {
        const { magic, json } = glb(FILE);
        expect(magic).toBe('glTF');
        expect(statSync(FILE).size).toBeLessThan(80_000);
        expect(json.meshes).toHaveLength(1);
        expect(Object.keys(json.meshes[0].primitives[0].attributes).sort()).toEqual(['COLOR_0', 'NORMAL', 'POSITION']);
        // Four numbers a point: fold, outside, edge, and how much it follows his head.
        const { attributes } = json.meshes[0].primitives[0];
        expect(json.accessors[attributes.COLOR_0].type).toBe('VEC4');
    });

    it('packs only what the page can unpack: no Draco, which the security policy blocks', () => {
        const { json } = glb(FILE);
        for (const name of json.extensionsRequired ?? []) expect(['EXT_meshopt_compression', 'KHR_mesh_quantization']).toContain(name);
    });

    it('goes on the figure he picked, and leaves the drawn hood for when the file is missing', () => {
        const source = readFileSync('js/gate/models.js', 'utf8');
        const sewn = source.indexOf('await sewHood('), fallback = source.indexOf('makeHood(T, B.Head');
        expect(sewn).toBeGreaterThan(0);
        expect(fallback).toBeGreaterThan(sewn);
        expect(source.slice(sewn, fallback)).toMatch(/\} catch \{/);
        const room = readFileSync('js/gate/scene.js', 'utf8');
        expect(room.match(/models\.james\('([\w-]+)'/g).every((call) => call.includes("'james-j4'"))).toBe(true);
    });
});
