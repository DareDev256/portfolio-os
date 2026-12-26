export const TABS = [
    ['home', 'Home'], ['work', 'Work'], ['crew', 'Crew'], ['contact', 'Contact'], ['build', 'Build'],
];
export const SETTINGS_SCENES = [
    ['style', 'Style'], ['moves', 'Moves'], ['photo', 'Photo'], ['on-set', 'The Throne'], ['computer', 'Computer'],
];
const SCENES = new Set([...TABS, ...SETTINGS_SCENES].map(([id]) => id));
SCENES.add('passion');
const ALIASES = { onset: 'on-set', 'the-throne': 'on-set', throne: 'on-set', resume: 'contact', 'résumé': 'contact', play: 'computer' };

export function tabId(value) {
    const id = String(value ?? '').trim().toLowerCase().replace(/^#\/?/, '').replace(/\s+/g, '-');
    if (SCENES.has(id)) return id;
    return Object.hasOwn(ALIASES, id) ? ALIASES[id] : 'home';
}

// A page opened just before a deploy asks for code the new version no longer has. One fresh load
// fixes it; a second failure within the minute is a real fault, so stop there.
export function reloadOnce(store, now) {
    try {
        if (now - Number(store.getItem('gate-reload') ?? -Infinity) < 60000) return false;
        store.setItem('gate-reload', String(now));
        return true;
    } catch { return false; }
}

export function wrapIndex(index, length) {
    return length ? ((index % length) + length) % length : 0;
}

export function swipeDirection(dx, dy) {
    return Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4 ? -Math.sign(dx) : 0;
}

// Closed-form damped spring. Every channel keeps its velocity when a new tab arrives.
export function spring(channel, target, dt, rate = 12) {
    const offset = channel.value - target;
    const slope = channel.velocity + rate * offset;
    const decay = Math.exp(-rate * dt);
    channel.value = target + (offset + slope * dt) * decay;
    channel.velocity = (channel.velocity - rate * slope * dt) * decay;
    if (Math.abs(channel.value - target) < 0.001 && Math.abs(channel.velocity) < 0.01) {
        channel.value = target;
        channel.velocity = 0;
    }
    return channel.value;
}

export function frameBudget() {
    const intervals = [];
    let total = 0, average = 0, low = false;
    return {
        sample(ms) {
            if (ms <= 0 || low) return;
            intervals.push(ms);
            total += ms;
            while (total - intervals[0] >= 1000) total -= intervals.shift();
            if (total >= 1000) {
                average = total / intervals.length;
                low = average > 22;
            }
        },
        reset() {
            intervals.length = 0;
            total = 0;
        },
        get average() { return average; },
        get low() { return low; },
    };
}

/** Where the Work window starts on a phone. The picture comes first: what stands above the window gets what is left,
 * and nothing at all on a short phone. Only Rogue keeps his full height (`guest`). */
const workTop = (h, guest) => (guest ? Math.min(h * .56 - 142, 330) : h < 795 ? 150 : Math.min(h * .56 - 205, 268));
export function windowPose(tab, w, h, safeTop = 0, guest = false) {
    const phone = w <= 760 || w / h < 0.8;
    const large = ['work', 'computer'].includes(tab);
    const x = (large && !phone ? (tab === 'computer' ? .62 : .612) : large || phone ? .5 : tab === 'photo' || tab === 'build' ? .79 : tab === 'contact' ? .765 : ['style', 'moves'].includes(tab) ? .745 : tab === 'home' ? .71 : .695) * w;
    if (phone) {
        const top = (tab === 'work' ? workTop(h, guest) : tab === 'computer' ? h * .244 : 148) + safeTop;
        const fraction = tab === 'contact' ? .43 : tab === 'crew' ? .40 : tab === 'home' ? .40 : tab === 'photo' ? .262 : large ? .43 : .33;
        const height = Math.max(40, Math.min(h - top - (tab === 'work' ? 97 : 115), tab === 'work' ? 500 : Math.max(tab === 'photo' ? 214 : 165, h * fraction)));
        return [x, top + height / 2, w - 30, height, 0, 0];
    }
    const homeHeight = Math.min(510, h * .64);
    const width = large ? Math.min(w * .55, 790)
        : tab === 'home' ? Math.min(320, Math.max(242, w * .22))
            : tab === 'contact' ? Math.min(470, w * .36)
                : Math.min(390, w * (tab === 'build' ? .235 : .278));
    // Work is as tall as its picture, the words beside it and the row of all nine under them.
    const height = tab === 'home' ? homeHeight : tab === 'work' ? Math.max(homeHeight + 18, Math.min(width * .40 + 254, h * .655)) : large ? Math.max(homeHeight + 18, h * .49)
        : tab === 'photo' ? 280 : Math.max(220, h * (tab === 'contact' ? .65 : tab === 'crew' ? .60 : tab === 'build' ? .51 : .445));
    const y = h * (tab === 'work' ? .47 : large ? .458 : tab === 'photo' ? .43 : .467);
    // A phone held sideways: stay between the buttons on top and the tab bar.
    if (h < 500) {
        const fits = Math.min(height, h - 128);
        return [x, Math.max(y, 62 + fits / 2), width, fits, 0, 0];
    }
    // Contact and Crew are for reading, so they lean less than the rest.
    const reads = tab === 'contact' || tab === 'crew';
    return [x, y, width, height, large ? 0 : reads ? -5 : -9, large || tab === 'home' ? 0 : reads ? -1 : -2];
}

// Where the monitor sits once you are using it. It opens wide, but the room and the crew stay in view.
export function screenPose(w, h, safeTop = 0) {
    const phone = w <= 760 || w / h < 0.8;
    if (phone) return [w * .5, safeTop * .5 + h * .36, w - 20, h * .63, 0, 0];
    const height = Math.min(h * .765, w * .49);
    return [w * .575, h * .43, Math.min(w * .77, height * 1.74), height, 0, 0];
}

export function activityRows(feed, activity, limit = 3) {
    const feedRows = Array.isArray(feed) ? feed : feed?.events ?? [feed];
    const normalize = (rows) => rows.flatMap((row) => {
        const at = row?.recordedAt ?? row?.at;
        const text = row?.task ?? row?.label;
        return typeof text === 'string' && Number.isFinite(Date.parse(at)) ? [{ at, text }] : [];
    });
    const byDate = (a, b) => Date.parse(b.at) - Date.parse(a.at);
    const recorded = normalize(feedRows).sort(byDate);
    const recent = normalize(activity?.events ?? []).sort(byDate);
    const unique = new Map();
    for (const row of [...recorded, ...recent]) if (!unique.has(row.text)) unique.set(row.text, row);
    return [...unique.values()].slice(0, limit).sort(byDate);
}

export function relativeAge(at, now = Date.now()) {
    const mins = Math.max(0, Math.floor((now - Date.parse(at)) / 60_000));
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
    return `${Math.floor(mins / 1440)}d ago`;
}
