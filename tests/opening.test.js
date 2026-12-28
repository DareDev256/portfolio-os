// @vitest-environment jsdom
/* The first screen of a page of plain text: its words, and beside them the thing itself on the front room's wall
 * (public/sitebar.css, .opening; public/opening.js plays the film). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

const open = (file) => new DOMParser().parseFromString(readFileSync(file, 'utf8'), 'text/html');
const onDisk = (path) => existsSync(`public${path}`);
const FILMS = ['coldopen/index.html', 'public/fandom-flow/index.html'];

describe('the first screen of a plain page', () => {
    it.each(FILMS)('%s shows its film, the lighter copy first, and a picture until it runs', (file) => {
        const page = open(file), wall = page.querySelector('.opening .opening-wall'), video = wall.querySelector('video');
        expect(page.querySelectorAll('h1')).toHaveLength(1);
        expect(wall.closest('.opening').querySelector('h1')).toBeTruthy();
        const sources = [...video.querySelectorAll('source')];
        expect(sources.map((source) => source.getAttribute('src').match(/(-av1)?\.mp4$/)[0])).toEqual(['-av1.mp4', '.mp4']);
        expect(sources[0].type).toContain('av01');
        for (const path of [video.getAttribute('poster'), ...sources.map((source) => source.getAttribute('src'))]) expect(onDisk(path), path).toBe(true);
        // The light on the floor is the picture on the wall.
        expect(wall.getAttribute('style')).toContain(video.getAttribute('poster'));
        // Nothing is fetched and nothing moves before the script says so, and without it there is no dead button.
        expect([video.getAttribute('preload'), video.hasAttribute('autoplay'), video.muted || video.hasAttribute('muted')]).toEqual(['none', false, true]);
        expect(wall.querySelector('figcaption button').hidden).toBe(true);
        expect(video.getAttribute('aria-label').length).toBeGreaterThan(40);
        expect(page.querySelector('script[src="/opening.js"]').defer).toBe(true);
    });

    it('stands in the room on the pages about nothing in particular', () => {
        for (const [file, picture] of [['public/privacy.html', '.opening-wall.is-room img'], ['public/book/index.html', '.figure img']]) {
            const image = open(file).querySelector(picture);
            expect(onDisk(image.getAttribute('src')), file).toBe(true);
            expect(Number(image.getAttribute('width')) / Number(image.getAttribute('height')), file).toBeCloseTo(1600 / 1074, 2);
        }
        const small = open('public/book/index.html').querySelector('.figure source');
        expect(onDisk(small.getAttribute('srcset'))).toBe(true);
    });

    it('plays the wiki page its own cut of the film: the one on the wall leaves a place for him', () => {
        expect(open('public/fandom-flow/index.html').querySelector('.opening video').getAttribute('poster')).toBe('/assets/gate/work/page-nin.webp');
    });
});

describe('the rest of a plain page', () => {
    it('keeps the look of its first screen', () => {
        for (const file of ['coldopen/index.html', 'public/privacy.html']) {
            const page = open(file);
            expect(page.querySelector('link[href="/below.css"]'), file).toBeTruthy();
            expect(page.querySelectorAll('.below h2').length, file).toBeGreaterThan(3);
        }
    });

    it('shows the three sites as films, each a picture until it is on the screen', () => {
        const walls = [...open('coldopen/index.html').querySelectorAll('.below .opening-wall')];
        expect(walls).toHaveLength(3);
        for (const wall of walls) {
            const video = wall.querySelector('video');
            for (const path of [video.getAttribute('poster'), video.getAttribute('src')]) expect(onDisk(path), path).toBe(true);
            expect([video.getAttribute('preload'), video.hasAttribute('autoplay'), video.hasAttribute('muted'), wall.querySelector('button').hidden]).toEqual(['none', false, true, true]);
            expect(wall.getAttribute('style')).toContain(video.getAttribute('poster'));
        }
    });

    it('says the same number of generated sites on its own page and on the Monitor', () => {
        expect(open('coldopen/index.html').querySelector('.co-said').textContent).toContain('generated one artist site so far');
        expect(open('index.html').querySelector('#take-coldopen .stats').textContent).toContain('Artist sites generated1');
    });
});

describe('the film', () => {
    let see;
    const start = (less) => {
        document.body.innerHTML = '<figure class="opening-wall"><video></video><figcaption>Words<button type="button" hidden>Pause</button></figcaption></figure>';
        const film = document.querySelector('video'), button = document.querySelector('button');
        film.play = vi.fn(() => Promise.resolve());
        film.pause = vi.fn();
        vi.stubGlobal('matchMedia', () => ({ matches: less }));
        vi.stubGlobal('IntersectionObserver', class { constructor(then) { see = (isIntersecting) => then([{ isIntersecting }]); } observe() {} });
        new Function(readFileSync('public/opening.js', 'utf8'))();
        return { film, button };
    };
    afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = ''; });

    it('plays while it is on the screen, and stops when it is not', () => {
        const { film, button } = start(false);
        expect([button.hidden, button.textContent]).toEqual([false, 'Pause']);
        expect(film.play).not.toHaveBeenCalled();
        see(true);
        expect(film.play).toHaveBeenCalledTimes(1);
        see(false);
        expect(film.pause).toHaveBeenCalled();
        see(true);
        button.click();
        expect(button.textContent).toBe('Play');
        film.play.mockClear();
        see(true);
        expect(film.play).not.toHaveBeenCalled();
    });

    it('is a picture until somebody presses Play for whoever asked for less motion', () => {
        const { film, button } = start(true);
        see(true);
        expect(film.play).not.toHaveBeenCalled();
        expect(button.textContent).toBe('Play');
        button.click();
        expect(film.play).toHaveBeenCalledTimes(1);
        expect(button.textContent).toBe('Pause');
    });
});
