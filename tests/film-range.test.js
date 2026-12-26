import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { part } from '../cf/part.mjs';

// Safari asks for two bytes of a film first and gives up on it when it gets all of them.
const film = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
const whole = () => new Response(film, { headers: { 'content-type': 'video/mp4', etag: '"a1"', 'cache-control': 'public, max-age=0' } });
const ask = (headers = {}) => part(whole(), new Request('https://www.jamesdare.com/assets/gate/work/wall-films.mp4', { headers }));
const bytes = async (answer) => new Uint8Array(await answer.arrayBuffer());

describe('Films in parts', () => {
    it('answers for exactly the part that was asked for', async () => {
        for (const [range, from, to] of [['bytes=0-1', 0, 1], ['bytes=0-', 0, 999], ['bytes=200-499', 200, 499], ['bytes=900-5000', 900, 999], ['bytes=-100', 900, 999]]) {
            const answer = await ask({ range });
            expect(answer.status, range).toBe(206);
            expect(answer.headers.get('content-range'), range).toBe(`bytes ${from}-${to}/1000`);
            expect(answer.headers.get('content-length'), range).toBe(String(to - from + 1));
            expect(await bytes(answer), range).toEqual(film.slice(from, to + 1));
            expect(answer.headers.get('content-type')).toBe('video/mp4');
            expect(answer.headers.get('cache-control')).toBe('public, max-age=0');
        }
    });

    it('sends the whole film when nothing, or nothing it can read, was asked for', async () => {
        for (const headers of [{}, { range: 'bytes=-' }, { range: 'bytes=0-1,5-9' }, { range: 'bytes=0-1', 'if-range': '"old"' }]) {
            const answer = await ask(headers);
            expect(answer.status).toBe(200);
            expect(answer.headers.get('accept-ranges')).toBe('bytes');
            expect((await bytes(answer)).length).toBe(1000);
        }
        expect((await ask({ range: 'bytes=0-1', 'if-range': '"a1"' })).status).toBe(206);
    });

    it('says so when the part does not exist, and leaves every other answer alone', async () => {
        const beyond = await ask({ range: 'bytes=1000-1001' });
        expect([beyond.status, beyond.headers.get('content-range')]).toEqual([416, 'bytes */1000']);
        for (const status of [304, 404]) {
            const other = new Response(null, { status });
            expect(await part(other, new Request('https://www.jamesdare.com/a.mp4', { headers: { range: 'bytes=0-1' } }))).toBe(other);
        }
    });

    it('is on the way of every film on the site', () => {
        expect(readFileSync('cf/wrangler.jsonc', 'utf8')).toContain('"/assets/*.mp4"');
        expect(readFileSync('cf/worker.mjs', 'utf8')).toMatch(/endsWith\('\.mp4'\)\) return part\(/);
    });
});
