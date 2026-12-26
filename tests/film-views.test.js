/* The view counts of the music videos: counted by tools/count-film-views.mjs, dated, and rounded down on the pages. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FACTS } from '../api/_personas.js';
import { recount, write } from '../tools/count-film-views.mjs';

const file = JSON.parse(readFileSync('data/film-views.json', 'utf8')), ids = Object.values(file.films).map(({ youtube }) => youtube);
const videos = [...ids, 'other'].map((youtubeId) => ({ youtubeId }));
const answer = (views, open = true) => new Map(videos.map(({ youtubeId }) => [youtubeId, { views, open }]));

describe('the recount', () => {
    it('writes every number and the day it was read', () => {
        const next = recount({ ...file, count: 7, total: 10 }, videos, answer(100), '2027-01-02');
        expect(next).toMatchObject({ readOn: '2027-01-02', count: 7, total: 700, artists: file.artists });
        expect(Object.values(next.films).every(({ views }) => views === 100)).toBe(true);
        expect(Object.keys(next.films)).toEqual(Object.keys(file.films));
    });

    it('leaves out a video that is gone, and stops when it is one the page shows', () => {
        const without = answer(100).set('other', { views: 100, open: false });
        expect(recount({ ...file, count: 7, total: 700 }, videos, without, '2027-01-02')).toMatchObject({ count: 6, total: 600 });
        expect(() => recount(file, videos, answer(100).set(ids[0], undefined), '2027-01-02')).toThrow(/not public/);
    });

    it('does not believe that people unwatched them', () => {
        expect(() => recount({ ...file, count: 7, total: 701 }, videos, answer(100), '2027-01-02')).toThrow(/and it was 701/);
    });

    it('writes the file as it stands in the repository', () => {
        expect(write(file)).toBe(readFileSync('data/film-views.json', 'utf8'));
    });
});

describe('the figures made of it', () => {
    const { figures, manual } = JSON.parse(readFileSync('public/data/figures.json', 'utf8'));
    const big = (words) => parseFloat(words) * (words.endsWith('M') ? 1e6 : 1e3);

    it('say the count and its day, and never more than was counted', () => {
        expect(manual.directedViews).toMatchObject({ value: file.total.toLocaleString('en-US'), asOf: file.readOn });
        for (const [key, count] of [['directedViewsShort', file.total], ...Object.entries(file.films).map(([id, { views }]) => [`views${id[0].toUpperCase()}${id.slice(1)}`, views])]) {
            expect(big(manual[key].value), key).toBeLessThanOrEqual(count);
            expect(big(manual[key].value), key).toBeGreaterThan(count * .85);
        }
    });

    it('are what the assistant in the chat says too, and so is the number of client sites', () => {
        expect(FACTS).toContain(`${manual.directedFilms.value} of them are still public on YouTube`);
        expect(FACTS).toContain(`${manual.directedViews.value} views between them, counted on ${file.readOn}`);
        expect(FACTS).toContain(`${figures.clientSitesUp} client sites live`);
    });
});
