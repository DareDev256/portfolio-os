/** @vitest-environment jsdom */
/* Home is always the first screen. The facts about James are a card: it comes up when somebody clicks him, and it closes.
 * On 26 December the Home tab brought that card instead, after every other tab, and nothing on the page led back to the
 * first screen. His own scenes (Style, Moves, Photo, The Throne, Computer) stand beside him in the same click. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { HIS_SCENES, TABS } from '../js/gate/logic.js';
import { fadeOver, minimizable } from '../js/gate/window-motion.js';

const page = readFileSync('js/gate/index.js', 'utf8'), html = readFileSync('gate/index.html', 'utf8'), style = readFileSync('css/gate.css', 'utf8');
const body = (name) => { const at = page.indexOf(`function ${name}(`), end = page.indexOf('\n}\n', at); return page.slice(at, end); };

describe('the way back to the first screen', () => {
    it('is the Home tab, whatever led to it: a click, the H key, the browser’s Back', () => {
        expect(body('activateTab')).toMatch(/if \(id === 'home'\) closeCard\(\);/);
        // Going somewhere never brings the card up. Only a click on him does.
        expect(page.match(/homeOpen = true/g)).toHaveLength(1);
        expect(body('openCard')).toContain('homeOpen = true');
        expect(page.match(/openCard\(/g)).toHaveLength(2);
        expect(body('tapJames')).toMatch(/if \(open\) openCard\(event\);\s+else closeCard\(\);/);
    });

    it('is also his name, which is a real link for whoever opens it in a new tab', () => {
        const dom = new DOMParser().parseFromString(html, 'text/html'), name = dom.querySelector('h1 #gate-name');
        expect(name.getAttribute('href')).toBe('/');
        expect(name.textContent).toBe('James');
        expect(page).toMatch(/\$\('gate-name'\)\.addEventListener\('click', \(event\) => \{\s+if \(event\.metaKey \|\| event\.ctrlKey \|\| event\.shiftKey\) return;\s+event\.preventDefault\(\);\s+go\('home', \{ event \}\);/);
    });

    it('is Escape, while the card is up', () => {
        expect(page).toMatch(/else if \(tab === 'home' && homeOpen\) closeCard\(true\);/);
    });
});

describe('a window that closes and a window that waits', () => {
    beforeEach(() => {
        Element.prototype.getAnimations = () => [];
        window.matchMedia = () => ({ matches: true });
        document.body.innerHTML = '<main><section id="w"><header><h2 id="t">James</h2></header></section></main>';
    });
    const make = (collapse) => minimizable(document.querySelector('#w'), document.querySelector('#t'), { bounds: () => ({ top: 0, bottom: 800 }), collapse, expand: () => {} });

    it('leaves no pill behind when it was closed', () => {
        const collapse = vi.fn(() => false), box = make(collapse);
        box.hide();
        expect(collapse).toHaveBeenCalledOnce();
        expect(box.minimized).toBe(false);
        expect(document.querySelector('.window-pill').hidden).toBe(true);
    });

    it('leaves one when it was only put away', () => {
        const box = make(() => {});
        box.hide();
        expect(box.minimized).toBe(true);
        expect(document.querySelector('.window-pill').hidden).toBe(false);
    });

    it('says on its button which of the two it does', () => {
        const box = make(() => {}), button = document.querySelector('.window-minimize');
        box.closes = true;
        expect([button.textContent, button.getAttribute('aria-label')]).toEqual(['×', 'Close']);
        box.closes = false;
        expect([button.textContent, button.getAttribute('aria-label')]).toEqual(['−', 'Minimize window']);
        expect(page).toMatch(/panelMin\.closes = tab === 'home';/);
    });
});

describe('the menu beside him', () => {
    it('holds what he does himself, and nothing the page has a button for already', () => {
        expect(HIS_SCENES.map(([, label]) => label)).toEqual(['Style', 'Moves', 'Photo', 'The Throne', 'Computer']);
        for (const [id] of HIS_SCENES) expect(TABS.some(([tab]) => tab === id), id).toBe(false);
        expect(page).toMatch(/menu\.append\(\.\.\.HIS_SCENES\.map/);
        expect(page).not.toMatch(/menu\.append\(button\('Home'/);
    });

    it('leaves the sheet to settings on a wide window, and lists them there on a phone', () => {
        expect(page).toMatch(/\.\.\.HIS_SCENES\.map\(\(\[id, label\]\) => button\(label, \(event\) => \{\s+dismissSettings\(\);\s+go\(id, \{ event \}\);\s+\}, \{ class: 'action is-his' \}\)\)/);
        expect(style).toMatch(/@media \(min-width: 761px\) and \(min-aspect-ratio: 4\/5\) \{ #settings-sheet \.is-his \{ display: none; \}/);
    });

    it('has room for a finger on a phone', () => {
        const [, phone] = style.match(/#james-menu button \{ min-height: (\d+)px; padding: 0 10px; \}/);
        expect(Number(phone)).toBeGreaterThanOrEqual(44);
    });
});

describe('from tab to tab on a phone', () => {
    const browser = (start) => { document.startViewTransition = start; };
    afterEach(() => { delete document.startViewTransition; });

    it('keeps the old view up until the new one is set', () => {
        const order = [];
        browser((change) => { order.push('old view kept'); change(); return { ready: Promise.resolve() }; });
        fadeOver(() => order.push('new view set'));
        expect(order).toEqual(['old view kept', 'new view set']);
    });

    it('holds the old view until the pictures of the new one can be drawn, and not much longer', async () => {
        vi.useFakeTimers();
        try {
            document.body.innerHTML = '<section><img alt=""></section>';
            const box = document.querySelector('section'), held = [];
            browser((change) => { held.push(change()); return { ready: Promise.resolve() }; });
            const over = async (ms) => { let done = false; held.at(-1)?.then(() => { done = true; }); await vi.advanceTimersByTimeAsync(ms); return done || !held.at(-1); };
            // One that never comes does not keep anybody waiting.
            box.firstChild.decode = () => new Promise(() => {});
            fadeOver(() => {}, false, box);
            expect(await over(200)).toBe(false);
            expect(await over(60)).toBe(true);
            box.firstChild.decode = () => Promise.resolve();
            fadeOver(() => {}, false, box);
            expect(await over(1)).toBe(true);
            // A view without pictures waits for nothing.
            fadeOver(() => {}, false, document.createElement('section'));
            expect(held.at(-1)).toBeUndefined();
        } finally { vi.useRealTimers(); }
    });

    it('changes at once where nothing may move, or where the browser cannot do it', () => {
        const start = vi.fn(), change = vi.fn();
        fadeOver(change);
        browser(start);
        fadeOver(change, true);
        expect(change).toHaveBeenCalledTimes(2);
        expect(start).not.toHaveBeenCalled();
    });

    it('is quiet when the next tap ends it early', async () => {
        const wrong = vi.fn();
        process.on('unhandledRejection', wrong);
        browser((change) => { change(); return { ready: Promise.reject(new DOMException('skipped', 'AbortError')) }; });
        fadeOver(() => {});
        await new Promise((done) => setTimeout(done, 5));
        process.off('unhandledRejection', wrong);
        expect(wrong).not.toHaveBeenCalled();
    });
});
