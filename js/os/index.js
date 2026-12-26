/* index.js: James OS is the home screen of a console (4.112.0).
 *
 * A row of covers, one for each piece on the Work tab, and the film of the one you are on fills the screen behind them.
 * Under the row stand the apps, and each opens in a window of its own. It goes through the covers by itself until
 * somebody touches anything. A mouse, a finger, the arrow keys and a controller all drive the same three rows. */
import { asked, play as start, runs } from '../arcade.js';
import { systemChime } from '../gate/chime.js';
import { makeApps } from './apps.js';
import { APPS, PIECES, pieceAt } from './content.js';
import { aim, el, icon, link } from './el.js';
import { makeFilm, stillOf, thumbOf } from './film.js';
import { move, swiped, wanted, wrap } from './logic.js';
import { makeWindows } from './windows.js';
import { sideways } from '../sideways.js';

const FIGURES = '/data/figures.json';
const WAYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'first', End: 'last' };
const TICK = [[0, 987.8, 'sine', .014, .045]];
const PHONE = '(max-width: 760px), (max-aspect-ratio: 4/5)';

export function startOs() {
    sideways();
    const $ = (id) => document.getElementById(id);
    const matches = (query) => !!window.matchMedia?.(query).matches;
    const reduce = matches('(prefers-reduced-motion: reduce)');
    const small = () => matches(PHONE);
    const still = () => reduce;
    const desk = $('desktop'), box = $('film'), row = $('covers'), piece = $('piece'), bar = $('apps'), hold = $('hold'), sound = $('sound'), full = $('full');
    const [label, title, copy, actions] = ['.label', 'h2', '.lines', '.links'].map((part) => piece.querySelector(part));
    const chime = systemChime();
    let at = -1, figures = null, touring = false, spot = { row: 'covers', at: { actions: 0, covers: 0, apps: 0 } };

    const film = makeFilm({ box, floor: $('floor'), small: small(), reduce, saves: !!navigator.connection?.saveData });

    /* ---------- the covers ---------- */
    const covers = PIECES.map((one, i) => {
        const node = el('button', { type: 'button', class: 'cover', role: 'tab', id: `cover-${one.id}`, 'aria-controls': 'piece', 'aria-selected': 'false', tabindex: '-1', 'data-open': one.id, style: `--i: ${i}; --light: ${one.light}; --stay: ${one.stay}s` },
            el('span', { class: 'art' }, el('img', { src: thumbOf(one), width: 240, height: 135, alt: '', decoding: 'async' }), el('i', { class: 'time' })),
            el('span', { class: 'name' }, one.name));
        node.addEventListener('click', (event) => {
            settle();
            // The first press picks it, the second opens it.
            if (i === at) actions.firstElementChild?.click();
            else { pick(i, event); chime.play(event, TICK); }
        });
        node.addEventListener('animationend', ({ animationName }) => { if (animationName === 'cover-time' && touring) pick(wrap(at + 1, PIECES.length)); });
        return node;
    });
    row.append(...covers);

    function words() {
        const { label: over, title: name, words: say, actions: can } = PIECES[at];
        label.textContent = over;
        title.textContent = name;
        // A line with a number in it waits for the number. It never shows a dash.
        const lines = say(figures).filter((line) => figures || !/\u2014|unavailable/.test(line));
        copy.replaceChildren(...lines.map((line, i) => el('p', { class: /^as of /.test(line) ? 'asof' : i ? 'fact' : 'what' }, line)));
        actions.replaceChildren(...can.map(({ href, act, text }, i) => {
            const kind = i ? 'btn' : 'btn primary';
            if (href) return link(text, href, { class: kind });
            const button = el('button', { type: 'button', class: kind }, text);
            button.addEventListener('click', () => act.play ? play(act.play, button) : open(act.open, button));
            return button;
        }));
    }
    /** Keep the cover you are on in view. The others have one size, so where it will stand is known before it has grown. */
    function follow(old) {
        const other = covers.find((_, i) => i !== at && i !== old);
        if (!row.scrollTo || !other) return;
        const gap = Number.parseFloat(getComputedStyle(row).columnGap) || 0;
        row.scrollTo({ left: at * (other.offsetWidth + gap) - (row.clientWidth - other.offsetWidth * 1.9) / 2, behavior: still() || old < 0 ? 'auto' : 'smooth' });
    }
    function pick(i) {
        if (i === at || i < 0) return;
        const old = at, one = PIECES[i];
        at = i;
        spot = { row: 'covers', at: { ...spot.at, actions: 0, covers: i } };
        for (const [n, node] of covers.entries()) {
            node.setAttribute('aria-selected', String(n === i));
            node.tabIndex = n === i ? 0 : -1;
        }
        // The thumbnail is too small for the size it grows to.
        covers[i].querySelector('img').src = stillOf(one);
        piece.setAttribute('aria-labelledby', covers[i].id);
        document.documentElement.style.setProperty('--light', one.light);
        const from = box.getBoundingClientRect(), here = covers[i].getBoundingClientRect();
        film.show(one, from.width ? [(here.left + here.width / 2 - from.left) / from.width, 1.1] : undefined);
        words();
        if (old >= 0 && !still()) copy.parentElement.animate?.([{ opacity: .2 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' });
        follow(old);
    }

    /* ---------- by itself ---------- */
    function tour(on) {
        touring = on;
        document.body.classList.toggle('is-touring', on);
    }
    const settle = () => { if (touring) tour(false); };
    for (const kind of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(kind, settle, { capture: true, passive: true });

    /* ---------- the apps and their windows ---------- */
    const icons = new Map(APPS.map(({ id, name, href, icon: path }) => {
        const node = href ? aim(el('a', { href, class: 'app', 'data-open': id }, icon(path), el('span', {}, name)))
            : el('button', { type: 'button', class: 'app', 'data-open': id, 'aria-expanded': 'false' }, icon(path), el('span', {}, name));
        if (!href) node.addEventListener('click', (event) => { chime.play(event); open(id, node); });
        return [id, node];
    }));
    bar.append(...icons.values());
    const windows = makeWindows({
        host: $('windows'), home: desk, small, still, doorOf: (id) => icons.get(id) ?? null,
        changed: (ids) => { for (const [id, node] of icons) if (node.localName === 'button') node.setAttribute('aria-expanded', String(ids.includes(id))); },
    });
    const apps = makeApps({
        figures: () => figures, still, small, open: (id, from) => open(id, from),
        pick: (id) => { settle(); pick(pieceAt(id)); }, play: (id) => play(id), close: (id) => windows.close(id),
    });
    function open(id, from = null) {
        settle();
        if (apps.has(id)) windows.open(id, () => apps.build(id), from);
        else if (icons.get(id)?.href) icons.get(id).click();
    }
    function play(id, from = null) {
        settle();
        if (runs(id)) start(id, from ?? box);
    }
    // A game covers all of it: nothing behind it may draw.
    document.addEventListener('os:play', ({ detail }) => film.away(!!detail.id));

    /* ---------- the switches ---------- */
    function pause(next) {
        film.hold(next);
        hold.textContent = next ? 'Play' : 'Pause';
        hold.setAttribute('aria-label', next ? 'Play the film' : 'Pause the film');
        document.body.classList.toggle('is-held', next);
    }
    hold.addEventListener('click', () => pause(!film.held));
    sound.addEventListener('click', () => {
        const quiet = chime.toggle();
        sound.textContent = quiet ? 'Sound: off' : 'Sound: on';
        sound.setAttribute('aria-pressed', String(!quiet));
    });
    if (document.fullscreenEnabled) {
        full.hidden = false;
        full.addEventListener('click', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
        document.addEventListener('fullscreenchange', () => { full.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });
    }
    const clock = () => { $('clock').textContent = `${new Date().toLocaleTimeString('en-US', { timeZone: 'America/Toronto', hour: 'numeric', minute: '2-digit' })} Toronto`; };
    clock();
    setInterval(clock, 10000);

    /* ---------- keys, a controller, a finger ---------- */
    const rows = () => ({ actions: [...actions.children], covers, apps: [...icons.values()] });
    function steer(way, event) {
        settle();
        const all = rows(), next = move(spot, way, { actions: all.actions.length, covers: covers.length, apps: icons.size });
        if (next.row === 'covers' && next.at.covers !== at) pick(next.at.covers);
        spot = { row: next.row, at: { ...next.at, actions: Math.min(next.at.actions, actions.children.length - 1) } };
        rows()[spot.row][spot.at[spot.row]]?.focus({ preventScroll: !small() });
        chime.play(event, TICK);
    }
    document.addEventListener('focusin', ({ target }) => {
        for (const [name, list] of Object.entries(rows())) {
            const i = list.indexOf(target);
            if (i >= 0) spot = { row: name, at: { ...spot.at, [name]: i } };
        }
    });
    addEventListener('keydown', (event) => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || $('play-layer')) return;
        if (event.key === 'Escape') { if (windows.closeTop()) event.preventDefault(); return; }
        if (!WAYS[event.key] || event.target.closest?.('.os-window, input, textarea')) return;
        event.preventDefault();
        steer(WAYS[event.key], event);
    });
    let looking = 0, was = '', since = 0;
    function pad(ms = 0) {
        const one = [...navigator.getGamepads()].find(Boolean);
        looking = one ? requestAnimationFrame(pad) : 0;
        if (!one || document.hidden || $('play-layer')) return;
        const [x = 0, y = 0] = one.axes, down = (i) => one.buttons[i]?.pressed;
        const now = down(14) || x < -.6 ? 'left' : down(15) || x > .6 ? 'right' : down(12) || y < -.6 ? 'up' : down(13) || y > .6 ? 'down' : down(0) ? 'go' : down(1) ? 'back' : '';
        // Held down, a direction repeats. The buttons do not.
        if (now === was && (!now || now === 'go' || now === 'back' || ms - since < 230)) return;
        since = ms + (now === was ? 0 : 200);
        was = now;
        if (now === 'back') windows.closeTop();
        else if (now === 'go') (rows()[spot.row][spot.at[spot.row]] ?? actions.firstElementChild)?.click();
        else if (now && !windows.top) steer(now);
    }
    addEventListener('gamepadconnected', () => { if (!looking) pad(); });

    let touch = null;
    box.addEventListener('touchstart', ({ touches: [one] }) => { touch = { x: one.clientX, y: one.clientY }; }, { passive: true });
    box.addEventListener('touchend', ({ changedTouches: [one] }) => {
        const by = touch ? swiped(one.clientX - touch.x, one.clientY - touch.y) : 0;
        touch = null;
        if (by) pick(wrap(at + by, PIECES.length));
    }, { passive: true });
    let fitting = 0;
    addEventListener('resize', () => { clearTimeout(fitting); fitting = setTimeout(() => { windows.fit(); follow(-1); }, 120); });

    /* ---------- the first picture ---------- */
    const want = wanted(location.pathname, location.search), game = asked(location.search);
    pick(Math.max(0, pieceAt(want)));
    pause(film.held);
    tour(!reduce && !want && !game);
    if (game) { open('arcade'); if (game !== 'arcade') play(game); }
    else if (apps.has(want)) open(want);
    for (const a of document.querySelectorAll('#desktop > nav a')) aim(a);
    fetch(FIGURES).then((res) => { if (!res.ok) throw new Error(`${res.status} for ${FIGURES}`); return res.json(); })
        .then((data) => { figures = data; words(); apps.figuresRead(); }).catch(() => {});
    return { pick, open, play, windows, film, get at() { return at; }, get touring() { return touring; } };
}

if (document.getElementById('covers')) startOs();
