// What Rogue remembers about a visitor. It lives in their browser and nowhere else: how many visits,
// when the last one was, and the last thing they opened. Nothing is guessed, and they can wipe it.
import { TABS, SETTINGS_SCENES } from './logic.js';
import { WORK_PROJECTS } from './content.js';
import { ARCADE } from '../arcade.js';

const KEY = 'gate-memory';
const AWAY = 30 * 60_000, KEEP = 180 * 86_400_000;
// Something new on the site since they were last here. One thing, the latest.
export const NEWS = { at: Date.parse('2026-12-25T17:00:00-05:00'), line: 'There’s a statue of me by the Nin star.', label: 'See it', to: ['project', 'g-wiki'] };

const NAMES = {
    tab: new Map([...TABS, ...SETTINGS_SCENES]),
    project: new Map(WORK_PROJECTS.map(({ id, title }) => [id, title])),
    game: new Map(ARCADE.filter(({ inside }) => inside).map(({ id, title }) => [id, title])),
};
const known = ([kind, id]) => Object.hasOwn(NAMES, kind) && NAMES[kind].has(id);

function read(store, now) {
    try {
        const data = JSON.parse(store.getItem(KEY));
        const { visits, last, left } = data;
        if (!Number.isInteger(visits) || visits < 1 || !(last <= now) || now - last > KEEP) return null;
        return { visits, last, left: Array.isArray(left) && known(left) ? [left[0], left[1]] : null };
    } catch { return null; }
}

export function makeMemory(store, clock = Date.now) {
    let data = read(store, clock()), off = false;
    // Someone who was here a minute ago has not come back. They never left.
    let back = data && clock() - data.last > AWAY ? { ...data } : null;
    // They met him before he kept notes. All he knows is that it was before today's news.
    try { if (!data && store.getItem('gate-rogue')) back = { visits: 1, last: 0, left: null }; } catch { /* No storage, no past. */ }
    const save = () => { if (!off) try { store.setItem(KEY, JSON.stringify(data)); } catch { /* Storage can be unavailable. */ } };
    data = { visits: back ? back.visits + 1 : data?.visits ?? 1, last: clock(), left: data?.left ?? null };
    save();
    return {
        back,
        visits: data.visits,
        left(kind, id) {
            if (!known([kind, id])) return;
            data = { ...data, last: clock(), left: [kind, id] };
            save();
        },
        forget() {
            off = true;
            try { store.removeItem(KEY); } catch { /* Storage can be unavailable. */ }
        },
    };
}

export function since(ms) {
    const days = Math.floor(ms / 86_400_000);
    if (days < 1) return 'earlier today';
    if (days < 2) return 'yesterday';
    if (days < 14) return `${days} days ago`;
    return days < 60 ? `${Math.floor(days / 7)} weeks ago` : `${Math.floor(days / 30)} months ago`;
}

// What he says to somebody who came back, and where the button takes them.
export function greeting({ visits, last, left }, now = Date.now()) {
    const open = visits > 1 ? `Visit number ${visits + 1}.` : 'You’re back.';
    const at = since(now - last);
    if (last < NEWS.at) return { line: `${open} ${NEWS.line}`, label: NEWS.label, to: NEWS.to };
    if (!left) return { line: `${open} You were here ${at}.`, label: 'Show me around', to: ['tour'] };
    const [kind, id] = left, name = NAMES[kind].get(id);
    if (kind === 'game') return { line: `${open} Last played ${name}, ${at}.`, label: 'Run it again', to: left };
    return { line: `${open} You left off at ${name}, ${at}.`, label: 'Pick it up', to: left };
}
