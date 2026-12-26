/* apps.js: what is inside each window of James OS. Every one is built when it is opened. */
import { arcadeContent, ARCADE } from '../arcade.js';
import { contactCard } from '../gate/contact-card.js';
import { NIN } from '../gate/content.js';
import { APPS, COMMISSIONED, FACTS, HOW, PIECES, REEL, ROLES, TOOLS, filled } from './content.js';
import { aim, el, link } from './el.js';
import { answer, makeTerminal } from './terminal.js';

const HERE = { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' };
/** 2026-12-24 as "Dec 24, 2026". */
const day = (date) => { const at = new Date(date); return Number.isNaN(at.getTime()) ? '' : at.toLocaleDateString('en-US', HERE); };
const read = (url) => fetch(url).then((res) => { if (!res.ok) throw new Error(`${res.status} for ${url}`); return res.json(); });
const buttons = (...all) => el('div', { class: 'links' }, ...all);
const main = (text, href) => link(text, href, { class: 'btn primary' });
const other = (text, href) => link(text, href, { class: 'btn' });
export const GAMES = ARCADE.filter(({ inside }) => inside).map(({ id, title }) => ({ id, name: title }));

/** `figures()` is /data/figures.json once it is read. `open(id)`, `pick(id)` and `play(id)` drive the rest of the screen. */
export function makeApps({ figures = () => null, still = () => false, small = () => false, open, pick, play, close }) {
    // A window can be open before the numbers are read (/os?open=resume). What it says is written again when they come.
    const waiting = new Set();
    const write = (draw) => { draw(); if (!figures()) waiting.add(draw); };
    const to = (text, id, kind = 'btn') => {
        const button = el('button', { type: 'button', class: kind }, text);
        button.addEventListener('click', () => open(id, button));
        return button;
    };

    const says = (line) => { const node = el('p'); write(() => { node.textContent = filled(line, figures()); }); return node; };

    const make = {
        about: () => ({
            title: 'About', w: 800, h: 570,
            node: el('div', { class: 'about' },
                el('img', { src: '/assets/gate/james-book.webp', width: 620, height: 915, alt: 'The hooded figure that stands for James on this site.' }),
                el('div', {},
                    el('p', { class: 'big' }, 'I run S-Tier Solutions, do creative direction and films for Nin Online, and built the tool that lets an AI edit in Final Cut Pro.'),
                    el('dl', { class: 'facts' }, ...FACTS.map(([key, value]) => el('div', {}, el('dt', {}, key), el('dd', {}, value)))),
                    el('h3', {}, 'How I work'),
                    el('dl', { class: 'how' }, ...HOW.map(([rule, why]) => el('div', {}, el('dt', {}, rule), el('dd', {}, why)))),
                    buttons(to('Talk to me', 'contact', 'btn primary'), to('Résumé', 'resume')))),
        }),
        resume: () => ({
            title: 'Résumé', w: 720, h: 580,
            node: el('div', { class: 'resume' },
                buttons(main('Engineer, PDF', '/resume/JamesOlusoga-AI-Engineer.pdf'), other('Creative, PDF', '/resume/JamesOlusoga-Creative-Director.pdf')),
                el('ul', { class: 'roles' }, ...ROLES.map(({ role, at, when, line }) => el('li', {},
                    el('p', { class: 'when' }, when), el('h3', {}, role), el('p', { class: 'at' }, at), line ? says(line) : null))),
                el('h3', {}, 'What I build with'), el('p', {}, TOOLS)),
        }),
        videos: () => {
            const film = el('video', { muted: '', loop: '', playsinline: '', preload: 'metadata', width: 1280, height: 720 });
            const words = el('div', { class: 'reel-words', 'aria-live': 'polite' });
            film.muted = true;
            let on = REEL[0];
            const tell = () => {
                const one = on, views = one.views && figures()?.manual?.[one.views]?.value;
                words.replaceChildren(el('p', { class: 'at' }, one.artist), el('h3', {}, one.title), one.line ? el('p', {}, one.line) : '',
                    el('p', { class: 'at' }, [`${one.part}, ${one.year}`, views && `${views} views`].filter(Boolean).join('. '), '.'),
                    buttons(main('Watch on YouTube', one.href)));
            };
            const show = (one, by = null) => {
                on = one;
                film.poster = `${one.file}.webp`;
                film.src = `${one.file}${small() ? '-s' : ''}.mp4`;
                if (!still()) film.play()?.catch?.(() => {});
                write(tell);
                for (const [i, node] of picks.entries()) node.setAttribute('aria-pressed', String(REEL[i] === one));
                if (by && small()) film.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
            };
            const picks = REEL.map((one) => {
                const button = el('button', { type: 'button', class: 'reel-pick', 'aria-pressed': 'false' },
                    el('img', { src: `${one.file}-t.webp`, width: 240, height: 135, alt: '' }), el('span', {}, one.artist, el('b', {}, one.title)));
                button.addEventListener('click', () => show(one, button));
                return button;
            });
            show(REEL[0]);
            return { title: 'Videos', w: 880, h: 548, node: el('div', { class: 'reel' }, el('div', { class: 'reel-top' }, film, words), el('div', { class: 'reel-row' }, ...picks)), closed: () => film.removeAttribute('src') };
        },
        code: () => {
            const list = el('ul', { class: 'repos' }, el('li', {}, 'Reading the list…'));
            read('/data/registry-graph.json').then(({ nodes, totals, generatedAt }) => {
                const mine = nodes.filter(({ code, private: hidden }) => code && !hidden);
                list.replaceChildren(...mine.map(({ id, what, lang, stars, pushedAt, code, live }) => el('li', {},
                    el('h3', {}, link(id, code)), el('p', {}, what),
                    el('p', { class: 'at' }, [lang, stars > 0 && `${stars} ${stars === 1 ? 'star' : 'stars'}`, day(pushedAt) && `changed ${day(pushedAt)}`].filter(Boolean).join(', '), live?.url ? ', ' : '', live?.url ? link('see it run', live.url) : ''))));
                count.textContent = `${mine.length} picked out of ${totals.public} public repositories, counted ${day(generatedAt)}.`;
            }).catch(() => list.replaceChildren(el('li', {}, 'The list did not load. It is on GitHub too.')));
            const count = el('p', { class: 'at' });
            return { title: 'Code', w: 720, h: 560, node: el('div', {}, buttons(main('All of it on GitHub', 'https://github.com/DareDev256')), count, list) };
        },
        terminal: () => {
            const term = makeTerminal({
                ask: (typed) => answer(typed, { pieces: PIECES, apps: APPS, games: GAMES, figures: figures() }),
                act: ({ open: app, pick: piece, play: game, close: done }) => {
                    if (app) open(app);
                    if (piece) pick(piece);
                    if (game) play(game);
                    if (done) close('terminal');
                },
            });
            return { title: 'Terminal', w: 680, h: 420, node: term.node, ready: term.focus };
        },
        arcade: () => ({ title: 'Arcade', w: 800, h: 690, node: arcadeContent() }),
        contact: () => ({ title: 'Contact', w: 560, h: 548, node: contactCard({ still }) }),
        nin: () => ({
            title: 'Nin Online', w: 720, h: 600,
            node: el('div', { class: 'nin' },
                el('p', { class: 'big' }, NIN.title), el('p', {}, NIN.role),
                buttons(...NIN.links.map(({ text, href }, i) => (i ? other : main)(text, href))),
                el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Commissioned for the game'), el('th', { scope: 'col' }, 'Art by'))),
                    el('tbody', {}, ...COMMISSIONED.map(([piece, artist, { href, art } = {}]) => el('tr', {},
                        el('td', {}, art ? el('img', { src: art, width: 34, height: 34, alt: '' }) : '', href ? link(piece, href) : piece), el('td', {}, artist)))))),
        }),
        sites: () => {
            const list = el('ul', { class: 'sites' }, el('li', {}, 'Reading the list…'));
            read('/data/client-sites.json').then(({ sites }) => list.replaceChildren(...sites.map(({ name, url }) => el('li', {}, link(name, url)))))
                .catch(() => list.replaceChildren(el('li', {}, link('The list did not load. See the case studies', 'https://stiersolutions.ca/work/'))));
            return { title: 'Client sites', w: 660, h: 460, node: el('div', {}, el('p', { class: 'big' }, 'Built or rebuilt by me: design, build, domain, deploy and mail.'), list) };
        },
    };
    return {
        has: (id) => Object.hasOwn(make, id),
        /** The numbers are read: whatever was written without them is written again. */
        figuresRead() { for (const draw of waiting) draw(); waiting.clear(); },
        /** The content of one window, with every link aimed. */
        build(id) {
            const made = make[id]();
            for (const a of made.node.querySelectorAll('a[href]')) aim(a);
            return made;
        },
    };
}
