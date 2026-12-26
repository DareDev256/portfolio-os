/* No vercel.app address on anything a visitor can see. James has asked for his own
 * domains in every public link since February; the Vercel account also ends
 * 2026-12-27, after which every such link is dead. This is the refusal. */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
// what is built into the public site (api/ holds an origin allowlist, never rendered)
const PUBLIC = ['index.html', 'os', 'coldopen', 'passion', 'studio', 'js', 'css', 'public', 'work', 'resume'];
const TEXT = /\.(html|js|mjs|css|json|xml|txt|svg|webmanifest)$/;

function walk(p, out = []) {
    let s;
    try { s = statSync(p); } catch { return out; }
    if (s.isDirectory()) for (const f of readdirSync(p)) walk(join(p, f), out);
    else if (TEXT.test(p)) out.push(p);
    return out;
}

export const hits = (text) => text.match(/[\w.-]+\.vercel\.app\b/g) ?? [];

describe('every public link is on a domain we keep', () => {
    it('the check sees what it is looking for', () => {
        expect(hits('<a href="https://some-demo.vercel.app/x">')).toEqual(['some-demo.vercel.app']);
        expect(hits('https://jamesdare.com')).toEqual([]);
    });
    it('no public file names a vercel.app address', () => {
        const files = PUBLIC.flatMap((p) => walk(join(ROOT, p)));
        expect(files.length).toBeGreaterThan(40);
        const bad = files.flatMap((f) => hits(readFileSync(f, 'utf8')).map((h) => `${f.slice(ROOT.length + 1)}: ${h}`));
        expect(bad).toEqual([]);
    });
});
