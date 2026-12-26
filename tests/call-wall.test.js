// @vitest-environment jsdom
/* The Call wall: the times, the form that takes the place of the questions, and the questions themselves. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8');
const widget = readFileSync('public/booking/widget.js', 'utf8');
const page = new DOMParser().parseFromString(html, 'text/html');
/** Six days of six quarter hours, from 16:45 in Toronto. */
const slots = [4, 5, 6, 7, 8, 11].flatMap((day) => Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(2027, 0, day, 21, 45 + i * 15)).toISOString()));

describe('the times on the wall', () => {
    const $ = (selector) => document.querySelector(selector), all = (selector) => [...document.querySelectorAll(selector)];
    const mount = async (attributes) => {
        document.body.innerHTML = `<div data-book-intro data-skin="system" ${attributes}></div>`;
        vi.stubGlobal('fetch', async () => ({ json: async () => ({ slots, complete: true }) }));
        new Function(widget)();
        await vi.waitFor(() => expect($('.avail-row')).toBeTruthy());
    };

    it('shows as many days as the page asks for, four when it does not say', async () => {
        const asked = page.getElementById('book').dataset.days;
        await mount(`data-days="${asked}"`);
        expect(all('.avail-row')).toHaveLength(Number(asked));
        await mount('');
        expect(all('.avail-row')).toHaveLength(4);
    });

    it('names the chosen time over the form and on its button, and lets it go when it is pressed again', async () => {
        await mount('data-days="5"');
        const [first, second] = all('button.avail-slot'), book = $('.bk-form .btn');
        expect(book.disabled).toBe(true);
        second.click();
        expect(second.getAttribute('aria-pressed')).toBe('true');
        expect($('.bk-when').textContent).toMatch(/^Mon 4 Jan, 5:00\u00a0pm/);
        expect(book.textContent).toBe(`Book ${$('.bk-when').textContent}`);
        expect(book.disabled).toBe(false);
        first.click();
        expect(all('[aria-pressed=true]')).toEqual([first]);
        first.click();
        expect(all('[aria-pressed=true]')).toEqual([]);
        expect(book.disabled).toBe(true);
    });

    it('sends nothing while no time is chosen', async () => {
        await mount('data-days="5"');
        const asked = vi.fn();
        vi.stubGlobal('fetch', asked);
        const [first] = all('button.avail-slot');
        first.click();
        first.click();
        $('.bk-form').dispatchEvent(new Event('submit', { cancelable: true }));
        expect(asked).not.toHaveBeenCalled();
    });
});

describe('the questions on the wall', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
        vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} }));
        vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => JSON.parse(readFileSync('public/data/figures.json', 'utf8')) }));
    });

    it('are the ones the sheet has answers for, and each opens it with its own', async () => {
        document.body.append(...[page.querySelector('.asked'), page.getElementById('ask')].map((node) => document.importNode(node, true)));
        const thread = document.querySelector('[data-chat-thread]'), buttons = [...document.querySelectorAll('[data-chat-ask]')];
        await import('../js/system-chat.js');
        expect(buttons.map((one) => one.textContent)).toEqual([...document.querySelectorAll('[data-chat-chips] .chip')].map((one) => one.textContent));
        expect(buttons.length).toBeGreaterThan(2);
        for (const button of buttons) {
            // js/monitor.js opens the sheet for everything that carries this.
            expect(button.hasAttribute('data-open-chat')).toBe(true);
            const before = thread.querySelectorAll('.msg').length;
            button.click();
            await vi.waitFor(() => expect(thread.querySelectorAll('.msg').length).toBeGreaterThan(before + 1));
            expect(thread.querySelectorAll('.msg.you')[thread.querySelectorAll('.msg.you').length - 1].textContent).toContain(button.textContent);
        }
    });
});
