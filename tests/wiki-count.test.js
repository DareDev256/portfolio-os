/* The wiki page and the rest of the site print one count of his edits: tools/wiki-count.mjs. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { countsOn, wikiCount } from '../tools/wiki-count.mjs';

const page = readFileSync('public/fandom-flow/index.html', 'utf8');
const whole = (text) => Number(text.replaceAll(',', ''));

describe('one count of the wiki edits', () => {
    let root;
    const figures = () => JSON.parse(readFileSync(join(root, 'dist/data/figures.json'), 'utf8'));
    const build = (html = page, data = { generatedAt: 'then', figures: { stars: 5, wikiEdits: '1', wikiTotal: '2', wikiShare: '3%', wikiArticles: '4' } }) => {
        writeFileSync(join(root, 'public/fandom-flow/index.html'), html);
        writeFileSync(join(root, 'dist/data/figures.json'), JSON.stringify(data));
        const step = wikiCount(root);
        step.configResolved({ root, build: { outDir: 'dist' } });
        step.closeBundle();
    };
    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'wiki-count-'));
        for (const dir of ['public/fandom-flow', 'dist/data']) mkdirSync(join(root, dir), { recursive: true });
    });
    afterEach(() => rmSync(root, { recursive: true, force: true }));

    it('reads the counts the wiki page prints, for the first of its two wikis', () => {
        const counts = countsOn(page), first = page.slice(0, page.indexOf('Ninjora', page.indexOf('My edits')));
        for (const key of ['wikiEdits', 'wikiTotal', 'wikiArticles']) expect(first, key).toContain(counts[key]);
        expect(whole(counts.wikiEdits)).toBeGreaterThan(20000);
        expect(counts.wikiShare).toBe(`${Math.round(100 * whole(counts.wikiEdits) / whole(counts.wikiTotal))}%`);
    });

    it('puts them into the figures of the build and leaves every other figure alone', () => {
        build();
        expect(figures()).toEqual({ generatedAt: 'then', figures: { stars: 5, ...countsOn(page) } });
    });

    it('stops the build when a count is missing or cannot be right', () => {
        expect(() => build(page.replaceAll('My edits', 'Edits'))).toThrow(/prints no edit count/);
        expect(countsOn(page.replace(/([\d,]+)(<\/div><div class="k">My edits)/, '99,999,999$2'))).toBeNull();
        expect(() => build(page, { figures: { wikiEdits: '1' } })).toThrow(/has no wikiTotal/);
    });

    it('is a step of the real build', () => {
        expect(readFileSync('vite.config.js', 'utf8')).toMatch(/plugins: \[[^\]]*wikiCount\(import\.meta\.dirname\)/);
    });
});
