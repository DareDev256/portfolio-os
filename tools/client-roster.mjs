/* client-roster.mjs: the Monitor links only the client sites that answered.
 *
 * The list in index.html names every site James built. build-figures.mjs asks each one for its front
 * page and writes the ones that answered to public/data/client-sites.json; this plugin leaves the
 * others out of the page when it is built, so a visitor who taps a name always lands on a site. The
 * scheduled figures job builds and deploys after every reading, so a site that comes back is listed
 * again by itself.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const host = (url) => new URL(url).hostname.replace(/^www\./, '');
const ROSTER = /<p class="roster">.*?<\/p>/s;

export function liveRoster(html, sites) {
    const live = new Set(sites.map(({ url }) => host(url)));
    return html.replace(ROSTER, (list) => list.replace(/<a href="([^"]+)"[^>]*>.*?<\/a>/g, (link, href) => (live.has(host(href)) ? link : '')));
}

export function clientRoster(root = process.cwd()) {
    return {
        name: 'client-roster',
        transformIndexHtml: {
            order: 'pre',
            handler(html, { path }) {
                if (path !== '/index.html') return html;
                // Refuse rather than ship a Monitor whose list was never checked.
                if (!ROSTER.test(html)) throw new Error('client-roster: index.html has no <p class="roster">');
                const { sites } = JSON.parse(readFileSync(resolve(root, 'public/data/client-sites.json'), 'utf8'));
                if (!sites?.length) throw new Error('client-roster: public/data/client-sites.json lists no sites');
                return liveRoster(html, sites);
            },
        },
    };
}
