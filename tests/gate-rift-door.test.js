/* The way into Passion's world: a crack of light in the front room that James walks to and throws open. */
import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { GRIP, HALF, OVER, RIPPED, hand, ready, story } from '../js/gate/rift-door.js';

const every = (step = 1 / 60) => Array.from({ length: Math.ceil(OVER / step) + 1 }, (_, i) => Math.min(OVER, i * step));
const far = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));
// Where the crack is from where he stands, and his left shoulder, both in metres of his own build.
const EDGE = [.39, 1.23, -.06], SHOULDER = [.162, 1.189, -.05];
const scene = readFileSync('js/gate/scene.js', 'utf8'), page = readFileSync('js/gate/index.js', 'utf8'), style = readFileSync('css/gate.css', 'utf8');

describe('the rift he throws open', () => {
    it('goes in order: his fingers, the strain, the rip, and the camera last', () => {
        for (const t of every()) {
            const { grip, gape, through, over } = story(t);
            if (t < GRIP) expect(gape, `${t}`).toBe(0);
            if (t < RIPPED) expect(gape, `${t}`).toBeLessThanOrEqual(.1);
            if (gape > .02) expect(grip, `${t}`).toBe(1);
            if (through > 0) expect(gape, `${t}`).toBeCloseTo(1, 2);
            expect(over, `${t}`).toBe(t >= OVER);
        }
        expect(story(RIPPED + .12).gape).toBeGreaterThan(.6);
        expect(story(OVER).through).toBe(1);
    });

    it('gives at once, goes a little too far and settles', () => {
        const wide = every().map((t) => story(t).gape);
        expect(Math.max(...wide)).toBeGreaterThan(1.02);
        expect(Math.max(...wide)).toBeLessThan(1.2);
    });

    it('is one movement of his hand, never longer than his arm', () => {
        const way = every().map((t) => hand(t, EDGE).at);
        for (const at of way) expect(far(at, SHOULDER)).toBeLessThan(.50);
        for (let i = 1; i < way.length; i++) expect(far(way[i], way[i - 1])).toBeLessThan(.12);
        // It starts where he carried it, goes into the crack, and ends held out to what is behind it.
        expect(far(way[0], ready(1).at)).toBeLessThan(.001);
        expect(far(hand(GRIP, EDGE).at, EDGE)).toBeLessThan(.02);
        expect(way.at(-1)[0]).toBeGreaterThan(.5);
        expect(hand(OVER, EDGE).curl).toBeLessThan(.2);
    });

    it('leaves the other hand in its pocket on the way there', () => {
        expect(ready(0).out).toBe(false);
        expect(ready(1)).toMatchObject({ out: true, strength: 1, turn: 0 });
        expect(scene).toMatch(/current\.hands\?\.\(move \? 'both' : hand\?\.out \? 'Left' : null\)/);
    });

    it('stands well over his head and is only there for somebody who looks around', () => {
        expect(2 * HALF).toBeGreaterThan(2.1);
        expect(scene).toMatch(/if \(!hasDoor\(\) \|\| !free \|\| tab !== 'home' \|\| passage\.phase !== 'shut'\) return false;/);
        expect(scene).toMatch(/const hasDoor = \(\) => !phone && !reduce && !budget\.low/);
        // Where he cannot go and open it, it is simply a door.
        expect(page).toMatch(/if \(!scene\.openDoor\(\(\) => go\('passion', \{ event \}\)\)\) go\('passion', \{ event \}\);/);
    });

    it('opens on the same picture the page then shows, and she is not in it before her own page says so', () => {
        expect(scene).toContain("'/assets/gate/rooftop.webp'");
        expect(style).toMatch(/#roof \{[^}]*url\(\/assets\/gate\/rooftop\.webp\) center \/ cover/);
        expect(statSync('public/assets/gate/rooftop.webp').size).toBeLessThan(90_000);
        // Her page has a menu of its own where ours is: only one of them can be there.
        expect(style).toMatch(/body\[data-tab=passion\] :is\([^)]*\.cf-tabs\) \{[^}]*visibility: hidden/);
        // On a phone her name fills the left of the top row and the way back the right, so the tag goes under the button.
        expect(style).toMatch(/max-width: 760px[^{]*\{ body\[data-tab=passion\] \.uc \{ top: calc\([^;]*\+ 52px\); right: [^;]*; left: auto;/);
        // Nobody can press Escape on a phone.
        expect(page).toMatch(/class: 'by-key' \}, ' · Esc'/);
        expect(style).toMatch(/@media \(hover: none\) and \(pointer: coarse\) \{ \.by-key \{ display: none; \} \}/);
    });
});
