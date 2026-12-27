export const TABS = [
    ['home', 'Home'], ['work', 'Work'], ['crew', 'Crew'], ['contact', 'Contact'], ['build', 'Build'],
];
/** What he does himself. Click him and these stand beside him. */
export const HIS_SCENES = [
    ['style', 'Style'], ['moves', 'Moves'], ['photo', 'Photo'], ['on-set', 'The Throne'], ['computer', 'Computer'],
];
const SCENES = new Set([...TABS, ...HIS_SCENES].map(([id]) => id));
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

/** How the machine keeps up, a second at a time. Two slow seconds in a row (over 22 ms a frame) and the picture gets
 *  fewer pixels; three more and the extras go. Eight good ones bring the extras back, twice at most, so nothing flickers. */
export function frameBudget() {
    let total = 0, frames = 0, average = 0, slow = 0, good = 0, level = 0, returns = 0;
    return {
        sample(ms) {
            if (ms <= 0) return;
            // One long stop is a hiccup, not a slow machine.
            total += Math.min(ms, 100);
            frames++;
            if (total < 1000) return;
            average = total / frames;
            total = frames = 0;
            if (average > 22) { slow++; good = 0; } else { good++; slow = 0; }
            if (slow >= (level ? 3 : 2) && level < 2) { level++; slow = 0; }
            else if (level === 2 && good >= 8 && returns < 2) { level = 1; returns++; good = 0; }
        },
        reset() { total = frames = slow = 0; },
        get average() { return average; },
        /** Fewer pixels, nothing else. */
        get lean() { return level > 0; },
        /** The extras are off: the mirror in the floor, idle moves and window effects. */
        get low() { return level > 1; },
    };
}

/** Rogue runs across the first screen when Nin comes up on the wall: once a minute at most, never on a phone, and never over
 *  a talk, a card or a menu. `up` is how long Nin has been on the wall and `since` how long ago he came by, in seconds. */
export const BETWEEN = 60;
export const comesBy = ({ piece, tab, up, since, narrow, busy }) => piece === 'g-wiki' && tab === 'home' && !narrow && !busy && since > BETWEEN && up > .35 && up < 3;
/** The turn of the piece on the wall. It ends where its film ends, so nobody sees the film begin again. `second` is where the
 *  film is, and null for a still, which goes by the clock. The film is asked itself: while the room loads, the page's clock runs
 *  behind it. With less than three seconds of it to come it goes round once more. */
export function makeTurn() {
    let since = 0, end = 0, was = 0, again = false;
    return {
        /** `last` is the second the turn ends at, `stay` the end of the film. Says about how many seconds that is from now. */
        begin(time, second, last, stay = last) {
            [since, end, was, again] = [time, last, second ?? 0, second !== null && last - second < 3];
            return again ? stay - second + last : last - was;
        },
        left(time, second) {
            if (second === null) return since + end - time;
            if (second < was - 1) again = false;
            was = second;
            return again ? Infinity : end - second;
        },
    };
}
/** On a phone these windows stand at the bottom, with James above them. */
export const UNDER_HIM = ['home', 'contact', 'style', 'moves'];
/** The Work tab is the whole room between the buttons on top and the tab bar: words on the left, the wall on the right. */
const workPose = (w, h, phone, safeTop) => {
    const top = phone ? 92 + safeTop : Math.min(84, h * .1), bottom = phone ? 74 : h < 500 ? 62 : 92;
    return [w / 2, (top + h - bottom) / 2, phone ? w : w - 64, h - top - bottom, 0, 0];
};
/** Two names never share a place: `one` of them steps down under whichever it would stand on. */
export function clearName(names, one, tall) {
    const mine = names[one];
    if (!mine) return;
    const others = names.filter((name, i) => name && i !== one && Math.abs(name.x - mine.x) < name.half + mine.half).sort((a, b) => a.y - b.y);
    for (const { y } of others) if (Math.abs(y - mine.y) < tall) mine.y = y + tall;
}

/** A wide screen: the words of every tab stand in the column on the left, where Home's and Work's do, so nothing stands over
 *  the room. On a smaller one they get a window at the right. css/gate.css draws the same line. */
export const inColumn = (tab, w, h) => tab !== 'computer' && w > 1180 && h > 620 && w / h >= .8;

/** Where the words start: under his name and the two lines about him, which grow with the window. */
const between = (low, value, high) => Math.min(high, Math.max(low, value));
const wordsTop = (w, h) => h <= 720 ? 132 : (h <= 800 ? 107 : 119) + 2.72 * (w <= 1300 ? between(12.5, w * .012, 15) : between(15.5, w * .0116, 22));

export function windowPose(tab, w, h, safeTop = 0) {
    const phone = w <= 760 || w / h < 0.8;
    if (tab === 'work') return workPose(w, h, phone, safeTop);
    const large = tab === 'computer';
    if (phone) {
        const x = w / 2;
        const fraction = tab === 'contact' ? .43 : tab === 'crew' ? .40 : tab === 'home' ? .40 : tab === 'photo' ? .262 : large ? .43 : .33;
        const highest = (tab === 'computer' ? h * .244 : 100) + safeTop;
        const height = Math.max(40, Math.min(h - highest - 115, Math.max(tab === 'photo' ? 214 : 165, h * fraction)));
        // Where he is the picture, the window stands under him and never on his face.
        const top = UNDER_HIM.includes(tab) ? h - 74 - height : highest;
        return [x, top + height / 2, w - 30, height, 0, 0];
    }
    if (inColumn(tab, w, h)) {
        const width = between(264, w * .23, 490), top = wordsTop(w, h), height = h - 90 - top;
        return [32 + width / 2, top + height / 2, width, height, 0, 0];
    }
    const homeHeight = Math.min(510, h * .64);
    const width = large ? Math.min(w * .55, 790)
        : tab === 'home' ? Math.min(320, Math.max(242, w * .22))
            : tab === 'contact' ? Math.min(470, w * .36)
                : Math.min(390, w * (tab === 'build' ? .235 : .278));
    // Every panel stands on the same line at the right, under the buttons in the corner.
    const x = large ? .62 * w : w - 34 - width / 2;
    const height = tab === 'home' ? homeHeight : large ? Math.max(homeHeight + 18, h * .49)
        : tab === 'photo' ? 280 : Math.max(220, h * (tab === 'contact' ? .65 : tab === 'crew' ? .60 : tab === 'build' ? .51 : .445));
    const y = h * (large ? .458 : tab === 'photo' ? .43 : .467);
    // A phone held sideways: stay between the buttons on top and the tab bar.
    // The way to reach him lies in two columns there, so nothing of it is under a scroll.
    if (h < 500) {
        const wide = tab === 'contact' ? w * .65 : width, fits = tab === 'contact' ? h - 120 : Math.min(height, h - 128);
        return [tab === 'contact' ? w - 16 - wide / 2 : x, Math.max(y, 58 + fits / 2), wide, fits, 0, 0];
    }
    return [x, y, width, height, 0, 0];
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
