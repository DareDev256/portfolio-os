/* A small phone turned on its side borrows the layout of a wider one, and gives it back. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sideways } from '../js/sideways.js';

const OWN = 'width=device-width, initial-scale=1.0, viewport-fit=cover';
function phone(width, height, landscape) {
    const tag = { content: OWN }, heard = [];
    const turned = { matches: landscape, addEventListener: (_, fn) => heard.push(fn) };
    const win = { screen: { width, height }, document: { querySelector: () => tag }, matchMedia: () => turned };
    return { win, tag, turn(on) { turned.matches = on; heard.forEach((fn) => fn()); } };
}

describe('a phone held sideways', () => {
    it('asks for a wide page while it lies on its side, and for its own again upright', () => {
        const small = phone(375, 667, false);
        sideways(small.win);
        expect(small.tag.content).toBe(OWN);
        small.turn(true);
        expect(small.tag.content).toBe('width=800, viewport-fit=cover');
        small.turn(false);
        expect(small.tag.content).toBe(OWN);
    });

    it('leaves a bigger phone and a computer alone', () => {
        for (const [width, height] of [[390, 844], [1440, 900]]) {
            const other = phone(width, height, true);
            sideways(other.win);
            expect(other.tag.content).toBe(OWN);
        }
    });

    it.each(['js/gate/index.js', 'js/monitor.js', 'js/os/index.js'])('is asked by %s', (file) => {
        expect(readFileSync(file, 'utf8')).toMatch(/^\s*sideways\(/m);
    });

    it.each(['css/gate.css', 'css/monitor.css', 'css/os.css'])('finds its layout in %s', (file) => {
        expect(readFileSync(file, 'utf8')).toMatch(/A phone held sideways[^@]*@media \(min-width: 761px\) and \(max-height: \d+px\)/);
    });
});
