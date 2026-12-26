// @vitest-environment jsdom
/* The next open times: on the Contact card, on the Call wall and in the link that opens the calendar on one of them. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { contactCard, nextTimes } from '../js/gate/contact-card.js';

const widget = readFileSync('public/booking/widget.js', 'utf8');
const $ = (selector) => document.querySelector(selector), all = (selector) => [...document.querySelectorAll(selector)];
const at = (day, hour, minute = 0) => new Date(Date.UTC(2027, 0, day, hour, minute)).toISOString();
const calendar = (slots) => vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ slots, complete: true }) })));
// Monday 4 January 2027: 16:45 in Toronto is 21:45 in Greenwich, and 21:30 is already Tuesday there.
const slots = [at(4, 21, 45), at(4, 22), at(5, 2, 30), at(5, 21, 45), at(6, 22, 15), at(7, 21, 45)];

afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/'); document.body.innerHTML = ''; });

describe('the open times under the message', () => {
    it('are one on each of the next three days, by the day in Toronto', () => {
        expect(nextTimes(slots)).toEqual([
            [at(4, 21, 45), 'Mon 4 Jan', '4:45\u00a0pm'], [at(5, 21, 45), 'Tue 5 Jan', '4:45\u00a0pm'], [at(6, 22, 15), 'Wed 6 Jan', '5:15\u00a0pm'],
        ]);
        expect(nextTimes([])).toEqual([]);
    });

    it('are three different times when the days are alike', () => {
        const alike = [4, 5, 6].flatMap((day) => [[21, 45], [22, 0], [22, 15]].map(([hour, minute]) => at(day, hour, minute)));
        expect(nextTimes(alike).map(([, , time]) => time)).toEqual(['4:45\u00a0pm', '5:00\u00a0pm', '5:15\u00a0pm']);
        for (const [iso] of nextTimes(alike)) expect(alike).toContain(iso);
    });

    it('stand under WhatsApp, which stays the first way in, and each opens the calendar on itself', async () => {
        calendar(slots);
        document.body.append(contactCard());
        await vi.waitFor(() => expect(all('.comm-open a')).toHaveLength(3));
        expect(all('.comm-open a').map((link) => new URL(link.href).searchParams.get('at'))).toEqual(nextTimes(slots).map(([iso]) => iso));
        const order = all('a, button');
        expect(order.indexOf($('.comm-request'))).toBeLessThan(order.indexOf($('.comm-open a')));
        expect($('.comm-or a').getAttribute('href')).toBe('/book');
    });

    it('are three of many, and the link says how many', async () => {
        calendar(slots);
        document.body.append(contactCard());
        await vi.waitFor(() => expect($('.comm-or a').textContent).toBe(`All ${slots.length} open times`));
        document.body.innerHTML = '';
        calendar(slots.slice(0, 2));
        document.body.append(contactCard());
        await vi.waitFor(() => expect(all('.comm-open a').length).toBeGreaterThan(0));
        expect($('.comm-or a').textContent).toBe('Whole calendar');
    });

    it('leave only the link to the calendar when it does not answer', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
        document.body.append(contactCard());
        await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
        await Promise.resolve();
        expect(all('.comm-open a')).toHaveLength(0);
        expect($('.comm-or a').textContent).toBe('Whole calendar');
    });
});

describe('the calendar', () => {
    const mount = async (attributes, search, ready) => {
        window.history.replaceState(null, '', `/book${search}`);
        document.body.innerHTML = `<div data-book-intro ${attributes}></div>`;
        calendar(slots);
        new Function(widget)();
        await vi.waitFor(() => expect($(ready)).toBeTruthy());
        await new Promise((done) => setTimeout(done, 5));
    };
    const pressed = () => all('[aria-pressed=true]').map((button) => button.textContent.replace(/\s+/g, ' '));

    it('opens on the day and the time in the address, ready to book', async () => {
        await mount('data-days="1"', `?at=${encodeURIComponent(at(6, 22, 15))}`, '.go');
        expect(pressed()).toHaveLength(2);
        expect(pressed()[0]).toBe('Wed 6 Jan');
        expect(pressed()[1]).toMatch(/^5:15/);
        // The page shows one day at first. The one that was asked for is in view all the same.
        expect(all('.days button').find((button) => button.getAttribute('aria-pressed') === 'true').hidden).toBe(false);
        expect($('.go').disabled).toBe(false);
        expect($('.go').textContent).toBe('Book Wed 6 Jan, 5:15\u00a0pm');
    });

    it('chooses nothing when that time is gone', async () => {
        await mount('data-days="1"', `?at=${encodeURIComponent(at(6, 23, 45))}`, '.go');
        expect(pressed()).toHaveLength(1);
        expect(pressed()[0]).toMatch(/^Mon 4 Jan/);
        expect($('.go').disabled).toBe(true);
    });

    it('takes one step at a time on a phone: the times, and once one is picked, the form in their place', async () => {
        const phone = (matches) => vi.stubGlobal('matchMedia', () => ({ matches, addEventListener() {} })), gone = (selector) => $(selector).hidden;
        phone(true);
        await mount('data-site="jamesdare" data-days="5"', '', '.chosen');
        expect([gone('.times'), gone('.days'), gone('form'), gone('.chosen')]).toEqual([false, false, true, true]);
        $('.times button').click();
        expect([gone('.times'), gone('.days'), gone('form'), gone('.chosen')]).toEqual([true, true, false, false]);
        expect($('.chosen').textContent).toBe('Mon 4 Jan, 4:45\u00a0pmChange');
        expect(document.activeElement).toBe($('.chosen'));
        $('.chosen').click();
        expect([gone('.times'), gone('form'), $('.go').disabled]).toEqual([false, true, true]);
        expect(pressed()).toEqual(['Mon 4 Jan']);
        // Sent here with a time, a phone opens on the form.
        await mount('data-site="jamesdare" data-days="5"', `?at=${encodeURIComponent(at(6, 22, 15))}`, '.chosen');
        expect([gone('.times'), gone('form')]).toEqual([true, false]);
        // A computer has room for both, and his other site keeps them together everywhere.
        phone(false);
        await mount('data-site="jamesdare"', '', '.chosen');
        $('.times button').click();
        expect([gone('.times'), gone('form'), gone('.chosen')]).toEqual([false, false, true]);
        phone(true);
        await mount('data-site="tdots"', '', '.chosen');
        $('.times button').click();
        expect([gone('.times'), gone('form'), gone('.chosen')]).toEqual([false, false, true]);
    });

    it('keeps the last place for the next weekend day when the first days have none, on both pages', async () => {
        const days = [4, 5, 6, 7, 8, 9, 10, 11].flatMap((day) => [at(day, 21, 45), at(day, 22)]), was = slots.splice(0, slots.length, ...days);
        const shown = () => all('.days button:not(.more)').filter((button) => !button.hidden).map((button) => button.textContent.slice(0, 3));
        try {
            await mount('data-days="5"', '', '.go');
            expect(shown()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Sat']);
            $('.more').click();
            expect(shown()).toHaveLength(8);
            // A weekday somebody was sent to is there too, and nothing is taken away for it.
            await mount('data-days="5"', `?at=${encodeURIComponent(at(8, 22))}`, '.go');
            expect(shown()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
            await mount('data-skin="system" data-days="5"', '', '.avail-row');
            expect(all('.avail-row').map((row) => row.textContent.trim().slice(0, 3))).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Sat']);
            // Nothing is moved when the weekend is among them already.
            slots.splice(0, slots.length, ...days.slice(8));
            await mount('data-days="4"', '', '.go');
            expect(shown().slice(0, 3)).toEqual(['Fri', 'Sat', 'Sun']);
        } finally { slots.splice(0, slots.length, ...was); }
    });

    it('says how many more times a day has, and opens the calendar there', async () => {
        const many = Array.from({ length: 7 }, (_, i) => at(4, 21, 45 + i * 15));
        document.body.innerHTML = '<div data-book-intro data-skin="system"></div>';
        calendar(many);
        new Function(widget)();
        await vi.waitFor(() => expect($('.avail-row')).toBeTruthy());
        expect(all('button.avail-slot')).toHaveLength(4);
        const more = $('a.avail-slot.is-more');
        expect(more.textContent).toBe('+3');
        expect(new URL(more.href).searchParams.get('at')).toBe(many[4]);
        expect(more.getAttribute('aria-label')).toMatch(/^3 more times on Mon/);
    });
});
