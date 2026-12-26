/* wiki-count.mjs: one count of his wiki edits on the whole site.
 *
 * Two jobs read the wiki. The figures job counts once a morning into public/data/figures.json; the wiki job builds
 * /fandom-flow three times a day and prints its own count there. Between the two the bot makes an edit, so the front room
 * said 21,460 and the page behind its link 21,458. The page is the newer reading and the one a visitor checks, so when the
 * site is built its counts go into the figures every other page reads.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const whole = (text) => Number(text.replaceAll(',', ''));

/** The counts printed on /fandom-flow for the Nin Online wiki, the first of the two on it. Null when they are not there. */
export function countsOn(html) {
    const first = (pattern) => html.match(pattern)?.[1];
    const edits = first(/([\d,]+)<\/div><div class="k">My edits/), articles = first(/([\d,]+)<\/div><div class="k">Articles on wiki/);
    const total = first(/([\d,]+) total/);
    if (!edits || !articles || !total || whole(edits) > whole(total)) return null;
    return { wikiEdits: edits, wikiTotal: total, wikiShare: `${Math.round(100 * whole(edits) / whole(total))}%`, wikiArticles: articles };
}

export function wikiCount(root = process.cwd()) {
    let out;
    return {
        name: 'wiki-count',
        apply: 'build',
        configResolved(config) { out = resolve(config.root, config.build.outDir); },
        closeBundle() {
            const counts = countsOn(readFileSync(resolve(root, 'public/fandom-flow/index.html'), 'utf8'));
            // Refuse rather than ship two counts of one thing.
            if (!counts) throw new Error('wiki-count: public/fandom-flow/index.html prints no edit count, total or article count');
            const file = resolve(out, 'data/figures.json'), data = JSON.parse(readFileSync(file, 'utf8'));
            for (const key of Object.keys(counts)) if (!(key in data.figures)) throw new Error(`wiki-count: figures.json has no ${key}`);
            Object.assign(data.figures, counts);
            writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
        },
    };
}
