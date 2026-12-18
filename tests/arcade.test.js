// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ARCADE, arcadeContent, artOf, asked, play, runs, screenFor, stop } from '../js/arcade.js';
import { SHIPS } from '../js/studio/ships.js';

const headers = JSON.parse(readFileSync('vercel.json', 'utf8')).headers[0].headers;
const header = (name) => headers.find(({ key }) => key === name).value;
const inside = ARCADE.filter((item) => item.inside);

describe('what the Arcade promises', () => {
    it('only says Play for sites this page is allowed to show, with sound', () => {
        const frames = header('Content-Security-Policy').match(/frame-src ([^;]+)/)[1].split(' ');
        const sound = header('Permissions-Policy').match(/autoplay=\(([^)]+)\)/)[1];
        expect(inside.length).toBeGreaterThan(2);
        for (const { src } of inside) {
            expect(frames).toContain(new URL(src).origin);
            expect(sound).toContain(`"${new URL(src).origin}"`);
        }
    });
    it('has a real picture for every game', () => {
        for (const game of ARCADE) expect(existsSync(`public${artOf(game)}`), game.id).toBe(true);
    });
    it('runs the same One Lesson the shelf links to', () => {
        expect(runs('one-lesson').src).toBe(`${SHIPS.find(({ id }) => id === 'onelesson').link.href}/`);
    });
    it('gives a tall game its full screen on a short monitor, and fills the stage exactly', () => {
        const { width, height, transform } = screenFor(1110, 646, 840);
        const scale = Number(transform.match(/[\d.]+/)[0]);
        expect(height).toBe('840px');
        expect(Number.parseFloat(width) * scale).toBeCloseTo(1110, 3);
        expect(840 * scale).toBeCloseTo(646, 3);
        for (const plain of [screenFor(1110, 646), screenFor(372, 488, 840), screenFor(1600, 900, 840)]) expect(plain.transform).toBe('');
    });
    it('reads an address, and ignores anything it cannot run', () => {
        expect(asked('?play=arcade')).toBe('arcade');
        expect(asked('?play=many-roads')).toBe('many-roads');
        for (const no of ['', '?play=', '?play=bodies-in-boxes', '?play=https://evil.example', '?play=__proto__']) expect(asked(no)).toBeNull();
    });
});

describe('a game running over the desktop', () => {
    let told;
    const hear = ({ detail }) => told.push(detail.id);
    beforeEach(() => {
        told = [];
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        document.body.replaceChildren(arcadeContent());
        document.addEventListener('os:play', hear);
    });
    afterEach(() => { stop(); document.removeEventListener('os:play', hear); vi.unstubAllGlobals(); });
    const card = (id) => document.querySelector(`[data-game="${id}"]`);

    it('opens from its card, loads the live site, and tells the room', () => {
        card('many-roads').click();
        const layer = document.getElementById('play-layer');
        expect(layer.querySelector('iframe').src).toBe(runs('many-roads').src);
        expect(layer.querySelector('a').href).toBe(runs('many-roads').src);
        expect(told).toEqual(['many-roads']);
    });
    it('runs one at a time', () => {
        expect(play('many-roads')).toBe(true);
        expect(play('speed-keys')).toBe(false);
        expect(document.querySelectorAll('#play-layer')).toHaveLength(1);
    });
    it('closes on Close and on Escape, gives the focus back, and Escape goes no further', () => {
        card('many-roads').click();
        document.querySelector('.play-close').click();
        expect(document.getElementById('play-layer')).toBeNull();
        expect(document.activeElement).toBe(card('many-roads'));
        card('speed-keys').click();
        const beyond = vi.fn();
        document.addEventListener('keydown', beyond);
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(document.getElementById('play-layer')).toBeNull();
        expect(beyond).not.toHaveBeenCalled();
        expect(told).toEqual(['many-roads', null, 'speed-keys', null]);
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(beyond).toHaveBeenCalledOnce();
        document.removeEventListener('keydown', beyond);
    });
    it('sends the ones that cannot run here to their own tab', () => {
        for (const game of ARCADE.filter((item) => !item.inside)) {
            expect(card(game.id).tagName).toBe('A');
            expect(card(game.id).target).toBe('_blank');
            expect(play(game.id)).toBe(false);
        }
    });
});
