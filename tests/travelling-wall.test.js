/* From Home to Work the picture on the wall goes with the camera: js/gate/wall.js and js/gate/scene.js. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CLIPS, between, focusOf } from '../js/gate/wall.js';

const scene = readFileSync('js/gate/scene.js', 'utf8');

describe('the wall that travels', () => {
    const home = { x: 0, y: -1, z: -2, w: 5, h: 2.6, r: 7.5, foot: .1 }, work = { x: 20, y: -.4, z: -1, w: 7, h: 4, r: 9.5, foot: .3 };

    it('is the first wall at one end of the way and the second at the other', () => {
        expect(between(home, work, 0)).toEqual(home);
        expect(between(home, work, 1)).toEqual(work);
    });

    it('is half of each in the middle, and never jumps', () => {
        const middle = between(home, work, .5);
        for (const key of Object.keys(home)) expect(middle[key], key).toBeCloseTo((home[key] + work[key]) / 2, 9);
        for (let i = 1; i <= 60; i++) {
            const [a, b] = [between(home, work, (i - 1) / 60), between(home, work, i / 60)];
            for (const key of Object.keys(home)) expect(Math.abs(b[key] - a[key]), key).toBeLessThanOrEqual(Math.abs(work[key] - home[key]) / 60 + 1e-9);
        }
    });

    it('is off when nothing may move and in free look, where he goes by himself', () => {
        expect(scene).toMatch(/glide\.on = !reduce && !free &&/);
    });
});

describe('the point of a film that stays in view', () => {
    it('keeps the whole star of the Nin logo on the four by three cut', () => {
        expect(focusOf('g-wiki', 16 / 9)).toEqual(CLIPS['g-wiki'].focus);
        expect(focusOf('g-wiki', 4 / 3)[1]).toBe(1);
    });

    it('is the film\'s own everywhere else', () => {
        for (const id of Object.keys(CLIPS)) if (!CLIPS[id].tall) expect(focusOf(id, 4 / 3), id).toEqual(CLIPS[id].focus);
    });
});

describe('the wall behind the words on Work', () => {
    const page = readFileSync('js/gate/index.js', 'utf8'), resize = page.slice(page.indexOf('function resizeWindow('), page.indexOf('function fitRoom('));

    it('is measured on a window that already has its full size, on a second visit too', () => {
        const sized = resize.indexOf('Object.assign(panel.style, { width: `${windowTo[2]}px`'), hung = resize.indexOf('hangWall();');
        expect(sized).toBeGreaterThan(resize.indexOf("tab === 'work'"));
        expect(hung).toBeGreaterThan(sized);
    });

    it('is not hung on a closed window, which measures nothing', () => {
        const hang = page.slice(page.indexOf('function hangWall('), page.indexOf('const dropPager'));
        expect(hang).toMatch(/if \(!slot\.offsetWidth\) return;[\s\S]+scene\.frame\(\{ left/);
    });
});
