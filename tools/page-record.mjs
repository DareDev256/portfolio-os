/* page-record.mjs: puts the views on his music videos into the line under his name when the site is built, so the first
 * screen says it before anything has loaded. The number is the one counted by hand in public/data/figures.json and is
 * never typed into the page: gate/index.html holds {{views}}, and a build that cannot fill it stops.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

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
                const { manual } = JSON.parse(readFileSync(resolve(root, 'public/data/figures.json'), 'utf8'));
                return html.replaceAll(SPOT, short(manual?.directedViews?.value));
            },
        },
    };
}
