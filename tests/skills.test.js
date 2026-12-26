import { describe, it, expect, vi, afterEach } from 'vitest';
import { SkillsUniverse } from '../js/skills.js';

// The map settles from a random start. Eight fixed starts are tried at each size, so a run always says the same.
const startFrom = (seed) => vi.spyOn(Math, 'random').mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
// A name is about 90 px wide at most and hangs under its dot: two of them touch when they are closer than this.
const settle = (width, height) => {
    Object.assign(SkillsUniverse, { width, height, draggedNode: null });
    SkillsUniverse.buildGraph();
    SkillsUniverse.settle();
    return SkillsUniverse.nodes;
};

describe('Skills map', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each([['phone', 358, 640], ['short phone', 344, 500], ['computer', 860, 520]])('keeps every name apart and inside the window on a %s', (_, width, height) => {
        for (let run = 1; run <= 8; run++) {
            startFrom(run * 7919);
            const nodes = settle(width, height);
            for (const node of nodes) {
                expect(node.x).toBeGreaterThanOrEqual(50);
                expect(node.x).toBeLessThanOrEqual(width - 50);
                expect(node.y).toBeLessThanOrEqual(height - 30);
            }
            for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
                const [a, b] = [nodes[i], nodes[j]];
                if (a.id === 'core' || b.id === 'core') continue;
                const touch = Math.abs(a.x - b.x) < 72 && Math.abs(a.y - b.y) < 34;
                expect(touch, `${a.label} and ${b.label}`).toBe(false);
            }
        }
    });
});
