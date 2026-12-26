/* logic.js: what the board on /passion does, without the page (tests/passion.test.js). */

/** A row goes from waiting to checking to closed. It is closed by what she finds, never by the press itself. */
export const NEXT = { waiting: 'checking', checking: 'closed' };

/** What Passion says about a row. The page's own words are in passion/index.html. */
export const LINES = {
    start: 'Three things need James. The rest ran without him.',
    clear: 'The board is clear. James can go and make something.',
    reply: { open: 'I wrote the answer. James reads it before it goes.', closed: 'Found it in his sent mail. Row closed.' },
    domain: { open: 'I filled in the form. Money is always his click.', closed: 'The receipt is in his mail. Row closed.' },
    drive: { open: 'I can’t see that drive. So I say unknown, not done.', closed: 'One full copy, made just now. Row closed.' },
    checking: 'Hold on. I want to see it myself.',
    later: 'Fine. I’ll ask again tomorrow.',
    agent: 'That is what I told it, word for word, and what came back.',
};

/** Seconds as people say them: 2 min 51 s. */
export function spoken(seconds) {
    const s = Math.round(seconds), min = Math.floor(s / 60);
    return min ? `${min} min ${s % 60} s` : `${s} s`;
}

/** Where every agent of a run is at one moment: 0 has not started, 1 is done, between them it is working. */
export function atMoment(agents, seconds) {
    return agents.map(({ from, to }) => Math.min(1, Math.max(0, (seconds - from) / (to - from))));
}

/** How many rows are still open, in words. */
export const openWords = (n) => (n ? `${n} open` : 'All closed');

/** What the filmed run found: every number right, or which one the site had to correct. An older file says neither. */
const CHECKED = { stars: 'the star count', forks: 'the fork count', pypiVersion: 'the version' };
/** The same, line by line: [what she checked, true when the site was right, what stood here and what she found there]. */
export const checked = (drift, said) => Array.isArray(drift) ? [['Stars', 'stars', 'GitHub'], ['Forks', 'forks', 'GitHub'], ['Version', 'pypiVersion', 'PyPI']].map(([name, key, where]) => {
    const [here, there] = said?.[key] ?? [];
    return [name, !drift.includes(key), here && there ? `${here} here, ${there} on ${where}` : `On ${where}`];
}) : [];
export function foundText(drift) {
    if (!Array.isArray(drift)) return '';
    const names = drift.map((name) => CHECKED[name]).filter(Boolean);
    return names.length ? `Here she found ${names.join(' and ')} behind, and the site was corrected.` : 'All three matched.';
}
