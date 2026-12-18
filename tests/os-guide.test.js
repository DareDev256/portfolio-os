// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { OS_LINES, RIDES, makeOsGuide, onPage } from '../js/gate/os-guide.js';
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
        child.body.innerHTML = `<div id="desktop"></div><input id="typing">${['about', 'applications', 'arcade', 'portfolio', 'contact', 'terminal']
            .map((id) => `<button class="desktop-icon" data-icon-id="${id}">${id.toUpperCase()}</button>`).join('')}
            <button class="dock-icon" title="TERMINAL"></button>${extra}`;
        opened = [];
        child.querySelectorAll('.desktop-icon').forEach((node) => node.addEventListener('click', () => opened.push(node.dataset.iconId)));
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
        const desktop = readFileSync('js/desktop.js', 'utf8');
        for (const [id] of RIDES) {
            const entry = desktop.slice(desktop.indexOf(`id: '${id}'`)).split('},')[0];
            expect(entry, id).toContain('action:');
            expect(entry, id).not.toContain('openExternal');
        }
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
        expect(opened).toEqual(['applications']);
        vi.advanceTimersByTime(1300);
        expect(last()[0]).toContain(OS_LINES.turn);
    });

    it('talks about what you open from the dock too, once, and nudges once', () => {
        const dock = boot().querySelector('.dock-icon');
        dock.click();
        vi.advanceTimersByTime(700);
        expect(last()[0]).toBe(OS_LINES.open.terminal);
        vi.advanceTimersByTime(25000);
        expect(last()[0]).toBe(OS_LINES.still);
        const count = lines().length;
        dock.click();
        vi.advanceTimersByTime(60000);
        expect(lines()).toHaveLength(count);
    });

    it('keeps his menu open when a comment was still on its way', () => {
        boot().querySelector('[data-icon-id=about]').click();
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
        child.querySelector('[data-icon-id=arcade]').click();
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
