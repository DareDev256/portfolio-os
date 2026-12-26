// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { NEWS, greeting, makeMemory, since } from '../js/gate/memory.js';

const DAY = 86_400_000, T0 = NEWS.at + DAY;
const shelf = (start = {}) => {
    const data = new Map(Object.entries(start));
    return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key), data };
};

describe('what Rogue remembers', () => {
    it('does not know a first visitor, and knows them next time', () => {
        const store = shelf();
        const first = makeMemory(store, () => T0);
        expect(first.back).toBeNull();
        first.left('project', 'onelesson');
        const second = makeMemory(store, () => T0 + 3 * DAY);
        expect(second.back).toEqual({ visits: 1, last: T0, left: ['project', 'onelesson'] });
        expect(greeting(second.back, T0 + 3 * DAY)).toEqual({ line: 'You’re back. You left off at One Lesson, 3 days ago.', label: 'Pick it up', to: ['project', 'onelesson'] });
        const third = makeMemory(store, () => T0 + 4 * DAY);
        expect(greeting(third.back, T0 + 4 * DAY).line).toBe('Visit number 3. You left off at One Lesson, yesterday.');
    });
    it('does not greet a reload, and does not count one', () => {
        const store = shelf();
        makeMemory(store, () => T0);
        const again = makeMemory(store, () => T0 + 60_000);
        expect(again.back).toBeNull();
        expect(again.visits).toBe(1);
    });
    it('tells people who met him before he kept notes what is new', () => {
        const old = makeMemory(shelf({ 'gate-rogue': '1' }), () => T0);
        expect(greeting(old.back, T0)).toEqual({ line: `You’re back. ${NEWS.line}`, label: 'See it', to: ['project', 'g-wiki'] });
    });
    it('has news that is out already, and does not take the ninja for himself', () => {
        expect(NEWS.at).toBeLessThan(Date.now());
        expect(NEWS.line).not.toMatch(/\b(me|my|mine|rogue)\b/i);
    });
    it('offers the last game again', () => {
        const store = shelf();
        makeMemory(store, () => T0).left('game', 'many-roads');
        const { back } = makeMemory(store, () => T0 + DAY / 2);
        expect(greeting(back, T0 + DAY / 2)).toEqual({ line: 'You’re back. Last played Many Roads, earlier today.', label: 'Run it again', to: ['game', 'many-roads'] });
    });
    it('never repeats a note he did not write', () => {
        const bad = ['nonsense', '[]', 'null', '{"visits":-2,"last":1}', JSON.stringify({ visits: 2, last: T0 + DAY }), JSON.stringify({ visits: 2, last: T0 - 400 * DAY })];
        for (const note of bad) expect(makeMemory(shelf({ 'gate-memory': note }), () => T0).back, note).toBeNull();
        const odd = JSON.stringify({ visits: 2, last: T0 - DAY, left: ['constructor', '<img src=x>'] });
        const { back } = makeMemory(shelf({ 'gate-memory': odd }), () => T0);
        expect(back.left).toBeNull();
        const store = shelf();
        makeMemory(store, () => T0).left('project', '<img src=x>');
        expect(JSON.parse(store.data.get('gate-memory')).left).toBeNull();
    });
    it('forgets for good when asked, and works with no storage at all', () => {
        const store = shelf();
        const memory = makeMemory(store, () => T0);
        memory.forget();
        memory.left('project', 'onelesson');
        expect(store.data.size).toBe(0);
        expect(makeMemory(null).back).toBeNull();
    });
    it('says how long it has been', () => {
        expect([0, 1, 3, 20, 90].map((days) => since(days * DAY))).toEqual(['earlier today', 'yesterday', '3 days ago', '2 weeks ago', '3 months ago']);
    });
});
