// @vitest-environment jsdom
/* One header on the whole site (public/sitebar.css): his plate, then the same four links in the same order. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(file, 'utf8');
const open = (file) => new DOMParser().parseFromString(read(file), 'text/html');
const HERE = 'https://jamesdare.com';
const target = (link) => link.getAttribute('href').replace(HERE, '');
const flat = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, '');
/** Each page and the link that is marked on it. */
const PAGES = {
    'index.html': 'Monitor', 'os/index.html': 'James OS', 'passion/index.html': 'Monitor', 'coldopen/index.html': 'Monitor',
    'public/fandom-flow/index.html': 'Monitor', 'public/book/index.html': 'Contact', 'public/privacy.html': null, 'public/404.html': null,
};

describe('the header of the site', () => {
    it('starts every page with his plate, and the plate leads to the front page', () => {
        for (const file of Object.keys(PAGES)) {
            const bars = open(file).querySelectorAll('.sitebar');
            expect(bars, file).toHaveLength(1);
            const plate = bars[0].querySelector('.sitebar-name > a');
            expect([plate.textContent, target(plate), plate.getAttribute('aria-label')], file).toEqual(['James', '/', 'James, front page']);
        }
    });

    it('has the same four links in the same order on every page, and marks where you are', () => {
        for (const [file, here] of Object.entries(PAGES)) {
            const links = [...open(file).querySelectorAll('nav.sitebar-links[aria-label="Site"] a')];
            expect(links.map((link) => link.textContent), file).toEqual(['Home', 'Monitor', 'James OS', 'Contact']);
            expect(links.map((link) => target(link).replace(/^\/monitor#\w+$/, '/monitor')), file).toEqual(['/', '/monitor', '/os', '/#contact']);
            expect(links.filter((link) => link.hasAttribute('aria-current')).map((link) => link.textContent), file).toEqual(here ? [here] : []);
        }
    });

    it('takes a page about one project back to its robot in the Monitor', () => {
        const robots = [...open('index.html').querySelectorAll('[data-src]')].map(({ dataset }) => dataset.src);
        for (const [file, id] of [['passion/index.html', 'agent'], ['coldopen/index.html', 'coldopen'], ['public/fandom-flow/index.html', 'fandom']]) {
            expect(target(open(file).querySelector('.sitebar-links [aria-current]')), file).toBe(`/monitor#${id}`);
            expect(robots).toContain(id);
        }
    });

    it('shows the two other rooms in the front room, where the bar below has the rest', () => {
        const links = [...open('gate/index.html').querySelectorAll('nav.sitebar-links a')];
        expect(links.map((link) => [link.textContent, target(link)])).toEqual([['Monitor', '/monitor'], ['James OS', '/os']]);
    });

    it('is drawn by one file. The wiki page is made outside this repository and carries the same rules', () => {
        const rules = flat(read('public/sitebar.css'));
        for (const file of [...Object.keys(PAGES), 'gate/index.html']) {
            if (file.includes('fandom-flow')) expect(flat(read(file)), file).toContain(rules);
            else expect(open(file).querySelectorAll('link[rel=stylesheet][href="/sitebar.css"]'), file).toHaveLength(1);
        }
    });
});
