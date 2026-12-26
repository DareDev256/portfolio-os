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
        expect(line).toContain('{{views}} views');
        expect(line).not.toMatch(/\d/);
    });

    it('is the counted number, rounded down', () => {
        expect(build(page, { directedViews: { value: '25,332,774' } })).toContain('25M views');
        expect(short('25,999,999')).toBe('25M');
        expect(short('1,000,000')).toBe('1M');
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
