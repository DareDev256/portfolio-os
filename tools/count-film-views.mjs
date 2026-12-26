/* count-film-views.mjs: reads the public view count of every music video James made and writes data/film-views.json.
 *
 *   YOUTUBE_API_KEY=... node tools/count-film-views.mjs [catalogue.json]
 *
 * The list of videos is the catalogue of tdotssolutionsz.com. Three calls to the YouTube Data API, so it costs nothing worth
 * naming. A video that is gone or private is not counted, and the run says which. Afterwards run tools/build-figures.mjs: it
 * turns this file into the figures the pages show, always with the date of the count beside them.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = resolve(fileURLToPath(import.meta.url), '../../data/film-views.json');
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(new Date());

/** The new file out of the old one and what YouTube answered. `counted`: video id to { views, open }. */
export function recount(file, videos, counted, readOn) {
    const open = videos.filter(({ youtubeId }) => counted.get(youtubeId)?.open);
    const films = Object.fromEntries(Object.entries(file.films).map(([id, film]) => {
        const now = counted.get(film.youtube);
        if (!now?.open) throw new Error(`${film.title} is not public any more, and the page shows it`);
        return [id, { ...film, views: now.views }];
    }));
    // Fewer views than last time with no fewer videos means the answer is wrong, not that people unwatched them.
    const total = open.reduce((sum, { youtubeId }) => sum + counted.get(youtubeId).views, 0);
    if (open.length >= file.count && total < file.total) throw new Error(`${total} views, and it was ${file.total} on ${file.readOn}`);
    return { ...file, readOn, count: open.length, total, films };
}

/** One film to a line, so a change reads as a change. */
export function write({ films, ...rest }) {
    const lines = Object.entries(films).map(([id, film]) => `    "${id}": { ${Object.entries(film).map(([key, value]) => `"${key}": ${JSON.stringify(value)}`).join(', ')} }`);
    return `${JSON.stringify(rest, null, 2).slice(0, -2)},\n  "films": {\n${lines.join(',\n')}\n  }\n}\n`;
}

async function read(ids, key) {
    const counted = new Map();
    for (let i = 0; i < ids.length; i += 50) {
        const answer = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics,status&id=${ids.slice(i, i + 50).join(',')}`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(20000) });
        if (!answer.ok) throw new Error(`YouTube answered ${answer.status}`);
        for (const { id, statistics, status } of (await answer.json()).items) counted.set(id, { views: Number(statistics.viewCount), open: status.privacyStatus === 'public' });
    }
    return counted;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const key = process.env.YOUTUBE_API_KEY?.trim();
    if (!key) { console.error('count-film-views: YOUTUBE_API_KEY is not set'); process.exit(1); }
    const { videos } = JSON.parse(readFileSync(process.argv[2] ?? resolve(homedir(), 'Projects/products/tdotssolutionsz.com/src/data/videos.json'), 'utf8'));
    const file = JSON.parse(readFileSync(FILE, 'utf8')), counted = await read(videos.map(({ youtubeId }) => youtubeId), key);
    const next = recount(file, videos, counted, today()), away = videos.filter(({ youtubeId }) => !counted.get(youtubeId)?.open);
    writeFileSync(FILE, write(next));
    console.log(`count-film-views: ${next.total.toLocaleString('en-US')} views on ${next.count} videos (${file.total.toLocaleString('en-US')} on ${file.readOn})${away.length ? `; not public: ${away.map(({ title }) => title).join(', ')}` : ''}`);
}
