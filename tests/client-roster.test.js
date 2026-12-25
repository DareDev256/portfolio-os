import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clientRoster, liveRoster } from '../tools/client-roster.mjs';

const page = readFileSync('index.html', 'utf8');
const built = JSON.parse(readFileSync('data/client-sites.json', 'utf8')).sites;
const host = (url) => new URL(url).hostname.replace(/^www\./, '');
const listed = (html) => [...html.match(/<p class="roster">.*?<\/p>/s)[0].matchAll(/<a href="([^"]+)"/g)].map(([, href]) => host(href)).sort();

describe('client list on the Monitor', () => {
    it('names every site in the roster in its source', () => {
        expect(listed(page)).toEqual(built.map(({ url }) => host(url)).sort());
    });

    it('leaves out a site that did not answer, and nothing else', () => {
        const [quiet, ...answered] = built;
        const live = liveRoster(page, answered);
        expect(listed(live)).toEqual(answered.map(({ url }) => host(url)).sort());
        expect(live).not.toContain(`href="${quiet.url}`);
        // Only the list changes.
        expect(live.replace(/<p class="roster">.*?<\/p>/s, '')).toBe(page.replace(/<p class="roster">.*?<\/p>/s, ''));
    });

    it('touches only the Monitor, and refuses a page without the list', () => {
        const { transformIndexHtml: { handler } } = clientRoster();
        expect(handler('<p>gate</p>', { path: '/gate/index.html' })).toBe('<p>gate</p>');
        expect(() => handler('<p>gate</p>', { path: '/index.html' })).toThrow(/roster/);
        const answered = JSON.parse(readFileSync('public/data/client-sites.json', 'utf8')).sites;
        expect(listed(handler(page, { path: '/index.html' }))).toEqual(answered.map(({ url }) => host(url)).sort());
    });
});
