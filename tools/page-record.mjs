/* page-record.mjs: writes his numbers into the first screen when the site is built, so it says them before anything has loaded.
 * No number is ever typed into the page. gate/index.html holds {{views}}, the views on his music videos counted by hand in
 * public/data/figures.json: a build that cannot fill it stops. {{stier}} and {{g-fcp}} are today's lines under two of his rows
 * (proof() in js/gate/content.js). When a source did not answer they are plain words, so the daily deploy never waits for it.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { proof } from '../js/gate/content.js';

const SPOT = '{{views}}';

/** "25,332,774" is 25M, rounded down: the page never says more than was counted. */
export function short(count) {
    const whole = Number(String(count).replaceAll(',', ''));
    if (!Number.isFinite(whole) || whole < 1e6) throw new Error(`page-record: "${count}" is not a count in the millions`);
    return `${Math.floor(whole / 1e6)}M`;
}

export function pageRecord(root = process.cwd()) {
    return {
        name: 'page-record',
        transformIndexHtml: {
            order: 'pre',
            handler(html) {
                if (!html.includes(SPOT)) return html;
                const data = JSON.parse(readFileSync(resolve(root, 'public/data/figures.json'), 'utf8'));
                return Object.entries(proof(data)).reduce((page, [id, words]) => page.replaceAll(`{{${id}}}`, words), html)
                    .replaceAll(SPOT, short(data.manual?.directedViews?.value));
            },
        },
    };
}
