import { openWindow, closeWindow, windowClosing, minimizable } from './window-motion.js';
import { systemChime } from './chime.js';
import { TABS, SETTINGS_SCENES, tabId, wrapIndex, swipeDirection, spring, windowPose, UNDER_HIM, activityRows, relativeAge, reloadOnce } from './logic.js';
import { makeMemory, greeting } from './memory.js';
import { asOfLabel } from '../studio/slates.js';
import { CALL_TIMES, WA_USERNAME, requestHref, requestMessage } from '../whatsapp-rail.js';
import { HOME, WORK_PROJECTS, COMPUTER, STYLE, MOVES, PHOTO_SHOTS, ROOF, THRONE, INSPIRATION, CREW_CAST, CREW_LEAD, CREW_ROLES, EMAIL, ROGUE_LINES, rogueTour, proof, running, ON_STAGE, ACCENT } from './content.js';

const $ = (id) => document.getElementById(id);
const hint = $('james-hint'), menu = $('james-menu'), throneEntry = $('throne-entry'), rogueSwap = $('rogue-swap'), mute = $('gate-mute'), chime = systemChime();
const canvas = $('gl'), panel = $('gate-window'), body = $('window-content'), scroll = panel.firstElementChild;
const tabBar = $('tabs'), contact = $('contact'), roof = $('roof');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const reduce = motion.matches;
const number = (i) => String(i + 1).padStart(2, '0');
const element = (name, attributes = {}, ...children) => {
    const node = document.createElement(name);
    for (const [key, val] of Object.entries(attributes)) node.setAttribute(key, val);
    node.append(...children);
    return node;
};
function button(label, fn, attributes = {}) {
    const node = element('button', { type: 'button', class: 'action', ...attributes }, label);
    node.addEventListener('click', fn);
    return node;
}
const link = (text, href) => element('a', { class: 'action', href }, text);
const actions = (...nodes) => element('div', { class: 'actions' }, ...nodes);
const message = (text) => element('p', { role: 'status' }, text);
const json = (url) => fetch(url).then((res) => res.ok ? res.json() : null).catch(() => null);

let tab = tabId(location.hash), index = 0, ready = false, scene, figures, rows = [];
let revision = 0, assetError = false, actionVersion = 0, prepared = false, free = false, photoSave;
let tourAt = -1, tourTimer = 0, tourPaused = false, room = null, roomReady = false;
let frameId = 0, lastFrame = 0, time = 0, windowFrom, windowTo, dockTop = innerHeight;
let pendingTab, windowNeedsOpen = false, focusWindow = false;
let computerMode, osFrame, osTimeout, computerAnchor, osGuide, osWants = null, osPlaying = false;
// jamesdare.com/#play is the link to send: the computer opens with the Arcade up.
const toPlay = () => /^#\/?play$/i.test(location.hash);
const computerView = $('computer-view'), computerBack = $('computer-back'), computerScreen = $('computer-screen'), computerDesk = $('computer-desk'), rogueTap = $('rogue-tap');
const homeDetail = $('home-detail'), detailTitle = $('home-detail-title');
let detailAnchor, tickerAt = null, tickers = [];
let drawCount = 0, homeOpen = false, lowEffects = false;
const settings = $('settings-sheet'), settingsButton = $('gate-settings'), lookButton = $('gate-look');
const settingsOptions = settings.querySelector('.settings-options');
function pillBounds() {
    const hud = $('cf').querySelector('.cf-tools').getBoundingClientRect();
    return { top: Math.max(hud.bottom, $('cf').querySelector('.cf-tag').getBoundingClientRect().bottom),
        bottom: tabBar.getBoundingClientRect().top };
}
const panelMin = minimizable(panel, $('window-title'), {
    bounds: pillBounds,
    collapse: () => { panel.hidden = true; fitRoom(); },
    expand: () => {
        setFree(false);
        focusWindow = true;
        showPanel(true);
        schedule();
    },
});
const detailMin = minimizable(homeDetail, detailTitle, {
    bounds: pillBounds,
    collapse: () => {
        homeDetail.hidden = true;
        resizeWindow(true);
        schedule();
    },
    expand: (control) => {
        homeDetail.hidden = homeDetail.inert = false;
        resizeWindow(true);
        openWindow(homeDetail, detailTitle);
        control.focus({ preventScroll: true });
        schedule();
    },
});
const settingsMin = minimizable(settings, $('settings-title'), {
    bounds: pillBounds,
    collapse: () => settings.close(),
    expand: (control) => {
        openSettings();
        control.focus({ preventScroll: true });
    },
});
const soundOption = button('Sound on', toggleSound, { 'aria-label': 'Mute system chime in settings', 'aria-pressed': 'false' });
// What Rogue knows about this visitor, kept in their own browser.
let store = null;
try { store = localStorage; } catch { /* He just never remembers. */ }
const memory = makeMemory(store);
const forgetOption = button('Rogue, forget me', () => {
    memory.forget();
    forgetOption.textContent = 'Forgotten';
    forgetOption.disabled = true;
});
const lookOption = button('Free look', toggleLook, { 'aria-pressed': 'false', 'aria-keyshortcuts': 'F' });
lookButton.addEventListener('click', toggleLook);

const themeButton = $('gate-theme');
const themeChoices = ['Dark', 'Gray'].map((label) => button(label, () => setTheme(label.toLowerCase())));
let theme = 'dark';
function setTheme(value, remember = true) {
    theme = value === 'gray' ? 'gray' : 'dark';
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'gray' ? '#8a8d94' : '#000000';
    themeButton.setAttribute('aria-pressed', String(theme === 'gray'));
    themeChoices.forEach((control) => control.setAttribute('aria-pressed', String(control.textContent.toLowerCase() === theme)));
    if (remember) {
        try { localStorage.setItem('gate-theme', theme); } catch { /* Storage can be unavailable. */ }
    }
    scene?.setTheme(theme);
    schedule();
}
themeButton.addEventListener('click', () => setTheme(theme === 'dark' ? 'gray' : 'dark'));
try { theme = localStorage.getItem('gate-theme'); } catch { /* Use the default. */ }
setTheme(theme, false);

function toggleLook() {
    if (room || computerMode) return;
    dismissSettings();
    setFree(!free);
}

function toggleSound() {
    const off = chime.toggle();
    for (const control of [mute, soundOption]) {
        control.setAttribute('aria-pressed', String(off));
        control.textContent = off ? 'Sound off' : 'Sound on';
    }
}
mute.addEventListener('click', toggleSound);
settingsOptions.append(...SETTINGS_SCENES.map(([id, label]) => button(label, (event) => {
    dismissSettings();
    go(id, { event });
})), link('Résumé ↗', '/cv'), soundOption, lookOption, forgetOption,
element('fieldset', { class: 'theme-options' }, element('legend', {}, 'Theme'), ...themeChoices));
settingsButton.addEventListener('click', openSettings);
function openSettings() {
    showCharacterMenu(false);
    dismissDetail();
    settingsButton.focus({ preventScroll: true });
    settingsMin.reset();
    settings.inert = false;
    if (!settings.open) settings.showModal();
    openWindow(settings, $('settings-title'));
}
function dismissSettings() {
    if (settings.open && !windowClosing(settings)) closeWindow(settings, () => settings.close());
}
$('settings-close').addEventListener('click', dismissSettings);
settings.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismissSettings();
});
settings.addEventListener('click', (event) => {
    if (event.target === settings) {
        const bounds = settings.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) settingsMin.hide();
    }
});
window.__gate = {
    get tab() { return tab; },
    get ready() { return ready; },
    go(id) { go(tabId(id)); },
    metrics() { return { ...scene?.info(), frames: drawCount }; },
};
const tabButtons = new Map(TABS.map(([id, title], i) => {
    const node = button('', (event) => {
        go(id, { event, focus: id === 'work' && !!event.detail });
    }, { id: `tab-${id}`, role: 'tab', 'aria-controls': panel.id });
    node.replaceChildren(element('small', { 'aria-hidden': 'true' }, number(i)), title);
    tabBar.append(node);
    return [id, node];
}));

function activity() {
    const heading = element('li', { class: 'readout' }, 'The crew’s last jobs');
    return rows.length ? element('ul', { class: 'activity' }, heading, ...rows.map(({ at, text }) =>
        element('li', {}, element('span', {}, text), element('time', { datetime: at }, relativeAge(at))))) : null;
}

function openHome(event) {
    if (homeOpen) return;
    homeOpen = true;
    chime.play(event);
}

menu.append(button('Home', (event) => {
    go('home', { event, focus: true });
}), button('Tour', () => { showCharacterMenu(false); tour(0); }), button('Settings', openSettings, { 'aria-haspopup': 'dialog', 'aria-controls': settings.id }));
function showCharacterMenu(open, restoreFocus = false) {
    hint.setAttribute('aria-expanded', String(open));
    if (open) {
        if (!menu.hidden && !windowClosing(menu)) return;
        menu.hidden = menu.inert = false;
        openWindow(menu);
        menu.firstElementChild.focus({ preventScroll: true });
    } else {
        if (menu.hidden || windowClosing(menu)) return;
        if (restoreFocus) hint.focus({ preventScroll: true });
        menu.inert = true;
        closeWindow(menu, () => { menu.hidden = true; });
    }
}
function tapJames(event) {
    const open = menu.hidden || windowClosing(menu);
    if (open && tab === 'home') {
        openHome(event);
        showPanel();
        drawTour();
    }
    showCharacterMenu(open, menu.contains(document.activeElement));
    schedule();
}
hint.addEventListener('click', tapJames);
throneEntry.addEventListener('click', (event) => {
    go('on-set', { event, focus: true });
});
// The substitution: smoke and a log. A low knock, a bright flick as he turns up again, and a thump when he lands on his
// stone and the log goes flying.
const SMOKE = [[0, 196, 'triangle', .060, .10], [.03, 98, 'sine', .070, .16], [.44, 1174.7, 'sine', .026, .12], [.50, 1760, 'sine', .022, .20]];
function swapRogue(event) {
    const back = scene?.swapRogue();
    if (!back) return;
    chime.play(event, [...SMOKE, [back - .06, 262, 'triangle', .040, .06], [back, 82, 'sine', .070, .16]]);
    schedule();
}
rogueSwap.addEventListener('click', swapRogue);
addEventListener('click', (event) => {
    if (!menu.hidden && !menu.contains(event.target) && event.target !== hint && event.target !== canvas)
        showCharacterMenu(false);
});

const inspiration = button('', (event) => showDetail(event.currentTarget, INSPIRATION.title, `${INSPIRATION.line} ${INSPIRATION.detail}`), {
    id: 'throne-inspiration', class: 'inspiration-frame', hidden: '',
    'aria-controls': homeDetail.id, 'aria-expanded': 'false', 'aria-haspopup': 'dialog',
});
inspiration.append(element('strong', {}, INSPIRATION.title), element('span', {}, INSPIRATION.line));
panel.parentElement.append(inspiration);

function loadInspiration() {
    if (inspiration.querySelector('img')) return;
    const art = element('img', { src: INSPIRATION.art, alt: '', decoding: 'async' });
    art.addEventListener('error', () => art.remove(), { once: true });
    inspiration.prepend(art);
}
function positionHomeDetail() {
    if (homeDetail.hidden) return;
    const [x, y, width, height] = windowTo;
    const narrow = innerWidth <= 760 || innerWidth / innerHeight < .8;
    homeDetail.style.maxWidth = '';
    if (narrow) {
        const top = y + height / 2 + 10;
        homeDetail.style.top = `${top}px`;
        homeDetail.style.left = '15px';
        homeDetail.style.maxHeight = `${Math.max(65, tabBar.getBoundingClientRect().top - top - 10)}px`;
    } else {
        // Choose the side with room for the panel and its perspective edge.
        const edge = x + width / 2 + 14;
        const available = innerWidth - 14 - edge;
        const right = available >= 184;
        if (right) homeDetail.style.maxWidth = `${available}px`;
        homeDetail.style.left = `${right ? edge : x - width / 2 - 20 - homeDetail.offsetWidth}px`;
        homeDetail.style.top = `${Math.max(118, y - height * (right ? .24 : .42))}px`;
        homeDetail.style.maxHeight = '';
    }
}
function dismissDetail(restoreFocus = false) {
    if (!detailAnchor) return;
    detailAnchor.setAttribute('aria-expanded', 'false');
    if (restoreFocus) detailAnchor.focus({ preventScroll: true });
    detailAnchor = null;
    detailMin.reset();
    homeDetail.inert = true;
    closeWindow(homeDetail, () => {
        homeDetail.hidden = true;
        resizeWindow(true);
        schedule();
    });
}
function showDetail(control, key, value) {
    if (detailAnchor === control) {
        dismissDetail(true);
        return;
    }
    detailMin.reset();
    detailAnchor?.setAttribute('aria-expanded', 'false');
    detailAnchor = control;
    control.setAttribute('aria-expanded', 'true');
    detailTitle.textContent = key;
    $('home-detail-copy').textContent = value;
    homeDetail.hidden = homeDetail.inert = false;
    resizeWindow(true);
    schedule();
    openWindow(homeDetail, detailTitle);
    $('home-detail-close').focus({ preventScroll: true });
}
$('home-detail-close').addEventListener('click', () => dismissDetail(true));
addEventListener('click', (event) => {
    if (detailAnchor && !detailMin.minimized && event.target !== canvas &&
        !event.target.closest?.('.window-pill') && !homeDetail.contains(event.target) &&
        !detailAnchor.contains(event.target)) dismissDetail();
});

function home() {
    requestFigures();
    let updates = body.querySelector('.home-updates');
    if (!updates) {
        updates = element('div', { class: 'home-updates' });
        body.replaceChildren(element('dl', { class: 'home-bio' }, ...HOME
            .flatMap(([key, value]) => [element('dt', {}, key), element('dd', {}, value)])), updates);
    }
    const live = running(figures).map(([id, name, number]) => {
        const row = button('', (event) => openProject(id, event), { class: 'action' });
        row.append(element('b', {}, name), element('span', {}, number));
        return element('li', {}, row);
    });
    updates.replaceChildren(...(live.length ? [element('h3', { class: 'readout' }, `Live, ${asOfLabel(figures.generatedAt)}`), element('ul', { class: 'running' }, ...live)] : []));
    if (!ready) updates.append(message('Opening the gate…'));
    else if (assetError) updates.append(link('Open the Monitor ↗', '/monitor'));
}

// The first screen says what he makes until somebody taps him: then the Home window says it better.
const pitch = $('pitch');
function drawPitch() {
    drawStage();
    const show = tab === 'home' && !homeOpen && !free && !room && !computerMode && tourAt < 0
        && (says.hidden || !narrowView() || !says.classList.contains('is-high'));
    if (pitch.inert !== show) return;
    pitch.inert = !show;
    pitch.classList.toggle('is-away', !show);
    fitRoom();
}
function openProject(id, event) {
    index = Math.max(0, WORK_PROJECTS.findIndex((project) => project.id === id));
    if (tab === 'work') selectProject(index, true);
    else go('work', { event, focus: true, piece: true });
}

// The front room. The pieces take turns on the wall until somebody picks one; from then on the wall waits for them.
const rows5 = [...pitch.querySelectorAll('[data-project]')], onScreen = $('on-screen'), root = document.documentElement;
const holdFor = (id) => WORK_PROJECTS.find((piece) => piece.id === id).stay ?? 6, mouse = matchMedia('(hover: hover) and (pointer: fine)');
let stageAt = 0, auto = !reduce, shownAt = null, accentOf = '';
/** Put a piece on the wall. `from` is where on the wall it was touched, `picked` that a person chose it. */
function stagePiece(next, { from, picked = false } = {}) {
    // A piece whose row is hidden is skipped.
    const step = next < stageAt ? -1 : 1;
    for (let i = 0; i < ON_STAGE.length && !rows5[wrapIndex(next, ON_STAGE.length)].offsetParent; i++) next += step;
    stageAt = wrapIndex(next, ON_STAGE.length);
    if (picked) auto = false;
    shownAt = null;
    scene?.reel.show(ON_STAGE[stageAt], from);
    for (const row of rows5) {
        if (row.dataset.project === ON_STAGE[stageAt]) row.setAttribute('aria-current', 'true');
        else row.removeAttribute('aria-current');
    }
    pitch.classList.toggle('is-auto', auto);
    pitch.style.setProperty('--stay', `${holdFor(ON_STAGE[stageAt])}s`);
    schedule();
}
function drawStage() {
    const showing = scene?.reel.showing;
    if (!showing) return;
    if (accentOf !== showing) {
        accentOf = showing;
        root.style.setProperty('--light', ACCENT[showing]);
    }
    // Whose film it is changes with the cut.
    const films = tab === 'home' || tab === 'work' ? WORK_PROJECTS.find(({ id }) => id === showing)?.films : null;
    const name = films ? (films.filter(([at]) => scene.reel.second >= at).at(-1) ?? films[0])[1] : '';
    if (onScreen.textContent !== name) onScreen.textContent = name;
    if (tab !== 'home' || showing !== ON_STAGE[stageAt]) return;
    if (shownAt === null) {
        shownAt = time;
        pitch.classList.remove('is-counting');
        void pitch.offsetWidth;
        pitch.classList.add('is-counting');
        // The next one is in memory before its turn comes.
        const ahead = ON_STAGE[wrapIndex(stageAt + 1, ON_STAGE.length)];
        setTimeout(() => { if (tab === 'home') scene?.reel.fetch(ahead); }, 1800);
    }
    if (auto && !homeOpen && !free && tourAt < 0 && menu.hidden && !settings.open && time - shownAt > holdFor(showing)) stagePiece(stageAt + 1);
}
pitch.addEventListener('click', (event) => {
    const target = event.target.closest('a');
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const { project } = target.dataset;
    // The first tap puts it on the wall. A tap on the one that is up opens it.
    if (project) {
        const at = ON_STAGE.indexOf(project);
        if (at === stageAt && !auto) openProject(project, event);
        else stagePiece(at, { picked: true });
    } else if (target.hash === '#work') openProject(ON_STAGE[stageAt], event);
    else go(tabId(target.hash), { event, focus: true });
});

// One touch on the wall turns it to the next piece, from the panel that was touched.
const KNOCK = [[0, 164.8, 'triangle', .040, .05], [.03, 329.6, 'sine', .022, .09], [.11, 493.9, 'sine', .016, .14]];
function touchWall(event) {
    const spot = scene?.reel.hit(event.clientX, event.clientY);
    if (!spot || free) return false;
    chime.play(event, KNOCK);
    if (tab === 'work') { wallFrom = spot; selectProject(index + 1); }
    else stagePiece(stageAt + 1, { from: spot, picked: true });
    return true;
}

// Keys and a controller: left and right walk him, up and down change the wall.
const held = new Set();
let padWas = [], moveAt = 0;
const loose = (target) => !target || target === document.body || target === canvas || target === panel;
const stepping = () => Number(held.has('ArrowRight') || held.has('d')) - Number(held.has('ArrowLeft') || held.has('a'));
function dance(event) {
    const [id] = MOVES[moveAt++ % MOVES.length];
    chime.play(event, KNOCK);
    scene?.action(id, () => tab === 'home').catch(() => {});
}
addEventListener('keyup', (event) => {
    if (held.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key)) scene?.walk(stepping());
});
addEventListener('blur', () => { held.clear(); scene?.walk(0); });
/** The keys of the front room. True when the key was for it. */
function playKey(event) {
    if (tab !== 'home' || homeOpen || !scene || pitch.inert) return false;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key, inBar = tabBar.contains(event.target);
    if (!reduce && !inBar && ['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(key)) {
        if (!event.repeat) chime.rip(event);
        held.add(key);
        scene.walk(stepping());
    } else if (['ArrowUp', 'ArrowDown', 'w', 's'].includes(key)) {
        if (!event.repeat) stagePiece(stageAt + (['ArrowDown', 's'].includes(key) ? 1 : -1), { picked: true });
        const row = rows5[rows5.findIndex((node) => node.dataset.project === ON_STAGE[stageAt])];
        if (pitch.contains(document.activeElement)) row.focus({ preventScroll: true });
    } else if (key === 'Enter' && loose(event.target)) openProject(ON_STAGE[stageAt], event);
    else if (key === ' ' && loose(event.target) && !reduce) { if (!event.repeat) dance(event); }
    else return false;
    event.preventDefault();
    return true;
}
function playPad() {
    const pad = navigator.getGamepads?.().find((one) => one?.connected && one.mapping === 'standard');
    if (!pad) return;
    const now = pad.buttons.map(({ pressed }) => pressed), hit = (i) => now[i] && !padWas[i];
    const tilt = Math.abs(pad.axes[0]) > .28 ? pad.axes[0] : Number(now[15]) - Number(now[14]);
    if (!padWas.length) $('keys').replaceChildren(...[['Stick', 'walk'], ['D-pad', 'change the wall'], ['A', 'open'], ['Y', 'move']]
        .map(([key, does]) => element('span', {}, element('kbd', {}, key), ` ${does}`)));
    if (tab === 'home') {
        if (!held.size) scene.walk(tilt);
        if (hit(12)) stagePiece(stageAt - 1, { picked: true });
        if (hit(13)) stagePiece(stageAt + 1, { picked: true });
        if (hit(0)) openProject(ON_STAGE[stageAt]);
        if (hit(3)) dance();
    } else {
        if (tab === 'work' && hit(14)) selectProject(index - 1);
        if (tab === 'work' && hit(15)) selectProject(index + 1);
        if (hit(1)) go('home');
    }
    for (const [i, by] of [[4, -1], [5, 1]]) if (hit(i)) go(TABS[wrapIndex(Math.max(0, TABS.findIndex(([id]) => id === tab)) + by, TABS.length)][0]);
    padWas = now;
}

function startTickers(nodes) {
    if (reduce || document.hidden || lowEffects) return;
    for (const ticker of tickers) ticker.node.textContent = ticker.label;
    tickers = [...nodes].flatMap((node) => {
        const label = node.textContent;
        const match = label.match(/^(\d+)([mhd] ago)?$/);
        if (!match) return [];
        if (!node.hasAttribute('aria-hidden')) node.setAttribute('aria-label', label);
        return [{ node, label, value: Number(match[1]), suffix: match[2] ?? '', digits: match[1].length }];
    });
    tickerAt = time;
}
function tickNumbers() {
    if (tickerAt === null) return;
    const progress = Math.min(1, (time - tickerAt) / .36);
    const finished = progress >= 1 || lowEffects;
    for (const { node, label, value, suffix, digits } of tickers) {
        const next = finished ? label : String(Math.round(value * (1 - (1 - progress) ** 3))).padStart(digits, '0') + suffix;
        if (node.textContent !== next) node.textContent = next;
    }
    if (finished) {
        tickerAt = null;
        tickers = [];
    }
}

const castLabelBox = $('crew-names');
const castLabels = CREW_CAST.map(({ name }) => element('span', {}, name));
castLabelBox.append(...castLabels);
let figuresTask, crewIndex = -1, crewActor = -1, reelPlaying = false, reelTimer;
function requestFigures() {
    if (!figuresTask) figuresTask = json('/data/figures.json').then((data) => {
        figures = data;
        for (const [id, number] of Object.entries(proof(figures))) pitch.querySelector(`[data-proof="${id}"]`).textContent = number;
        if (tab === 'home') home();
        // Only the words change: the picture may be playing.
        if (tab === 'work') body.querySelector('.project-copy')?.replaceWith(projectCopy(WORK_PROJECTS[index]));
    });
}
function projectCopy(project) {
    const [what, ...facts] = project.detail(figures);
    const links = (project.links ?? [project.link]).map(({ href, text, art }) => {
        const to = link(`${text} ↗`, href);
        if (art) {
            to.classList.add('has-shot');
            to.prepend(element('img', { src: art, alt: '', width: 320, height: 180, decoding: 'async' }));
        }
        return to;
    });
    // A phone has no row of pictures under the piece, so the way back to all of them sits beside the button.
    const all = button('', showAll, { class: 'action only-phone' });
    all.append(element('i', { class: 'grid-mark', 'aria-hidden': 'true' }), 'All', element('span', {}, `\u00a0${COUNT}`));
    return element('div', { class: 'project-copy' },
        element('header', { class: 'project-head' }, element('p', { class: 'readout' }, project.label ?? project.type), element('h3', {}, project.title)),
        element('p', { class: 'project-what' }, what),
        ...facts.map((line, i) => element('p', { class: i ? 'project-fact' : 'project-fact is-lead' }, line)), actions(...links, all));
}
let rosterTask;
/** The client sites that answered this morning, each one a link. */
function projectRoster({ roster }) {
    if (!roster) return [];
    const list = element('p', { class: 'roster' });
    (rosterTask ??= json(roster)).then((data) => {
        list.replaceChildren(...(data?.sites ?? []).map(({ name, url }) => element('a', { href: url }, name)));
        schedule();
    });
    return [list];
}
function projectCredits(project) {
    if (!project.commissioned) return [];
    // On a phone or a short screen the list opens from one row, so its heading is never half a line at the edge of the window.
    const folded = narrowView() || innerHeight < 880;
    const drawn = (art) => element('img', { class: 'credit-art', src: art, alt: '', width: 208, height: 208, decoding: 'async' });
    const list = element('ul', { class: 'credits' }, ...project.commissioned.map(([piece, artist, { href, art } = {}]) =>
        element('li', art ? { class: 'has-art' } : {}, ...(art ? [drawn(art)] : []),
            element('p', {}, href ? element('a', { href }, `${piece} ↗`) : piece), element('small', {}, folded ? `Art by ${artist}` : artist))));
    if (folded) return [element('details', { class: 'project-credits' }, element('summary', { class: 'action' },
        ...project.commissioned.flatMap(([, , { art } = {}]) => (art ? [drawn(art)] : [])), 'Art I commissioned for the game'), list)];
    return [element('section', { class: 'project-credits', 'aria-labelledby': 'credits-title' },
        element('h4', { class: 'readout', id: 'credits-title' }, 'Commissioned for the game', element('span', {}, 'Art by')), list)];
}
const GLYPH = { play: 'M8 5.4v13.2L18.6 12z', pause: 'M7 5.4h3.7v13.2H7zm6.3 0H17v13.2h-3.7z' };
function glyph(name) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', GLYPH[name]);
    svg.append(path);
    return svg;
}
const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][WORK_PROJECTS.length] ?? WORK_PROJECTS.length;
/** Every piece with its picture and its name. A row under the window on a computer, the first thing in it on a phone. */
function picks(kind) {
    return element('ul', { class: `picks ${kind}`, 'aria-label': 'Every piece' }, ...WORK_PROJECTS.map((project, i) => {
        const pick = button('', () => selectProject(i, true), { class: 'pick', 'data-piece': i });
        pick.append(element('img', { src: project.thumb, alt: '', width: 400, height: 250, decoding: 'async' }), element('span', {}, project.short ?? project.title));
        return element('li', {}, pick);
    }));
}
let overview = false, strip, wallFrom = null;
/** Tell the room where the picture goes. The page decides the place, and the wall is hung on it. */
function hangWall() {
    if (tab !== 'work' || !scene) return;
    const slot = body.querySelector('.project-screen');
    if (!slot || !windowTo) { scene.frame(null); return; }
    let left = windowTo[0] - windowTo[2] / 2, top = windowTo[1] - windowTo[3] / 2;
    for (let node = slot; node && node !== panel; node = node.offsetParent) { left += node.offsetLeft; top += node.offsetTop; }
    scene.frame({ left, top: top - scroll.scrollTop, width: slot.offsetWidth, height: slot.offsetHeight });
}
const dropPager = () => { panel.querySelector('.project-nav')?.remove(); strip?.remove(); };
function showAll() {
    overview = true;
    reelPlaying = false;
    window.clearTimeout(reelTimer);
    work();
    scroll.scrollTop = 0;
    panel.focus({ preventScroll: true });
}
function work() {
    if (overview && narrowView()) {
        dropPager();
        const all = picks('is-grid');
        // The last place in the grid is the way to the rest.
        all.append(element('li', { class: 'pick-more' }, link('Everything else, on the Monitor ↗', '/monitor')));
        body.replaceChildren(all);
        hangWall();
        schedule();
        return;
    }
    const project = WORK_PROJECTS[index];
    requestFigures();
    // The redraw is for reduced motion, where nothing else asks for a frame once the model is in.
    scene?.feature(project.id, project.beside).then(schedule).catch((error) => console.warn('What stands beside the work did not load', error));
    scene?.reel.show(project.id, wallFrom);
    wallFrom = null;
    if (ON_STAGE.includes(project.id)) stageAt = ON_STAGE.indexOf(project.id);
    scene?.reel.fetch(WORK_PROJECTS[wrapIndex(index + 1, WORK_PROJECTS.length)].id);
    window.clearTimeout(reelTimer);
    const details = projectCopy(project);
    if (reelPlaying) reelTimer = window.setTimeout(() => selectProject(index + 1, false, true), 8000);
    const prev = button('←', () => selectProject(index - 1, true), { 'aria-label': 'Previous project' });
    const next = button('→', () => selectProject(index + 1, true), { 'aria-label': 'Next project' });
    const play = button(reelPlaying ? 'Pause' : 'Play', () => {
        reelPlaying = !reelPlaying;
        work();
        panel.querySelector('[data-play]').focus({ preventScroll: true });
    }, { class: 'action project-play', 'aria-label': reelPlaying ? 'Pause project reel' : 'Play project reel', title: reelPlaying ? 'Pause' : 'Play all', 'data-play': '' });
    play.replaceChildren(glyph(reelPlaying ? 'pause' : 'play'));
    // The pager sits in the title bar: it stays put while the words scroll, and the picture gets its room.
    // Play runs through every piece, so it stands with the arrows and never on a picture.
    const pager = element('div', { class: 'project-nav' }, prev, element('output', {}, `${number(index)} / ${WORK_PROJECTS.length}`), next, play);
    dropPager();
    $('window-title').after(pager);
    if (!narrowView()) {
        strip ??= picks('is-strip system-row');
        for (const pick of strip.querySelectorAll('.pick')) {
            if (Number(pick.dataset.piece) === index) pick.setAttribute('aria-current', 'true');
            else pick.removeAttribute('aria-current');
        }
        panel.append(strip);
    }
    body.replaceChildren(
        element('article', { class: 'project', 'aria-live': reelPlaying ? 'off' : 'polite' },
            element('div', { class: 'project-screen', role: 'img', 'aria-label': `${project.title}, playing on the wall` }), element('div', { class: 'project-words' }, details, ...projectCredits(project), ...projectRoster(project))),
    );
    hangWall();
    schedule();
}
function selectProject(target, focus = false, preserveFocus = false) {
    const before = document.activeElement;
    const label = before?.getAttribute('aria-label');
    const keep = preserveFocus && panel.contains(before) && before !== panel;
    index = wrapIndex(target, WORK_PROJECTS.length);
    overview = false;
    if (tourAt < 0 && !reelPlaying) memory.left('project', WORK_PROJECTS[index].id);
    work();
    scroll.scrollTop = 0;
    if (focus || keep) {
        const control = label && [...panel.querySelectorAll('button')].find((node) => node.getAttribute('aria-label') === label);
        // The row of pictures is never redrawn, so whoever is on it stays on it.
        (control || (strip?.contains(before) ? before : panel)).focus({ preventScroll: true });
    }
}
function showCrew() {
    const controls = [];
    function group(title, entries) {
        const tiles = entries.map(({ name, job, actor }, i) => {
            const index = controls.length + i;
            const tile = button('', () => {
                crewIndex = index;
                crewActor = actor;
                controls.forEach((node, j) => node.setAttribute('aria-pressed', String(index === j)));
                castLabels.forEach((node, j) => node.classList.toggle('is-selected', actor === j));
                scene?.focusCrew(actor);
            }, { class: 'action system-row', 'aria-pressed': String(index === crewIndex) });
            tile.replaceChildren(element('strong', {}, name), ...(job ? [element('span', {}, job)] : []));
            return tile;
        });
        controls.push(...tiles);
        return element('section', { class: 'crew-group', 'aria-label': title },
            entries === CREW_ROLES ? element('p', { class: 'crew-lead' }, CREW_LEAD) : element('h3', {}, title),
            element('div', { class: entries === CREW_ROLES ? 'crew-cards' : 'crew-cards stage-cards' }, ...tiles));
    }
    const roster = element('div', { class: 'crew-roster' },
        group('Working roles', CREW_ROLES), group('On stage', CREW_CAST.map((member, actor) => ({ ...member, actor }))));
    roster.addEventListener('keydown', (event) => {
        const current = controls.indexOf(event.target);
        if (current < 0 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        controls[wrapIndex(current + (event.key === 'ArrowRight' ? 1 : -1), controls.length)].focus();
    });
    body.replaceChildren(roster);
    if (crewActor >= 0) scene?.focusCrew(crewActor);
}

function choiceButtons(choices, run, selected = '', command = '') {
    const row = actions(...choices.map(([id, title]) => button(title, async (event) => {
        const control = event.currentTarget;
        const version = ++actionVersion;
        const inContext = () => version === actionVersion && control.isConnected;
        control.removeAttribute('aria-invalid');
        try {
            await run(id, inContext);
            if (inContext()) {
                row.parentElement.querySelector('.action-error')?.remove();
                if (id !== command) {
                    row.querySelectorAll('[aria-pressed]').forEach((node) => node.setAttribute('aria-pressed', String(node === control)));
                }
            }
        } catch (error) {
            console.warn('Gate action could not load', error);
            if (inContext()) {
                control.setAttribute('aria-invalid', 'true');
                row.parentElement.querySelector('.action-error')?.remove();
                const notice = message('Could not load. Try again.');
                notice.className = 'action-error';
                row.after(notice);
            }
        }
    }, id === command ? {} : { 'aria-pressed': String(id === selected) })));
    return row;
}

const channelArt = {
    email: 'M3.5 5.5h17v13h-17zM4 6l8 7 8-7',
    book: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2-2v4m10-4v4M3 10h18m-12 5 2 2 4-4',
    whatsapp: 'M5 17 3.5 21l4.3-1.1A9 9 0 1 0 5 17Zm4-8c1.3 3 2.4 4.1 5.4 5.5l1.4-1.3 1.3.9c.6.5-1.1 2.1-2.2 1.9-3.6-.5-6.7-3.6-7.3-7.1-.2-1.1 1.3-2.7 1.8-2l.9 1.3L9 9Z',
    resume: 'M6 3h8l4 4v14H6V3Zm8 0v5h4M9 12h6m-6 4h6',
    github: 'M8 20H5a2 2 0 0 1-2-2v-1m13 4v-3.5c0-1.2-.5-1.9-1-2.4 3-.4 5-1.7 5-5a4.5 4.5 0 0 0-1.1-3c.2-.9.1-2.1-.2-3.1-1.5 0-2.6.7-3.3 1.1a12 12 0 0 0-6.8 0C7.9 4.7 6.8 4 5.3 4 5 5 4.9 6.2 5.1 7.1A4.5 4.5 0 0 0 4 10.1c0 3.3 2 4.6 5 5-.6.5-1 1.3-1 2.4V21',
    studio: 'm12 3 2.6 5.6 6.1.8-4.5 4.4 1.2 6.2L12 17l-5.4 3 1.2-6.2-4.5-4.4 6.1-.8L12 3Z',
};
function channelIcon(icon) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    for (const [key, value] of Object.entries({
        viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.65',
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
    })) svg.setAttribute(key, value);
    path.setAttribute('d', channelArt[icon]);
    svg.append(path);
    return element('span', { class: 'comm-icon', 'aria-hidden': 'true' }, svg);
}
function channel(text, href, icon) {
    const node = link(text, href);
    node.classList.add('comm-tile', 'system-row');
    node.prepend(channelIcon(icon));
    return node;
}

// Contact asks for a time over WhatsApp; the live calendar stays one tap away at /book.
function showContact() {
    if (contact.childElementCount) return;
    let when = null;
    const request = element('a', {
        class: 'action comm-request', 'data-wa': 'request-time', target: '_blank', rel: 'noopener',
    }, channelIcon('whatsapp'), 'Request a time on WhatsApp');
    const preview = element('p', { class: 'comm-preview', 'aria-live': 'polite' });
    const draft = () => {
        request.href = requestHref(when);
        preview.replaceChildren(element('b', {}, 'Your message'), requestMessage(when).trimEnd() + (when === 'other' ? ' …' : ''));
        if (!reduce && !lowEffects) preview.animate?.([{ opacity: .25 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' });
    };
    const times = CALL_TIMES.map(({ id, label, hours }) => {
        const chip = button('', () => {
            when = when === id ? null : id;
            for (const [i, node] of times.entries()) node.setAttribute('aria-pressed', String(CALL_TIMES[i].id === when));
            draft();
        }, { class: 'action comm-time', 'aria-pressed': 'false' });
        chip.append(element('b', {}, label), element('small', {}, hours));
        return chip;
    });
    // Some in-app browsers drop the WhatsApp hand-off without an error, so the name is always on screen too.
    const fallback = element('p', { class: 'comm-fallback' }, `No WhatsApp window? Search @${WA_USERNAME}, or write to `, element('a', { href: `mailto:${EMAIL}` }, EMAIL), '.');
    contact.append(element('section', { class: 'comm-channel', 'aria-labelledby': 'comm-title' },
        element('h3', { id: 'comm-title', class: 'sr-only' }, 'Talk to James'),
        element('p', {}, 'A free 15-minute call: a role, a collaboration or an AI build. Toronto time.'),
        element('div', { class: 'comm-times', role: 'group', 'aria-label': 'When suits you, Toronto time' }, ...times),
        request,
        element('div', { class: 'comm-direct' },
            element('a', { class: 'action', href: '/book' }, channelIcon('book'), 'Open calendar'),
            element('a', { class: 'action', href: `mailto:${EMAIL}` }, channelIcon('email'), 'Email')),
        element('div', { class: 'comm-tiles', role: 'group', 'aria-label': 'Other ways to reach James' },
            channel('Résumé', '/cv', 'resume'),
            channel('GitHub', 'https://github.com/DareDev256', 'github'),
            channel('S-Tier', 'https://stiersolutions.ca', 'studio')),
        preview, fallback));
    draft();
}

function enterRoof() {
    if (room) return;
    roomReady = false;
    lastFrame = 0;
    scene?.resetTiming();
    room = element('iframe', { title: 'Passion’s rooftop', src: `${ROOF}/?room=1#world`, allow: 'autoplay; encrypted-media; fullscreen' });
    const tools = element('div', { class: 'roof-tools' }, button('‹ Studio · Esc', () => go('home')));
    roof.replaceChildren(room, tools);
    roof.hidden = false;
    panel.inert = true;
    tools.firstElementChild.focus();
}
function leaveRoof() {
    if (!room) return;
    room.contentWindow?.postMessage({ room: 'rest' }, ROOF);
    roof.replaceChildren();
    roof.hidden = true;
    panel.inert = free;
    room = null;
    schedule();
}
addEventListener('message', (event) => {
    if (!room || event.origin !== ROOF || event.source !== room.contentWindow) return;
    if (event.data?.her === 'ready' && !roomReady) {
        roomReady = true;
        room.contentWindow.postMessage({ room: 'enter' }, ROOF);
    }
    if (event.data?.her === 'home') go('home');
});

function enterComputer(event) {
    if (!prepared || computerMode || tab !== 'computer') return;
    computerAnchor = event.currentTarget === canvas ? body.querySelector('#computer-enter') : event.currentTarget;
    computerMode = 'entering';
    document.body.classList.add('computer-diving');
    hush();
    panel.inert = true;
    scene.dive(true);
    schedule();
}

// Straight to the computer with something already running on it.
function playHere(id) {
    osWants = id;
    if (tab === 'computer' && prepared) enterComputer({ currentTarget: canvas });
    else go('computer');
}

function mountComputer() {
    computerMode = 'inside';
    computerView.hidden = computerDesk.hidden = computerView.inert = false;
    document.body.classList.add('computer-live');
    placeComputer();
    computerBack.focus({ preventScroll: true });
    const iframe = element('iframe', { src: osWants ? `/os?play=${osWants}` : '/os', title: 'James OS' });
    osWants = null;
    osFrame = iframe;
    const fallback = () => {
        if (osFrame === iframe) location.assign('/os');
    };
    osTimeout = setTimeout(fallback, 4000);
    iframe.addEventListener('error', fallback, { once: true });
    iframe.addEventListener('load', () => {
        if (osFrame !== iframe) return;
        try {
            const child = iframe.contentWindow;
            if (!/^\/os\/?$/.test(child.location.pathname) || !child.document.getElementById('desktop')) {
                fallback();
                return;
            }
            clearTimeout(osTimeout);
            scene.light(true);
            schedule();
            import('./os-guide.js').then(({ makeOsGuide }) => {
                if (osFrame !== iframe || iframe.contentWindow.document !== child.document) return;
                dropGuide();
                osGuide = makeOsGuide({ iframe, hush, button, reduce, quiet: innerHeight < 500,
                    // He always talks from his own side of the monitor, clear of the pop-ups in James OS.
                    say: (line, controls, hold) => {
                        if (!narrowView()) scene.rogue.hold([.935, .40]);
                        say(line, controls, { hold, spot: [.935, .40], side: 'left' });
                    },
                    playing: (id) => {
                        osPlaying = !!id;
                        if (id) memory.left('game', id);
                        // Off the glass, down by the desk, where he can still watch.
                        scene.rogue.hold(narrowView() || !id ? null : [.93, .9]);
                        schedule();
                    },
                    fly: (x, y, options) => { scene.rogue.visit(x, y, options); schedule(); },
                    point: (x, y) => scene.point(x, y) });
            });
            child.addEventListener('pagehide', dropGuide);
            // Its own way out leads to this room, so step back into it instead of loading the site in the screen.
            child.document.querySelector('.top-bar-exit')?.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopImmediatePropagation();
                leaveComputer();
            }, { capture: true });
            child.addEventListener('keydown', (event) => {
                // Escape closes a running game before it leaves the computer.
                if (event.key !== 'Escape' || osPlaying) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                leaveComputer();
            }, { capture: true });
        } catch {
            fallback();
        }
    });
    computerScreen.append(iframe);
}

function dropGuide() {
    osGuide?.stop();
    osGuide = null;
    // He steps aside for a game. Leaving in the middle of one brings him back.
    if (osPlaying) scene.rogue.hold(null);
    osPlaying = false;
}

function leaveComputer() {
    if (!computerMode || computerMode === 'leaving') return;
    clearTimeout(osTimeout);
    // Inert alone leaves the keyboard inside the page that is closing.
    osFrame?.blur();
    window.focus();
    osFrame = null;
    dropGuide();
    hush();
    scene.point(null);
    computerMode = 'leaving';
    computerView.inert = computerDesk.hidden = true;
    scene.light(false);
    scene.dive(false);
    schedule();
}

// The live page sits behind the canvas, exactly under the hole in the monitor.
function placeComputer() {
    const box = scene.glassBox();
    for (const side of ['left', 'top', 'width', 'height']) computerView.style[side] = `${box[side]}px`;
    const at = scene.rogue.marker();
    rogueTap.hidden = !at;
    if (!at) return;
    rogueTap.style.left = `${at.x.toFixed(1)}px`;
    rogueTap.style.top = `${at.y.toFixed(1)}px`;
}

function finishComputer() {
    computerMode = null;
    computerScreen.replaceChildren();
    computerView.hidden = true;
    document.body.classList.remove('computer-diving', 'computer-live');
    showPanel(true);
    drawWindow(0);
    if (tab === 'computer' && !panel.inert) computerAnchor?.focus({ preventScroll: true });
    computerAnchor = null;
}
computerBack.addEventListener('click', leaveComputer);
rogueTap.addEventListener('click', (event) => {
    scene.rogue.poke();
    chime.chirp(event);
    osGuide?.poke();
    schedule();
});

function render() {
    const tabIndex = TABS.findIndex(([id]) => id === tab);
    const label = TABS[tabIndex]?.[1] ?? SETTINGS_SCENES.find(([id]) => id === tab)?.[1] ?? 'Passion';
    document.body.dataset.tab = tab;

    panel.setAttribute('aria-labelledby', tabIndex < 0 ? 'window-title' : `tab-${tab}`);
    $('window-kicker').textContent = tabIndex < 0 ? 'Character file' : `${number(tabIndex)} / ${label}`;
    $('window-title').textContent = tab === 'home' ? 'James' : label;
    $('tour').hidden = tab !== 'home' || tourAt >= 0;
    contact.hidden = tab !== 'contact';
    body.hidden = tab === 'contact';
    for (const [id, node] of tabButtons) {
        node.setAttribute('aria-selected', String(id === tab));
        node.tabIndex = id === tab || (tabIndex < 0 && id === 'home') ? 0 : -1;
    }
    if (tab !== 'work') dropPager();
    if (tab === 'home') home();
    if (tab === 'work') work();
    if (tab === 'crew') showCrew();
    if (tab === 'computer') {
        const [os, monitor] = COMPUTER;
        const preview = ({ title, art }) => [
            element('img', { src: art, alt: '', decoding: 'async' }),
            element('span', {}, title, element('i', { 'aria-hidden': 'true' }, '↗')),
        ];
        const disabled = prepared ? {} : { disabled: '' };
        const screen = button('', enterComputer, { class: 'computer-entry', ...disabled });
        screen.append(...preview(os));
        body.replaceChildren(element('div', { class: 'computer-entries' }, screen,
            element('a', { class: 'computer-entry', href: monitor.href }, ...preview(monitor))),
        actions(button('Enter', enterComputer, { id: 'computer-enter', ...disabled }), button('Play his games', () => playHere('arcade'), disabled)));
    }
    if (tab === 'style') body.replaceChildren(choiceButtons(STYLE, (id, valid) => scene?.action(id, valid), 'j4'));
    if (tab === 'moves') body.replaceChildren(choiceButtons(MOVES, (id, valid) => scene?.action(id, valid)));
    if (tab === 'contact') showContact();
    if (tab === 'photo') body.replaceChildren(element('p', { class: 'photo-lead' }, 'A photo shoot. Pick an angle and save it.'), prepared
        ? choiceButtons([...PHOTO_SHOTS, ['save', 'Save photo']], async (id) => {
            if (id !== 'save') return scene.shot(id);
            const requestedAt = revision;
            const { savePhoto } = await import('./sets.js');
            if (requestedAt !== revision) return;
            photoSave = savePhoto;
            schedule();
        }, 'main', 'save')
        : message('Opening the shoot…'));
    if (tab === 'on-set') {
        body.replaceChildren(element('p', {}, THRONE.what), element('p', {}, THRONE.call));
        if (prepared) loadInspiration();
        else body.append(message('Opening the throne…'));
    } else {
        inspiration.hidden = true;
    }
    if (tab === 'build') {
        $('window-title').textContent = 'pi.exe · PROTO 01';
        body.replaceChildren(element('p', { class: 'build-label' }, 'IN THE WORKS'),
            element('p', {}, 'A new body for pi.exe, being prototyped.'));
        const feed = activity();
        if (feed) body.append(feed);
        if (!prepared) body.append(message('Opening the build bay…'));
    }
    drawTour();
}

// Rogue gives the tour. At each stop he darts to the thing he is talking about, then holds beside
// his speech bubble. It plays itself; a visitor can pause, step back or forward, or leave.
const TOUR = rogueTour(WORK_PROJECTS);
const says = $('rogue-says'), saysText = $('rogue-text'), saysActions = $('rogue-actions');
let saysTimer = 0, sayTyping = 0, visitTimer = 0, pointing = [], pokes = 0;
const narrowView = () => innerWidth <= 760 || innerWidth / innerHeight < .8;
function say(line, controls, { spot = null, side = 'left', hold = 0, label = 'Rogue', high = false, small = false } = {}) {
    clearTimeout(saysTimer);
    clearInterval(sayTyping);
    $('rogue-name').textContent = label;
    // Screen readers get the whole line at once; the typed copy is for the eye.
    $('rogue-line').textContent = line;
    if (reduce) saysText.textContent = line;
    else {
        let at = 0;
        saysText.textContent = '';
        sayTyping = setInterval(() => {
            at = Math.min(line.length, at + 2);
            saysText.textContent = line.slice(0, at);
            if (at === line.length) clearInterval(sayTyping);
        }, 24);
    }
    saysActions.replaceChildren(...controls);
    const wasHidden = says.hidden || windowClosing(says);
    says.hidden = says.inert = false;
    says.dataset.side = side;
    says.classList.toggle('is-high', high);
    says.classList.toggle('is-small', small);
    // The longest state decides the size, so the bubble never grows while he is typing.
    $('rogue-ghost').textContent = line;
    const at = spot ? { x: spot[0] * innerWidth, y: spot[1] * innerHeight, r: innerHeight * .055 } : small ? scene?.rogue.perch() : scene?.rogue.marker();
    if (small && at) {
        says.style.left = `${Math.round(Math.min(at.x + at.r + 12, innerWidth - says.offsetWidth - 12))}px`;
        // The buttons stay level with him; the line goes above them, clear of the hood below and of the name above.
        says.style.top = `${Math.round(Math.max(96 + headerRoom(), at.y + 22 - says.offsetHeight))}px`;
    } else if (narrowView() || !at) says.style.left = says.style.top = '';
    else {
        const { offsetWidth: w, offsetHeight: h } = says, gap = at.r + 22;
        if (!spot) side = at.x - gap - w > 16 ? 'left' : at.x + gap + w < innerWidth - 16 ? 'right' : 'below';
        const x = side === 'left' ? at.x - gap - w : side === 'right' ? at.x + gap : at.x - w / 2;
        const y = side === 'below' ? at.y + gap + 8 : side === 'above' ? at.y - gap - h : at.y - h * .5;
        says.style.left = `${Math.round(Math.min(innerWidth - w - 16, Math.max(16, x)))}px`;
        says.style.top = `${Math.round(Math.min(tabBar.getBoundingClientRect().top - h - 12, Math.max(136, y)))}px`;
    }
    if (wasHidden) openWindow(says);
    if (hold) saysTimer = setTimeout(hush, hold);
}
function hush() {
    clearTimeout(saysTimer);
    clearInterval(sayTyping);
    if (says.hidden || windowClosing(says)) return;
    says.inert = true;
    if (tourAt < 0) { scene?.rogue.hold(null); scene?.rogue.call(false); }
    closeWindow(says, () => { says.hidden = true; });
}
// Off the tour he only has one good place to talk from while James is standing: up by the hood.
const PERCH = [.47, .24], PHONE_PERCH = [.2, .45];
// With the first screen up there is an empty corner under its buttons, and from there he never covers the wall.
function corner() {
    const box = pitch.getBoundingClientRect(), foot = $('keys').offsetHeight ? $('keys').getBoundingClientRect().top : dockTop;
    return foot - box.bottom > 146 ? [(box.left + 28) / innerWidth, (box.bottom + foot + 6) / 2 / innerHeight] : PERCH;
}
function chat(line, controls, hold, small = false) {
    const standing = ['home', 'contact', 'style', 'moves'].includes(tab);
    const narrow = narrowView();
    // While the first screen is up on a phone he speaks from the bottom edge: the sentence and the pictures stay in view.
    const under = narrow && tab === 'home' && !small && !pitch.classList.contains('is-away');
    const spot = standing && !small && !under && !(narrow && tab !== 'home') ? (narrow ? PHONE_PERCH : tab === 'home' && !pitch.classList.contains('is-away') ? corner() : PERCH) : null;
    scene.rogue.call(true);
    if (spot) scene.rogue.hold(spot);
    say(line, controls, { spot, side: 'right', hold, small, high: tab === 'home' && !small && !under });
}
// Where he hovers when something on the page has his attention: beside it, never on top of it.
function visit(node, options) {
    const box = node.getBoundingClientRect(), away = innerHeight * (narrowView() ? .034 : .048);
    const frame = node.closest('.gate-window, dialog')?.getBoundingClientRect();
    let x = box.left - away, y = box.top + box.height / 2;
    if (node.closest('#tabs')) { x = box.left + box.width / 2; y = tabBar.getBoundingClientRect().top - away * 1.15; }
    else if (node.closest('#cf')) {
        // On the first screen the sentence starts right under these buttons, so he waits beside the row instead.
        // On a phone there is no room beside it either, and he stays where he is.
        const row = node.closest('.cf-tools')?.getBoundingClientRect();
        if (row && tab === 'home' && !pitch.classList.contains('is-away')) {
            if (narrowView()) return;
            x = row.left - away * 1.5; y = row.bottom;
        }
        else { x = box.left + box.width / 2; y = box.bottom + away * 1.4; }
    }
    else if (frame && narrowView()) {
        // No room beside a full-width window, so he perches on its edge.
        x = box.left + box.width * .5;
        y = frame.top > innerHeight * .3 ? frame.top - away * 1.1 : frame.bottom + away * 1.1;
    } else if (frame) x = frame.left - away * 1.45;
    scene?.rogue.visit(Math.min(innerWidth - away, Math.max(away, x)), y, options);
    schedule();
}
const greetable = () => !!scene && tab === 'home' && tourAt < 0 && !homeOpen && !free && !settings.open && says.hidden && !held.size;
function offerTour() {
    if (!greetable()) return;
    // On a phone the words on the first screen matter more than his: one short line over the two buttons.
    chat(narrowView() ? ROGUE_LINES.ask : ROGUE_LINES.hello, [button('Show me around', () => tour(0)), button('I’m good', () => { remember(); hush(); })], 16000, narrowView());
}
function welcomeBack() {
    if (!greetable()) return;
    const { line, label, to: [kind, id] } = greeting(memory.back);
    chat(line, [button(label, (event) => {
        hush();
        if (kind === 'tour') tour(0);
        else if (kind === 'game') playHere(id);
        else if (kind === 'project') openProject(id, event);
        else go(id, { event, focus: true });
    }), button('Just looking', hush)], 16000);
}
const remember = () => { try { localStorage.setItem('gate-rogue', '1'); } catch { /* Storage can be unavailable. */ } };
function pokeRogue(event) {
    scene.rogue.poke();
    chime.chirp(event);
    if (tourAt < 0) chat(ROGUE_LINES.pokes[pokes++ % ROGUE_LINES.pokes.length], [button('Show me around', () => tour(0)), button('Play something', () => { hush(); playHere('arcade'); })], 7000);
    schedule();
}
const REACTS = 'button, a[href], [role=tab]';
addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse' || tourAt >= 0 || tab === 'crew') return;
    const node = event.target.closest?.(REACTS);
    if (!node || says.contains(node)) return;
    clearTimeout(visitTimer);
    // A short wait, so a mouse passing over a button does not send him off.
    visitTimer = setTimeout(() => { if (node.isConnected) visit(node, { hold: 2.2 }); }, 110);
}, { passive: true });
addEventListener('pointerdown', (event) => {
    if (tourAt >= 0 || tab === 'crew' || says.contains(event.target)) return;
    const node = event.target.closest?.(REACTS);
    if (node) visit(node, { hold: 1.2, circle: .05 });
    else if (event.target === canvas && !scene?.rogue.hit(event.clientX, event.clientY)) scene?.rogue.visit(event.clientX, event.clientY, { hold: 1.5, circle: .07 });
}, { passive: true });

function armTour(ms) {
    clearTimeout(tourTimer);
    if (tourPaused || tourAt < 0) return;
    tourTimer = setTimeout(() => (tourAt < TOUR.length - 1 ? tour(tourAt + 1) : endTour()), ms);
}
function tourControls() {
    const last = tourAt === TOUR.length - 1;
    return [...(tourAt ? [button('Back', () => tour(tourAt - 1))] : []),
        button(tourPaused ? 'Play' : 'Pause', () => { tourPaused = !tourPaused; armTour(2500); saysActions.replaceChildren(...tourControls()); saysActions.children[tourAt ? 1 : 0].focus(); }),
        last ? button('Done', endTour) : button('Next', () => tour(tourAt + 1), { class: 'action is-next' }),
        ...(last ? [] : [button('Exit', endTour, { 'aria-label': 'Exit tour' })])];
}
function drawTour() {
    $('tour').setAttribute('aria-pressed', String(tourAt >= 0));
    $('tour').hidden = tab !== 'home' || tourAt >= 0;
}
// Not hidden, and not scrolled out of its window.
function inSight(node) {
    const box = node.getBoundingClientRect(), frame = node.closest('.gate-window')?.getBoundingClientRect();
    const middle = box.top + box.height / 2;
    return box.width > 0 && (!frame || (middle > frame.top && middle < frame.bottom));
}
function showStop() {
    const { phone, ...stop } = TOUR[tourAt];
    const { line, spot: place, side, point } = narrowView() ? { ...stop, ...phone } : stop;
    scene?.rogue.hold(place);
    say(line, tourControls(), { spot: place, side, label: `Rogue · ${tourAt + 1} of ${TOUR.length}` });
    pointing.forEach(clearTimeout);
    const nodes = point ? [...document.querySelectorAll(point)].filter(inSight) : [];
    // One thing gets a close look. A row of things gets flown along, one after another.
    pointing = nodes.slice(0, 6).map((node, i) => {
        return setTimeout(() => { if (tourAt >= 0 && node.isConnected) visit(node, { hold: nodes.length > 1 ? .75 : 1.9, strong: false, circle: nodes.length > 1 ? 0 : .05 }); }, 1500 + i * 520);
    });
}
function tour(stop) {
    remember();
    tourAt = stop;
    const { tab: id, project } = TOUR[tourAt];
    if (project !== undefined) {
        if (tab === 'work') selectProject(project);
        else index = project;
    }
    scene?.cinema(true);
    scene?.rogue.call(true);
    armTour(3400 + TOUR[tourAt].line.length * 48);
    // He shows the room, so the Home window is out of the way while he is in it.
    if (id === 'home' && homeOpen) { homeOpen = false; if (tab === 'home') showPanel(); }
    if (id === tab) { drawTour(); showStop(); }
    else go(id, { touring: true });
    saysActions.querySelector('.is-next')?.focus({ preventScroll: true });
}
function leaveTour() {
    clearTimeout(tourTimer);
    pointing.forEach(clearTimeout);
    tourPaused = false;
    tourAt = -1;
    scene?.cinema(false);
    scene?.rogue.hold(null);
    hush();
}
function endTour() {
    leaveTour();
    drawTour();
    (tab === 'home' && !panel.hidden ? $('tour') : tabButtons.get(tab) ?? settingsButton).focus({ preventScroll: true });
}
$('tour').addEventListener('click', () => tourAt < 0 ? tour(0) : endTour());

function panelVisible(id) {
    return id !== 'passion' && (id !== 'home' || homeOpen);
}

// A window that holds more than it shows fades at its lower edge until you reach the end.
const markMore = () => scroll.classList.toggle('has-more', scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 14);
scroll.addEventListener('scroll', markMore, { passive: true });
const FITTED = ['contact', 'crew', 'build', 'style', 'moves', 'on-set'];
const sizes = new ResizeObserver((changes) => {
    markMore();
    // The window and what it holds often change in the same frame, so every change is looked at, not the first.
    if (windowTo && (FITTED.includes(tab) || (tab === 'home' && narrowView())) && changes.some(({ target }) => target !== scroll)) { resizeWindow(); schedule(); }
});
for (const node of [scroll, body, contact]) sizes.observe(node);

function showPanel(reopen = false) {
    const wasHidden = panel.hidden;
    panel.hidden = !panelVisible(tab) || (panelMin.minimized && !windowClosing(panel));
    panel.inert = panel.hidden || free || !!room || !!computerMode;
    if (!panel.hidden && (reopen || wasHidden)) windowNeedsOpen = true;
}

function go(id, options = {}) {
    if (id !== 'computer') {
        osWants = null;
        leaveComputer();
    }
    if (id !== tab) dismissDetail();
    const { force } = options;
    if (force || free || panel.hidden || panelMin.minimized || id === tab) {
        pendingTab = null;
        activateTab(id, options);
        return;
    }
    pendingTab = [id, options];
    if (windowClosing(panel)) return;
    panel.inert = true;
    closeWindow(panel, () => {
        const next = pendingTab;
        pendingTab = null;
        if (next) activateTab(...next);
        else showPanel();
    });
}

function activateTab(id, { historyMode = 'push', touring = false, force = false, event, focus = false, piece = false } = {}) {
    focusWindow = focus;
    // A phone shows every piece first. Asked for one piece, or on the tour, it goes straight to it.
    if (id === 'work' && (id !== tab || force)) overview = !piece && !touring;
    if (id === 'home' && event) openHome(event);
    showCharacterMenu(false);
    if (!touring && tourAt >= 0) leaveTour();
    else if (!touring && id !== tab) hush();
    if (!force && revision && id === tab) {
        if (id === 'passion') enterRoof();
        if (free) setFree(false);
        showPanel();
        drawTour();
        schedule();
        return;
    }
    const previous = tab;
    if (id !== previous) {
        panelMin.reset();
        if (settingsMin.minimized) {
            settingsMin.reset();
            settings.close();
        }
    }
    const token = ++revision;
    prepared = false;
    tab = id;
    if (!touring && historyMode === 'push' && id !== 'home') memory.left(...(id === 'work' ? ['project', WORK_PROJECTS[index].id] : ['tab', id]));
    if (previous === 'work' && id !== 'work') {
        reelPlaying = false;
        window.clearTimeout(reelTimer);
    }
    if (previous === 'passion' && id !== 'passion') leaveRoof();
    setFree(false);
    held.clear();
    scene?.select(id);
    if (id === 'home') stagePiece(stageAt);
    if (historyMode === 'push' && tabId(location.hash) !== id) history.pushState(null, '', `#${id}`);
    if (id === 'passion') enterRoof();
    render();
    showPanel(previous !== id);
    if (touring) showStop();
    scroll.scrollTop = 0;
    resizeWindow();
    if (['work', 'computer', 'photo', 'on-set', 'build'].includes(id) && scene) {
        scene.prepare(id).then(() => {
            if (token !== revision) return;
            prepared = true;
            render();
            if (osWants && id === 'computer') enterComputer({ currentTarget: canvas });
            schedule();
        }).catch((error) => {
            console.warn('Gate set could not load', error);
            if (token !== revision) return;
            body.replaceChildren(message('Could not load this set.'), button('Try again', () => go(id, { force: true })));
        });
    }
    schedule();
}

function setFree(active) {
    if (free === active) return;
    free = active;
    canvas.classList.toggle('free', free);
    canvas.classList.remove('rift-hover');
    document.body.classList.toggle('free-look-active', free);
    for (const control of [lookButton, lookOption]) control.setAttribute('aria-pressed', String(free));
    lookOption.textContent = free ? 'Exit free look' : 'Free look';
    $('roam-hint').hidden = !free;
    if (free) {
        if (tourAt >= 0) leaveTour();
        hush();
        showCharacterMenu(false);
        dismissDetail();
        if (!panel.hidden && !windowClosing(panel)) closeWindow(panel);
    }
    showPanel(!free);
    scene?.controls(free);
    if (free) scene?.prepare('on-set').then(schedule).catch((error) => console.warn('Throne unavailable', error));
    schedule();
}

const goHash = () => toPlay() ? playHere('arcade') : go(tabId(location.hash), { historyMode: 'none' });
addEventListener('hashchange', goHash);
addEventListener('popstate', goHash);
let secretProgress = 0;
addEventListener('keydown', (event) => {
    if (computerMode) {
        if (event.key === 'Escape') {
            event.preventDefault();
            leaveComputer();
        }
        return;
    }
    if (event.key === 'Escape' && !settings.open) {
        if (detailAnchor) dismissDetail(true);
        else if (!menu.hidden) showCharacterMenu(false, true);
        else if (room) go('home');
        else if (tourAt >= 0) endTour();
        else setFree(!free);
        return;
    }
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
        event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (!room && event.key.toLowerCase() === 'f') {
        if (!event.repeat) toggleLook();
        event.preventDefault();
        return;
    }
    if (settings.open) return;
    if (event.key.length === 1 && !event.repeat && !room) {
        const key = event.key.toLowerCase();
        secretProgress = key === 'passion'[secretProgress] ? secretProgress + 1 : Number(key === 'p');
        if (secretProgress === 'passion'.length) {
            secretProgress = 0;
            showCharacterMenu(false);
            go('passion', { event });
            return;
        }
    }
    // Two letters into the word, A and S are letters and not his feet.
    if (!room && !free && secretProgress < 2 && !menu.contains(event.target) && playKey(event)) return;
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    if (free) {
        scene?.roam(direction);
        schedule();
    } else if (menu.contains(event.target)) {
        const options = [...menu.children];
        options[wrapIndex(options.indexOf(event.target) + direction, options.length)].focus();
    } else if (tab === 'work' && !tabBar.contains(event.target)) {
        selectProject(index + direction, tab === 'work' && panel.contains(event.target));
    } else {
        const tabIndex = Math.max(0, TABS.findIndex(([id]) => id === tab));
        const target = TABS[wrapIndex(tabIndex + direction, TABS.length)][0];
        go(target);
        if (tabBar.contains(event.target)) tabButtons.get(target).focus({ preventScroll: true });
    }
});
let touch = null;
for (const surface of [canvas, panel]) {
    surface.addEventListener('touchstart', (e) => {
        touch = e.touches.length === 1 && !free && !e.target.closest('button, a, input, textarea')
            ? [e.touches[0].clientX, e.touches[0].clientY] : null;
    }, { passive: true });
    surface.addEventListener('touchend', (e) => {
        if (!touch) return;
        const dir = swipeDirection(e.changedTouches[0].clientX - touch[0], e.changedTouches[0].clientY - touch[1]), from = touch;
        touch = null;
        if (!dir) return;
        if (tab === 'work') selectProject(index + dir);
        // A swipe on the wall turns the wall. Anywhere else in the room it goes to the next tab.
        else if (surface === canvas && scene?.reel.hit(...from)) stagePiece(stageAt + dir, { from: scene.reel.hit(...from), picked: true });
        else if (surface === canvas) go(TABS[wrapIndex(Math.max(0, TABS.findIndex(([id]) => id === tab)) + dir, TABS.length)][0]);
    }, { passive: true });
    surface.addEventListener('touchcancel', () => { touch = null; });
}
addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse') scene?.point(event.clientX, event.clientY); }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => scene?.point(null));
let drag = null, dragged = false;
canvas.addEventListener('pointerdown', (event) => {
    if (!free) return;
    dragged = false;
    canvas.setPointerCapture(event.pointerId);
    drag = { originX: event.clientX, originY: event.clientY, x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointermove', (event) => {
    if (!free) {
        canvas.classList.toggle('computer-hover', !!(scene?.hitComputer(event.clientX, event.clientY) || scene?.rogue.hit(event.clientX, event.clientY) || scene?.hitShrine(event.clientX, event.clientY) || scene?.reel.hit(event.clientX, event.clientY)));
        return;
    }
    if (!drag) {
        canvas.classList.toggle('rift-hover', !!scene?.hitRift(event.clientX, event.clientY));
        return;
    }
    dragged ||= Math.abs(event.clientX - drag.originX) + Math.abs(event.clientY - drag.originY) > 5;
    if (!dragged) return;
    scene?.controls(true, event.clientX - drag.x, event.clientY - drag.y);
    schedule();
    drag.x = event.clientX;
    drag.y = event.clientY;
});
canvas.addEventListener('lostpointercapture', () => { drag = null; });
canvas.addEventListener('click', (event) => {
    if (computerMode) return;
    if (prepared && scene?.hitComputer(event.clientX, event.clientY)) enterComputer(event);
    else if (free) {
        if (dragged) return;
        if (scene?.hitRift(event.clientX, event.clientY)) go('passion', { event });
        else if (scene?.hitThrone(event.clientX, event.clientY)) go('on-set', { event });
    } else if (scene?.rogue.hit(event.clientX, event.clientY)) pokeRogue(event);
    else if (scene?.hitShrine(event.clientX, event.clientY)) swapRogue(event);
    else if (scene?.hitJames(event.clientX, event.clientY)) tapJames(event);
    else {
        showCharacterMenu(false);
        if (scene?.greet(event.clientX, event.clientY) || scene?.hitStageProp(event.clientX, event.clientY)) return;
        if (panel.hidden || tab === 'work') {
            if (touchWall(event)) return;
            if (scene?.walkTo(event.clientX, event.clientY)) return;
            if (tab === 'work') return;
        }
        if (!homeDetail.hidden && !detailMin.minimized) detailMin.hide();
        else if (!panel.hidden && !panelMin.minimized) panelMin.hide();
    }
});

/** How far a notch or larger type pushes the name and the role line down on a phone. */
const headerRoom = () => Math.max(0, document.querySelector('.cf-role').getBoundingClientRect().bottom - 87);

function resizeWindow(fitDetail = false) {
    const narrow = innerWidth <= 760 || innerWidth / innerHeight < .8;
    const notch = narrow ? headerRoom() : 0;
    dockTop = tabBar.getBoundingClientRect().top;
    windowTo = windowPose(tab, innerWidth, innerHeight, notch);
    // These are exactly as tall as what they hold: nothing is cut at the lower edge, and none stands half empty.
    const under = narrow && UNDER_HIM.includes(tab) && homeDetail.hidden, foot = dockTop - 12;
    if (narrow && tab === 'home' && !under) windowTo[1] = 148 + notch + windowTo[3] / 2;
    if ((FITTED.includes(tab) || under) && !panel.hidden) {
        const top = under ? 148 + notch : windowTo[1] - windowTo[3] / 2, held = [...scroll.children].filter((node) => node.offsetHeight).at(-1);
        const tall = held ? held.offsetTop + held.offsetHeight + parseFloat(getComputedStyle(scroll).paddingBottom) + 4 : 0;
        if (tall) {
            windowTo[3] = Math.min(tall, dockTop - 14 - top);
            windowTo[1] = under ? foot - windowTo[3] / 2 : top + windowTo[3] / 2;
        }
    }
    if (narrow && tab === 'home' && !homeDetail.hidden) {
        const originalHeight = windowTo[3];
        windowTo[3] = Math.min(originalHeight, 204);
        windowTo[1] -= (originalHeight - windowTo[3]) / 2;
    }
    // Work is laid out once, at its full size: the wall is hung on it.
    if (!windowFrom || tab === 'work' || (fitDetail && narrow && tab === 'home')) {
        windowFrom = windowTo.map((value) => ({ value, velocity: 0 }));
    }
    hangWall();
    positionHomeDetail();
    fitRoom();
}
/** A phone: the room is as large as the space from under his name to above the words, or above the open window. */
function fitRoom() {
    if (!scene || !windowTo || !narrowView()) return;
    const open = UNDER_HIM.includes(tab) && homeDetail.hidden && !panel.hidden && !panelMin.minimized;
    const words = open ? windowTo[1] - windowTo[3] / 2 : tab === 'home' && !homeOpen ? pitch.offsetTop : innerHeight * .63;
    scene.stand(94 + headerRoom(), words - (innerHeight < 720 ? 10 : 50));
}
let alpha = { value: 1, velocity: 0 };
function drawWindow(dt) {
    const [x, y, width, height, rotateY, rotateZ] = windowFrom.map((channel, i) =>
        reduce ? windowTo[i] : spring(channel, windowTo[i], dt, 9.5));
    const offset = scene?.screenOffset(tab) ?? 0;
    const arriving = Math.abs(offset) > innerWidth * .45;
    const fade = free || arriving || !!computerMode;
    const opacity = reduce || lowEffects ? (alpha.value = Number(!fade)) : spring(alpha, Number(!fade), dt, 12);
    if (!panel.hidden) panel.inert = free || !!room || !!computerMode || arriving || windowClosing(panel);
    const style = panel.style;
    // Layout is only updated while the spring moves. Text stays real DOM text at every size.
    const set = (key, value) => { if (style[key] !== value) style[key] = value; };
    set('left', `${(x + offset).toFixed(2)}px`); set('top', `${y.toFixed(2)}px`);
    set('width', `${width.toFixed(2)}px`); set('height', `${height.toFixed(2)}px`);
    set('transform', `translate(-50%, -50%) perspective(520px) rotateY(${rotateY.toFixed(2)}deg) rotateZ(${rotateZ.toFixed(2)}deg)`);
    set('opacity', opacity.toFixed(3));
    set('visibility', fade && opacity < .002 && !windowClosing(panel) ? 'hidden' : 'visible');
    if (!panel.inert && Math.abs(offset) < innerWidth * .12) {
        if (windowNeedsOpen) {
            windowNeedsOpen = false;
            openWindow(panel, $('window-title'));
            startTickers([...tabBar.querySelectorAll('small'), ...(!body.hidden ? body.querySelectorAll('time') : [])]);
        }
        if (focusWindow) {
            focusWindow = false;
            panel.focus({ preventScroll: true });
        }
    }
}

function schedule() {
    if (!frameId && !document.hidden && !room && windowFrom) frameId = requestAnimationFrame(frame);
}
function frame(ms) {
    frameId = 0;
    // A game on the screen gets most of the graphics card: the room behind it runs at half speed.
    if (osPlaying && computerMode === 'inside' && ms - lastFrame < 28) { schedule(); return; }
    const frameMs = lastFrame ? ms - lastFrame : 0;
    const dt = frameMs ? Math.min(.05, frameMs / 1000) : .016;
    lastFrame = ms;
    time += dt;
    if (scene) {
        const capture = photoSave;
        photoSave = null;
        // Frames skipped for a game are not a slow machine, so they are not counted as one.
        const image = scene.draw(time, dt, capture && tab === 'photo' && prepared, osPlaying ? 0 : frameMs);
        if (image) capture(image, theme);
        if (lowEffects !== scene.info().lowEffects) document.body.classList.toggle('gate-low-effects', lowEffects = !lowEffects);
        if (computerMode === 'entering' && scene.diveAt(1)) mountComputer();
        if (computerMode === 'inside' || computerMode === 'leaving') placeComputer();
        if (computerMode === 'leaving' && scene.diveAt(0) && scene.dark()) finishComputer();
        const place = (node, marker) => {
            if (!marker) return;
            node.style.left = `${marker.x.toFixed(1)}px`;
            node.style.top = `${marker.y.toFixed(1)}px`;
        };
        if (scene.leaving) openProject(ON_STAGE[stageAt]);
        if (scene.stepped) chime.rip();
        if (!computerMode && !room && !settings.open) playPad();
        // The film plays in the page while the room loads. The room opens when everybody is in and has that film on its wall.
        if (!root.classList.contains('room-up') && (scene.ready || tab !== 'home' || ms > 6000)) {
            scene.open();
            root.classList.add('room-up');
        }
        // Under his shoes, like a name plate, and never on the tab bar.
        const anchor = !free && scene.jamesMarker(-.02);
        if (anchor) anchor.y = Math.min(anchor.y, dockTop - 42);
        hint.hidden = !anchor;
        const name = homeOpen || tab !== 'home' ? 'James' : mouse.matches ? 'Click him' : 'Tap him';
        if (hint.textContent !== name) hint.textContent = name;
        if (!anchor && !menu.hidden) showCharacterMenu(false);
        place(hint, anchor);
        if (!menu.hidden) {
            const over = scene.jamesMarker(.97), room = menu.offsetWidth / 2 + 36;
            // Its buttons sit on the ring's edge, and on a phone he stands close to the left one.
            if (over) over.x = Math.min(innerWidth - room, Math.max(room, over.x));
            place(menu, over);
        }
        const throne = free && scene.throneMarker();
        throneEntry.hidden = !throne;
        place(throneEntry, throne);
        const plaque = prepared && scene.inspirationMarker();
        inspiration.hidden = !plaque;
        place(inspiration, plaque);
        const statue = !reduce && tab === 'work' && scene.shrineMarker();
        rogueSwap.hidden = !statue;
        rogueSwap.classList.toggle('is-aside', !!statue?.aside);
        place(rogueSwap, statue);
        const names = scene.crewMarkers();
        castLabelBox.hidden = !names.length;
        castLabels.forEach((label, i) => {
            label.hidden = !names[i];
            if (!names[i]) return;
            // Nobody's name leaves the screen, and on a phone Rogue's sits a line lower than his neighbour's.
            const half = label.offsetWidth / 2 + 5;
            names[i].x = Math.min(innerWidth - half, Math.max(half, names[i].x));
            if (narrowView() && CREW_CAST[i].name === 'Rogue') names[i].y += 24;
            place(label, names[i]);
        });
        drawCount++;
    }
    drawWindow(dt);
    drawPitch();
    tickNumbers();
    if (!reduce || computerMode === 'entering' || computerMode === 'leaving') schedule();
}
function resize() {
    resizeWindow();
    const narrow = innerWidth <= 760 || innerWidth / innerHeight < .8;
    scene?.resize(innerWidth, innerHeight, narrow ? headerRoom() : 0);
    for (const window of [panelMin, detailMin, settingsMin]) window.position();
    if (tourAt >= 0) showStop();
    else hush();
    schedule();
}
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        cancelAnimationFrame(frameId);
        frameId = lastFrame = 0;
        scene?.resetTiming();
    } else schedule();
});
addEventListener('vite:preloadError', () => { if (reloadOnce(sessionStorage, Date.now())) location.reload(); });
canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); location.replace('/monitor'); });

Promise.all([json('/data/agent-feed.json'), json('/data/activity.json')]).then(([feed, activityData]) => {
    rows = activityRows(feed, activityData);
    if (tab === 'build') render();
});

async function start() {
    if (toPlay()) osWants = 'arcade';
    resize();
    go(tab, { historyMode: 'none', force: true });
    drawPitch();
    document.documentElement.classList.remove('to-tab');
    if (!window.WebGL2RenderingContext) {
        location.replace('/monitor');
        return;
    }
    try {
        const { createScene } = await import('./scene.js');
        const video = document.querySelector('#first video');
        if (reduce) video.pause();
        scene = createScene(canvas, reduce, !reduce && tab === 'home', schedule, reduce ? null : { id: ON_STAGE[0], video });
        if (!scene) { location.replace('/monitor'); return; }
        scene.setTheme(theme);
        resize();
        if (tab !== 'work') scene.reel.show(ON_STAGE[stageAt]);
        go(tab, { historyMode: 'none', force: true, touring: tourAt >= 0 });
        assetError = !(await scene.load);
    } catch (error) {
        console.warn('Gate could not start', error);
        assetError = true;
    }
    ready = true;
    if (tab === 'home') home();
    schedule();
    let met = null;
    try { met = localStorage.getItem('gate-rogue'); } catch { /* Offer it again next time. */ }
    // Once the walk-in has landed and everyone is standing. The tour offer is for a first visit only.
    if (memory.back) setTimeout(welcomeBack, reduce ? 1200 : 6500);
    else if (!met) setTimeout(offerTour, reduce ? 1200 : 6500);
}
start();
