/* Claims the 2026-12-03 review ruled false or unsupported. They shipped once; this keeps them out. */
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { readFcpSurface } from '../tools/fcp-surface.mjs';

const FILES = ['index.html', 'api/_personas.js', 'public/data/projects.json',
    ...readdirSync('work').filter((f) => f.endsWith('.html')).map((f) => `work/${f}`)];
// Code comments are not claims.
const said = (f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const REFUSED = [
    ['real money (BetMetrics runs on play credits)', /(?<!no )real money/i],
    ['KYC or age verification', /\bKYC\b|age verification/i],
    ['a sportsbook count', /\b\d+ sportsbooks/i],
    ['payout incidents', /payout incident/i],
    ['typed Passion size', /130\+ modules|100K\+ LOC|190K\+ lines|121 (React )?components/i],
    ['a typed fcp-mcp-server operation count', /\b(62|102) operations/i],
    ['Second Opinion called open source', /Second Opinion[\s\S]{0,400}Open source/],
    ['a link to the private Second Opinion repository', /github\.com\/DareDev256\/second-opinion/],
];

describe('claims on the pages and in the chat facts', () => {
    for (const [name, re] of REFUSED) {
        it(`never states ${name}`, () => {
            expect(FILES.filter((f) => re.test(said(f)))).toEqual([]);
        });
    }
});

describe('the fcp-mcp-server counts', () => {
    const ok = '**Cut it.** 15 grouped tools, 105 operations: trims.\n\n## All 105 Operations\n';
    it('reads them from the published description', () => expect(readFcpSurface(ok)).toEqual({ tools: 15, ops: 105 }));
    it('refuses when the two mentions disagree', () => expect(readFcpSurface(ok.replace('All 105', 'All 104'))).toBeNull());
    it('reads the 0.40+ README, where the count is prose and not a heading', () => {
        const prose = '15 grouped tools, 111 operations: trims. What each covers, all 111 operations. The 15 groups, all 111 operations';
        expect(readFcpSurface(prose)).toEqual({ tools: 15, ops: 111 });
        expect(readFcpSurface(prose.replace(/111(?= operations$)/, '109'))).toBeNull();
        expect(readFcpSurface('15 grouped tools, 111 operations')).toBeNull();
    });
    it('refuses when the wording is gone', () => expect(readFcpSurface('an MCP server')).toBeNull());
});
