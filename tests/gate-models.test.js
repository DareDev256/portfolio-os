import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { pieceAt, shines } from '../js/gate/prototype.js';

const gltf = (name) => { const b = readFileSync(`public/assets/gate/${name}.glb`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };

describe('the body on the Build tab', () => {
    it('takes his shoulders with the arms, not with the head', () => {
        expect(pieceAt(-.15, .715)).toBe('plated');
        expect(pieceAt(.14, .70)).toBe('bare');
        expect(pieceAt(0, .71)).toBe('head');
        expect(pieceAt(.01, .68)).toBe('trunk');
        expect(pieceAt(.16, .90)).toBe('head');
    });
    it('keeps hands off the legs and the core in the trunk', () => {
        expect(pieceAt(.22, .38)).toBe('bare');
        expect(pieceAt(-.22, .38)).toBe('plated');
        expect(pieceAt(-.09, .38)).toBe('legs');
        expect(pieceAt(-.10, .47)).toBe('legs');
        expect(pieceAt(0, .59)).toBe('trunk');
    });
    it('lights his eyes and his core, and nothing behind him', () => {
        expect(shines(.05, .75, .05)).toBe(true);
        expect(shines(0, .592, .05)).toBe(true);
        expect(shines(0, .592, -.05)).toBe(false);
        expect(shines(.2, .30, .05)).toBe(false);
    });
});

describe('the files of the crew and the throne', () => {
    it.each([['proto', 560], ['throne', 340], ['shadowbot-rig', 265], ['cell', 140]])('%s is packed and light', (name, most) => {
        expect(statSync(`public/assets/gate/${name}.glb`).size).toBeLessThan(most * 1000);
        expect(gltf(name).extensionsRequired).toEqual(expect.arrayContaining(['EXT_meshopt_compression', 'EXT_texture_webp']));
    });
    it('gives the bots every bone their moves turn', () => {
        const names = gltf('shadowbot-rig').nodes.map((node) => node.name);
        for (const bone of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['Left', 'Right'].flatMap((side) => ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'].map((part) => side + part))])
            expect(names).toContain(`mixamorig:${bone}`);
    });
});
