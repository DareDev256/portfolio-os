// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OS_LINES, RIDES, makeOsGuide, onPage } from '../js/gate/os-guide.js';
import { APPS, PIECES } from '../js/os/content.js';
import { screenPose, windowPose } from '../js/gate/logic.js';

describe('the wide computer', () => {
    it('opens wider than the room view and still leaves the crew their space', () => {
        for (const [w, h] of [[1440, 900], [1024, 768], [1920, 1080], [844, 390]]) {
            const [x, y, width, height] = screenPose(w, h), before = windowPose('computer', w, h);
            expect(width).toBeGreaterThan(before[2]);
            expect(x - width / 2).toBeGreaterThan(w * .14);
            expect(x + width / 2).toBeLessThan(w);
            expect(y - height / 2).toBeGreaterThan(0);
            expect(y + height / 2).toBeLessThan(h * .86);
        }
        const [x, y, width, height] = screenPose(390, 844);
        expect([x - width / 2, x + width / 2]).toEqual([10, 380]);
        expect(y + height / 2).toBeLessThan(844 * .7);
    });
});

describe('Rogue at the computer', () => {
    let iframe, said, flights, guide, opened;
    const boot = (options = {}, extra = '') => {
        const child = document.implementation.createHTMLDocument('os');
        child.body.innerHTML = `<main id="desktop"><input id="typing"><button class="cover" data-open="stier">S-Tier Solutions</button>${['about', 'videos', 'arcade', 'contact', 'terminal']
            .map((id) => `<button class="app" data-open="${id}"><span>${id}</span></button>`).join('')}</main>${extra}`;
        opened = [];
        child.querySelectorAll('[data-open]').forEach((node) => node.addEventListener('click', () => opened.push(node.dataset.open)));
        iframe = {
            contentWindow: { document: child }, clientWidth: 1000, clientHeight: 600,
            getBoundingClientRect: () => ({ left: 100, top: 50, width: 1000, height: 600 }),
        };
        said = [];
        flights = [];
        guide = makeOsGuide({
            iframe, reduce: false, hush: () => said.push(null), point() {}, fly: (...at) => flights.push(at),
            say: (line, controls) => said.push([line, controls]), button: (label, run) => ({ label, run }), ...options,
        });
        return child;
    };
    const lines = () => said.filter(Boolean);
    const last = () => lines().at(-1);
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => { guide?.stop(); vi.useRealTimers(); });

    it('only offers rides that open inside the screen', () => {
        for (const [id] of RIDES) {
            const app = APPS.find((one) => one.id === id);
            expect(app, id).toBeTruthy();
            expect(app.href, id).toBeUndefined();
        }
    });

    it('has a line only for things that are on the screen', () => {
        const there = [...APPS, ...PIECES].map(({ id }) => id);
        for (const id of Object.keys(OS_LINES.open)) expect(there).toContain(id);
    });

    it('greets, flies to the icon, opens it, and hands the mouse back', () => {
        boot();
        vi.advanceTimersByTime(1600);
        expect(last()[0]).toBe(OS_LINES.hello);
        expect(last()[1].map(({ label }) => label)).toEqual([...RIDES.map(([, label]) => label), 'I’ll drive']);
        last()[1][0].run();
        expect(opened).toEqual([]);
        expect(flights).toHaveLength(1);
        vi.advanceTimersByTime(950);
        expect(opened).toEqual([RIDES[0][0]]);
        vi.advanceTimersByTime(1300);
        expect(last()[0]).toContain(OS_LINES.turn);
    });

    it('talks about a cover and about an app, once each, and nudges once', () => {
        const child = boot(), app = child.querySelector('[data-open=terminal] span');
        child.querySelector('.cover').click();
        vi.advanceTimersByTime(700);
        expect(last()[0]).toBe(OS_LINES.open.stier);
        app.click();
        vi.advanceTimersByTime(700);
        expect(last()[0]).toBe(OS_LINES.open.terminal);
        vi.advanceTimersByTime(25000);
        expect(last()[0]).toBe(OS_LINES.still);
        const count = lines().length;
        app.click();
        vi.advanceTimersByTime(60000);
        expect(lines()).toHaveLength(count);
    });

    it('keeps his menu open when a comment was still on its way', () => {
        boot().querySelector('[data-open=about]').click();
        guide.poke();
        vi.advanceTimersByTime(2000);
        expect(last()[0]).toBe(OS_LINES.back);
    });

    it('stays out of the way of typing, stays quiet on a short screen, and stops when told', () => {
        const child = boot({ quiet: true });
        child.getElementById('typing').dispatchEvent(new Event('pointerdown', { bubbles: true }));
        vi.advanceTimersByTime(60000);
        expect(flights).toEqual([]);
        expect(lines()).toEqual([]);
        guide.poke();
        expect(last()[0]).toBe(OS_LINES.back);
        boot();
        guide.stop();
        vi.advanceTimersByTime(60000);
        expect(said).toEqual([]);
    });

    it('goes quiet while a game runs and speaks once when it is closed', () => {
        const heard = [];
        const child = boot({ playing: (id) => heard.push(id) });
        child.querySelector('[data-open=arcade]').click();
        child.dispatchEvent(new CustomEvent('os:play', { detail: { id: 'many-roads' } }));
        guide.poke();
        vi.advanceTimersByTime(90000);
        expect(lines()).toEqual([]);
        child.dispatchEvent(new CustomEvent('os:play', { detail: { id: null } }));
        vi.advanceTimersByTime(500);
        expect(last()[0]).toBe(OS_LINES.played);
        expect(heard).toEqual(['many-roads', null]);
    });

    it('steps aside for a game that was already running when he arrived', () => {
        const heard = [];
        boot({ playing: (id) => heard.push(id) }, '<section id="play-layer" data-game="many-roads"></section>');
        vi.advanceTimersByTime(90000);
        expect(heard).toEqual(['many-roads']);
        expect(lines()).toEqual([]);
    });

    it('maps a spot inside the screen to the page', () => {
        expect(onPage({ left: 100, top: 50, width: 500, height: 300, clientWidth: 1000, clientHeight: 600 }, { left: 200, top: 100, width: 40, height: 20 }))
            .toEqual({ x: 210, y: 105 });
    });
});
