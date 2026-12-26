/* The views under his name on the first screen: tools/page-record.mjs. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pageRecord, short } from '../tools/page-record.mjs';

const page = readFileSync('gate/index.html', 'utf8');

describe('the record on the first screen', () => {
    let root;
    const build = (html, manual) => {
        writeFileSync(join(root, 'public/data/figures.json'), JSON.stringify({ manual }));
        return pageRecord(root).transformIndexHtml.handler(html);
    };
    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'page-record-'));
        mkdirSync(join(root, 'public/data'), { recursive: true });
    });
    afterEach(() => rmSync(root, { recursive: true, force: true }));

    it('is never typed into the page', () => {
        const line = page.match(/class="cf-role">(.*?)<\/p>/)[1];
        expect(line).toMatch(/\{\{views\}\}\+ .*views/);
        expect(line).not.toMatch(/\d/);
        for (const id of ['stier', 'g-fcp']) expect(page, id).toContain(`<span data-proof="${id}">{{${id}}}</span>`);
    });

    it('is the counted number, rounded down', () => {
        expect(build(page, { directedViews: { value: '25,332,774' } })).toMatch(/25M\+ <span class="only-wide">music video <\/span>views/);
        expect(short('25,999,999')).toBe('25M');
        expect(short('1,000,000')).toBe('1M');
    });

    it('stands under two of his rows too, and the words are plain when a source did not answer', () => {
        const views = { directedViews: { value: '25,332,774' } }, rows = (html) => Object.fromEntries([...html.matchAll(/data-proof="([^"]+)">([^<]*)</g)].map(([, id, words]) => [id, words]));
        writeFileSync(join(root, 'public/data/figures.json'), JSON.stringify({ figures: { clientSitesUp: 15, installs: '21,643' }, manual: views }));
        expect(rows(pageRecord(root).transformIndexHtml.handler(page))).toEqual({ stier: 'My studio, 15 client sites live', 'g-fcp': '21,643 downloads a month' });
        const without = rows(build(page, views));
        for (const [id, words] of Object.entries(without)) { expect(words, id).not.toMatch(/\d|\{|undefined|\u2014/); expect(words.length, id).toBeGreaterThan(5); }
    });

    it('leaves the other pages as they are', () => {
        expect(build('<p>no number here</p>', {})).toBe('<p>no number here</p>');
    });

    it('stops the build when there is no such number', () => {
        for (const manual of [{}, { directedViews: { value: '' } }, { directedViews: { value: 'soon' } }, { directedViews: { value: '84' } }]) {
            expect(() => build(page, manual), JSON.stringify(manual)).toThrow(/page-record/);
        }
    });
});
