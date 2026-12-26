/* James OS without the page: what a key means, where a window goes, what a typed name refers to. */

export const wrap = (i, n) => ((i % n) + n) % n;

/* Three rows, top to bottom, like the home screen of a console: what the piece can do, the covers, the apps. */
const ROWS = ['actions', 'covers', 'apps'];
/** Where the highlight goes. `at` is the place in each row; the covers go round, the other two stop at their ends. */
export function move({ row, at }, way, counts) {
    const spot = { ...at };
    if (way === 'left' || way === 'right') {
        const by = way === 'left' ? -1 : 1;
        spot[row] = row === 'covers' ? wrap(spot.covers + by, counts.covers) : Math.min(counts[row] - 1, Math.max(0, spot[row] + by));
        return { row, at: spot };
    }
    if (way === 'first' || way === 'last') {
        spot[row] = way === 'first' ? 0 : Math.max(0, counts[row] - 1);
        return { row, at: spot };
    }
    let next = ROWS.indexOf(row) + (way === 'up' ? -1 : 1);
    next = Math.min(ROWS.length - 1, Math.max(0, next));
    return { row: ROWS[next], at: spot };
}

/** Where the nth open window goes: beside the words, each one a little lower than the last, always inside the screen. */
export function windowSpot(n, view, size, { top = 84, bottom = 24, side = 40 } = {}) {
    const step = 30 * (n % 5);
    const w = Math.min(size.w, view.w - side * 2), h = Math.min(size.h, view.h - top - bottom);
    const x = Math.max(side, Math.min(view.w - side - w, view.w - side - w - step + (view.w - side * 2 - w > 200 ? 0 : step)));
    const y = Math.max(top, Math.min(view.h - bottom - h, top + step));
    return { x, y, w, h };
}
/** A window can be pushed partly out, never so far that its title bar is out of reach. */
export function keepReachable({ x, y }, view, w) {
    return { x: Math.min(view.w - 120, Math.max(120 - w, x)), y: Math.min(view.h - 56, Math.max(0, y)) };
}

/** A finger over the film: the next piece (1), the one before (-1), or nothing. */
export function swiped(dx, dy) {
    return Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.4 ? 0 : dx < 0 ? 1 : -1;
}

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');
/** The one entry a typed name means: exact first, then the only one it starts, then the only one it is part of. */
export function named(typed, list) {
    const want = plain(typed);
    if (!want) return null;
    const names = list.map((one) => [one, [one.id, one.name].map(plain)]);
    for (const fits of [(name) => name === want, (name) => name.startsWith(want), (name) => name.includes(want)]) {
        const found = names.filter(([, all]) => all.some(fits));
        if (found.length === 1) return found[0][0];
        if (found.length) return null;
    }
    return null;
}

/** Old addresses under /os still open what they used to. */
const OLD = { work: 'g-wiki', media: 'videos', connect: 'contact', services: 'stier' };
/** What an address asks for: /os/about, /os/edson, /os?open=contact. */
export function wanted(path, search) {
    const word = new URLSearchParams(search).get('open') ?? /^\/os\/([\w-]+)\/?$/.exec(path)?.[1] ?? '';
    return OLD[word] ?? (word && word !== 'index' ? word : null);
}
