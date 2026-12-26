/* terminal.js: the terminal of James OS. `answer` knows the words, `makeTerminal` is the window around it. */
import { el } from './el.js';
import { named } from './logic.js';

const HELP = [
    ['work', 'every piece'],
    ['open <name>', 'a piece or an app: open edson, open arcade'],
    ['play <game>', 'a game that runs in here'],
    ['about', 'and resume, videos, code, contact: the windows behind the icons'],
    ['stars', 'the Final Cut Pro tool on GitHub'],
    ['whoami', 'who is typing'],
    ['clear, exit', 'empty it, or close it'],
];
export const WORDS = ['help', 'work', 'open', 'play', 'about', 'resume', 'videos', 'code', 'contact', 'stars', 'whoami', 'clear', 'exit'];

/** What a typed line says back (`lines`, each a text or a pair) and what it does (`act`). */
export function answer(typed, { pieces, apps, games, figures = null }) {
    const [first = '', ...rest] = typed.trim().split(/\s+/), word = first.toLowerCase(), what = rest.join(' ');
    const app = apps.find(({ id }) => id === word);
    if (!word) return { lines: [] };
    if (/^sudo\s+hire\s+james$/i.test(typed.trim())) return { lines: ['Good call. Pick a time.'], act: { open: 'contact' } };
    if (word === 'help') return { lines: HELP };
    if (word === 'work' || word === 'ls') return { lines: pieces.map(({ name, label }) => [name, label]) };
    if (word === 'clear') return { lines: [], act: { clear: true } };
    if (word === 'exit') return { lines: [], act: { close: true } };
    if (word === 'whoami') return { lines: ['You are visiting. James is a creative technologist, software engineer and video director in Toronto.'] };
    if (word === 'stars') {
        const { stars, forks } = figures?.figures ?? {};
        return { lines: [stars ? `${stars} stars and ${forks} forks for fcp-mcp-server.` : 'The numbers have not loaded.'] };
    }
    if (word === 'play') {
        if (!what) return { lines: [['play', games.map(({ name }) => name).join(', ')]] };
        const game = named(what, games);
        return game ? { lines: [`Starting ${game.name}.`], act: { play: game.id } } : { lines: [`No game called “${what}” runs in here. Type play to see them.`] };
    }
    if (word === 'open' || word === 'cd' || word === 'cat') {
        const found = named(what, [...apps, ...pieces]);
        if (!found) return { lines: [what ? `Nothing here is called “${what}”. Type work to see the pieces.` : 'Open what? Type work to see the pieces.'] };
        return { lines: [`Opening ${found.name}.`], act: apps.includes(found) ? { open: found.id } : { pick: found.id } };
    }
    if (app) return { lines: [`Opening ${app.name}.`], act: { open: app.id } };
    return { lines: [`“${first}” is not a word in here. Type help.`] };
}

/** `ask(line)` gives the answer, `act(what)` does what it says. */
export function makeTerminal({ ask, act }) {
    const log = el('div', { class: 'term-log', role: 'log', 'aria-live': 'polite' });
    const field = el('input', { type: 'text', 'aria-label': 'Type a command', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go' });
    const form = el('form', { class: 'term-line' }, el('span', { 'aria-hidden': 'true' }, 'james ›'), field);
    const node = el('div', { class: 'term' }, log, form);
    const past = [];
    let back = 0;
    const say = (lines) => log.append(...lines.map((line) => Array.isArray(line)
        ? el('p', { class: 'term-pair' }, el('b', {}, line[0]), el('span', {}, line[1])) : el('p', {}, line)));

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const typed = field.value;
        field.value = '';
        if (typed.trim()) past.push(typed);
        back = past.length;
        log.append(el('p', { class: 'term-asked' }, `james › ${typed}`));
        const { lines, act: next } = ask(typed);
        say(lines);
        if (next?.clear) log.replaceChildren();
        else if (next) act(next);
        node.scrollTop = node.scrollHeight;
    });
    field.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            back = Math.min(past.length, Math.max(0, back + (event.key === 'ArrowUp' ? -1 : 1)));
            field.value = past[back] ?? '';
        } else if (event.key === 'Tab' && field.value && !event.shiftKey) {
            const fits = WORDS.filter((word) => word.startsWith(field.value.toLowerCase()));
            if (fits.length !== 1) return;
            event.preventDefault();
            field.value = `${fits[0]} `;
        }
    });
    // A click anywhere in it is a click on the line you type on, unless you are selecting text.
    node.addEventListener('click', () => { if (!String(getSelection() ?? '')) field.focus({ preventScroll: true }); });
    say(['Type help, or try: open nin, play many roads.']);
    return { node, focus: () => field.focus({ preventScroll: true }) };
}
