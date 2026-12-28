import { openWindow, closeWindow, windowClosing, fadeOver, minimizable } from './window-motion.js';
import { systemChime } from './chime.js';
import { TABS, HIS_SCENES, tabId, wrapIndex, swipeDirection, spring, windowPose, inColumn, clearName, comesBy, makeTurn, UNDER_HIM, activityRows, relativeAge, reloadOnce } from './logic.js';
import { makeMemory, greeting } from './memory.js';
import { STEPS, LAST } from './wardrobe.js';
import { asOfLabel } from '../studio/slates.js';
import { contactCard } from './contact-card.js';
import { sideways } from '../sideways.js';
import { HOME, WORK_PROJECTS, DID, creditOf, CLOSER, COMPUTER, STYLE, MOVES, PHOTO_SHOTS, ROOF, THRONE, INSPIRATION, CREW_LEAD, CREW_ROLES, ROGUE_LINES, rogueTour, proof, running, ON_STAGE, ACCENT } from './content.js';

sideways();
const $ = (id) => document.getElementById(id);
const hint = $('james-hint'), menu = $('james-menu'), throneEntry = $('throne-entry'), rogueSwap = $('rogue-swap'), chime = systemChime();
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
let onStage = false, revision = 0, assetError = false, actionVersion = 0, prepared = false, free = false, photoSave;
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
    collapse: () => {
        if (tab === 'home') {
            closeCard(true);
            return false;
        }
        panel.hidden = true;
        fitRoom();
    },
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
const soundOption = button('Sound: on', toggleSound, { 'aria-pressed': 'false' });
// What Rogue knows about this visitor, kept in their own browser.
let store = null;
try { store = localStorage; } catch { /* He just never remembers. */ }
const memory = makeMemory(store);
const forgetOption = button('Rogue, forget me', () => {
    memory.forget();
    forgetOption.textContent = 'Forgotten';
    forgetOption.disabled = true;
}, { class: 'action is-forget' });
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
    soundOption.setAttribute('aria-pressed', String(off));
    soundOption.textContent = off ? 'Sound: off' : 'Sound: on';
}
/** One line for each: what is behind it. */
function door(name, what, href) {
    const row = link('', href);
    row.classList.add('is-door');
    row.append(element('b', {}, name), element('span', {}, what));
    return row;
}
settingsOptions.append(door('Monitor', 'Every project, with live numbers', '/monitor'), door('James OS', 'A console that runs games', '/os'),
button('Tour with Rogue', () => { dismissSettings(); tour(0); }), link('Résumé ↗', '/cv'), soundOption, lookOption, forgetOption,
// On a phone the sheet is the menu for everything, so what he does is listed here too.
...HIS_SCENES.map(([id, label]) => button(label, (event) => {
    dismissSettings();
    go(id, { event });
}, { class: 'action is-his' })),
element('fieldset', { class: 'theme-options' }, element('legend', {}, 'Theme'), ...themeChoices));
settingsButton.addEventListener('click', openSettings);
function openSettings() {
    showCharacterMenu(false);
    dismissDetail();
    settingsButton.focus({ preventScroll: true });
    // On a phone the button says Menu: the two other rooms are only in here.
    $('settings-title').textContent = narrowView() ? 'Menu' : 'Settings';
    settingsMin.reset();
    settings.inert = false;
    if (!settings.open) settings.showModal();
    openWindow(settings, $('settings-title'));
}
function dismissSettings() {
    if (settings.open && !windowClosing(settings)) closeWindow(settings, () => settings.close());
}
$('settings-close').addEventListener('click', dismissSettings);
$('gate-name').addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    go('home', { event });
});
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
// The film Work opens on is fetched while the pointer is still on its way to the button.
for (const node of [tabButtons.get('work'), document.querySelector('.pitch-actions .is-main')]) {
    for (const kind of ['pointerenter', 'focus']) node.addEventListener(kind, (event) => { if (event.pointerType !== 'touch' && !narrowView()) scene?.reel.fetch(WORK_PROJECTS[index].id); });
}

function activity() {
    const heading = element('li', { class: 'readout' }, 'What the crew did last');
    return rows.length ? element('ul', { class: 'activity' }, heading, ...rows.map(({ at, text }) =>
        element('li', {}, element('span', {}, text), element('time', { datetime: at }, relativeAge(at))))) : null;
}

/** The facts about him come up when somebody clicks him, and only then: Home itself is always the first screen. */
function openCard(event) {
    if (homeOpen) return;
    homeOpen = true;
    chime.play(event);
    showPanel(windowClosing(panel));
}
function closeCard(restoreFocus = false) {
    if (!homeOpen) return;
    homeOpen = false;
    if (restoreFocus) hint.focus({ preventScroll: true });
    if (tab !== 'home' || panel.hidden) return;
    panel.inert = true;
    closeWindow(panel, windowClosed);
    schedule();
}

menu.append(...HIS_SCENES.map(([id, label], i) => button(label, (event) => go(id, { event, focus: true }), { style: `--i: ${i}` })));
// The same thing pulling on him does, for a keyboard: hood back, zip down, hood off, and up again.
const hoodKey = button(STEPS[0], () => { const { step } = scene?.wardrobe ?? { step: 0 }; scene?.wardrobe.to(step < LAST ? step + 1 : 0); nameHood(); schedule(); }, { id: 'james-hood', style: `--i: ${HIS_SCENES.length}` });
menu.append(hoodKey);
function nameHood() { hoodKey.textContent = STEPS[scene?.wardrobe.step ?? 0]; }
function showCharacterMenu(open, restoreFocus = false) {
    hint.setAttribute('aria-expanded', String(open));
    if (open) {
        nameHood();
        HIS_SCENES.forEach(([id], i) => id === tab ? menu.children[i].setAttribute('aria-current', 'page') : menu.children[i].removeAttribute('aria-current'));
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
    if (tab === 'home') {
        if (open) openCard(event);
        else closeCard();
        drawTour();
    }
    showCharacterMenu(open, menu.contains(document.activeElement));
    schedule();
}
hint.addEventListener('click', tapJames);
/* Tap him and he does something: a flip where he stands, or one of the big ones on a stage of its own. All of them come round before one comes
 * back, and the first is always a flip, because the stage is only fetched once somebody has tapped him. His card is on his name. */
const FLIPS = ['frontFlip', 'backFlip', 'doubleFlip', 'corkscrew', 'combo'];
let bag = [], stage = null, staging = null, big = [];
const shuffled = (list) => list.map((name) => [Math.random(), name]).sort(([a], [b]) => a - b).map(([, name]) => name);
/* Making the stage holds the page up for a moment. That may not happen in the middle of a flip. */
const standing = () => new Promise((ok) => { const look = () => (onStage || scene.powering ? setTimeout(look, 120) : ok()); setTimeout(look, 120); });
async function strike(event) {
    if (onStage || scene.powering) return;
    if (reduce) { tapJames(event); return; }
    showCharacterMenu(false);
    if (!lowEffects) staging ??= import('./powers/stage.js').then(async ({ makePowerStage, ON_STAGE: all }) => {
        await standing();
        stage = await makePowerStage();
        const join = (names) => { big.push(...names); bag = shuffled([...bag, ...names]); };
        join(all);
        await stage.pictures;
        await standing();
        join(await stage.unpack());
    }).catch((error) => console.warn('His stage did not load', error));
    if (!bag.length) bag = shuffled([...FLIPS, ...(lowEffects ? [] : big)]);
    const name = bag.pop();
    if (!FLIPS.includes(name)) {
        onStage = true;
        await stage.play(name).catch((error) => console.warn('His stage stopped', error));
        onStage = false;
        lastFrame = 0;
    } else if (!scene.power(name)) bag.push(name);
    schedule();
}
throneEntry.addEventListener('click', (event) => {
    go('on-set', { event, focus: true });
});
// The substitution: smoke and a log. A low knock, a bright flick as he turns up again, and a thump when he lands on his
// stone and the log goes flying.
const SMOKE = [[0, 196, 'triangle', .060, .10], [.03, 98, 'sine', .070, .16], [.44, 1174.7, 'sine', .026, .12], [.50, 1760, 'sine', .022, .20]];
const TAG_FOR = 7;
let tagSince = null;
function swapRogue(event) {
    const back = scene?.swapRogue();
    if (!back) return;
    tagSince = -Infinity;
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
const viewsLine = document.querySelector('.cf-count'), rows5 = [viewsLine, ...pitch.querySelectorAll('[data-project]')], onScreen = $('on-screen'), root = document.documentElement;
const mouse = matchMedia('(hover: hover) and (pointer: fine)'), rowOf = (id) => rows5.find((row) => row.dataset.project === id);
/** The first time round every piece is up for a shorter turn, so all four are seen before most people leave. */
let laps = 0;
const holdFor = (id) => { const { stay = 6, first = stay } = WORK_PROJECTS.find((piece) => piece.id === id); return laps ? stay : first; };
const turn = makeTurn();
/** Seconds before its turn that the next film is fetched. */
const AHEAD = 4.5;
let stageAt = 0, auto = !reduce, over = false, shownAt = null, accentOf = '', creditAt = '', cameBy = -Infinity;
/** Behind these the wall keeps playing, and the four take their turns. */
const STANDING = ['home', 'contact', 'style', 'moves', 'crew', 'build'];
/** Put a piece on the wall. `from` is where on the wall it was touched, `picked` that a person chose it. While a pointer is on a
 *  row (`over`) nobody else gets a turn. */
function stagePiece(next, { from, picked = false } = {}) {
    // A piece whose row is hidden is skipped.
    const step = next < stageAt ? -1 : 1;
    for (let i = 0; i < ON_STAGE.length && !rowOf(ON_STAGE[wrapIndex(next, ON_STAGE.length)]).offsetParent; i++) next += step;
    stageAt = wrapIndex(next, ON_STAGE.length);
    if (picked) auto = false;
    shownAt = null;
    scene?.reel.show(ON_STAGE[stageAt], from);
    for (const row of rows5) {
        if (row.dataset.project === ON_STAGE[stageAt]) row.setAttribute('aria-current', 'true');
        else row.removeAttribute('aria-current');
    }
    pitch.classList.toggle('is-auto', auto && !over);
    pitch.style.setProperty('--stay', `${holdFor(ON_STAGE[stageAt])}s`);
    schedule();
}
function drawStage() {
    const showing = scene?.reel.showing;
    if (!showing) return;
    if (accentOf !== showing) {
        accentOf = showing;
        root.style.setProperty('--light', ACCENT[showing] ?? ACCENT.films);
    }
    // Whose film it is, and his part in it. It changes with the cut. The words on the wall wait until most of it is the new picture.
    const { id = showing, second = scene.reel.second } = (tab === 'home' && scene.reel.told) || {};
    const films = WORK_PROJECTS.find((piece) => piece.id === id)?.films ?? [];
    const [, who = '', part = '', said = false] = films.filter(([at]) => second >= at).at(-1) ?? films[0] ?? [];
    if (tab === 'work' && part !== videoNow) markVideo(part);
    const onWall = body.querySelector('.on-wall');
    if (onWall && id === WORK_PROJECTS[index].id && onWall.dataset.says !== who + part) {
        onWall.dataset.says = who + part;
        onWall.replaceChildren(element('b', {}, who), ...(part ? [`, ${creditOf(who, part)}`] : []));
    }
    placeCredit();
    onScreen.classList.toggle('is-said', said);
    // Going, it keeps the words it had. New ones would be drawn once more while it fades.
    if (!said && onScreen.dataset.says !== who + part) {
        const first = !onScreen.dataset.says;
        onScreen.dataset.says = who + part;
        onScreen.replaceChildren(element('b', {}, who), element('span', {}, creditOf(who, part)));
        if (!first && !reduce && tab === 'home') onScreen.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 260, easing: 'cubic-bezier(.23, 1, .32, 1)' });
    }
    if (!STANDING.includes(tab) || showing !== ON_STAGE[stageAt]) return;
    if (shownAt === null) {
        shownAt = time;
        const last = holdFor(showing), left = turn.begin(time, scene.reel.at, last, WORK_PROJECTS.find((piece) => piece.id === showing).stay);
        pitch.style.setProperty('--since', `${(left - last).toFixed(2)}s`);
        pitch.classList.remove('is-counting');
        void pitch.offsetWidth;
        pitch.classList.add('is-counting');
        // The next one is in memory before its turn comes, and not sooner: whoever leaves in the first seconds never pays for it.
        const ahead = ON_STAGE[wrapIndex(stageAt + 1, ON_STAGE.length)];
        setTimeout(() => {
            if (!auto || !STANDING.includes(tab)) return;
            scene?.reel.fetch(ahead);
            if (ahead === 'g-wiki' && tab === 'home') scene?.fetchRogue();
        }, Math.max(1, left - AHEAD) * 1000);
    }
    if (comesBy({ piece: showing, tab, up: time - shownAt, since: time - cameBy, narrow: narrowView(), busy: !says.hidden || homeOpen || free || tourAt >= 0 || !menu.hidden || settings.open })) {
        const { left, top, width } = tabBar.getBoundingClientRect();
        if (scene.cross({ left, top, width, count: tabBar.children.length })) cameBy = time;
        // He could not come this time. Not every picture asks again.
        else if (time - shownAt > 2.6) cameBy = time - 40;
    }
    if (auto && !over && !homeOpen && !free && tourAt < 0 && menu.hidden && !settings.open && turn.left(time, scene.reel.at) < scene.reel.takes) {
        if (stageAt === ON_STAGE.length - 1) laps++;
        stagePiece(stageAt + 1);
    }
}
/** The credit stands on the wall's lower edge, just right of him. On a phone it is under the wall, between him and pi.exe. It
 *  steps aside when he walks past it. */
function placeCredit() {
    const { x, y } = scene.spot(narrowView() ? .285 : .008, 0), at = `${Math.round(x)} ${Math.round(y)}`;
    if (at !== creditAt) {
        creditAt = at;
        Object.assign(onScreen.style, { left: `${Math.round(x)}px`, top: `${Math.round(y)}px` });
    }
    onScreen.classList.toggle('is-passed', scene.walked > .02);
}
// A mouse on a row puts its piece on the wall, once it stays there. The keyboard does the same. A press opens it.
let resting;
const preview = (project) => { over = true; if (ON_STAGE[stageAt] !== project) stagePiece(ON_STAGE.indexOf(project)); else pitch.classList.remove('is-auto'); };
const release = () => {
    clearTimeout(resting);
    if (!over) return;
    over = false;
    // It has its full turn again from here.
    shownAt = null;
    pitch.classList.toggle('is-auto', auto);
    schedule();
};
for (const box of [pitch, viewsLine]) {
    box.addEventListener('pointerover', (event) => {
        const { project } = event.target.closest('[data-project]')?.dataset ?? {};
        if (event.pointerType !== 'mouse' || tab !== 'home') return;
        clearTimeout(resting);
        if (!project) return release();
        scene?.reel.fetch(project);
        resting = setTimeout(() => preview(project), 130);
    });
    box.addEventListener('pointerleave', release);
    box.addEventListener('focusin', ({ target }) => { if (tab === 'home' && target.matches('[data-project]:focus-visible')) preview(target.dataset.project); });
    box.addEventListener('focusout', release);
    box.addEventListener('click', (event) => {
        const target = event.target.closest('a');
        if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        const { project } = target.dataset;
        clearTimeout(resting);
        over = false;
        if (project) {
            stageAt = ON_STAGE.indexOf(project);
            openProject(project, event);
        } else go(tabId(target.hash), { event, focus: true });
    });
}
// On a phone Rogue does not come out unasked: his box would stand on the work. The tour is a button.
$('tour-ask').addEventListener('click', () => tour(0));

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
        if (rows5.includes(document.activeElement)) rowOf(ON_STAGE[stageAt]).focus({ preventScroll: true });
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
// In the order of the figures.
const castLabels = CREW_ROLES.toSorted((a, b) => a.actor - b.actor).map(({ name }) => element('span', {}, name));
castLabelBox.append(...castLabels);
let figuresTask, crewActor = -1, reelPlaying = false, reelTimer;
function requestFigures() {
    if (!figuresTask) figuresTask = json('/data/figures.json').then((data) => {
        figures = data;
        for (const [id, number] of Object.entries(proof(figures))) pitch.querySelector(`[data-proof="${id}"]`).textContent = number;
        if (tab === 'home') home();
        // Only the words change: the picture may be playing.
        if (tab === 'work') { body.querySelector('.project-copy')?.replaceWith(projectCopy(WORK_PROJECTS[index])); markVideo(); }
        for (const line of body.querySelectorAll('[data-did]')) { const did = DID[line.dataset.did]; if (typeof did === 'function') line.textContent = did(figures); }
    });
}
/** Which music video was picked from the list on their card. Null while the reel of all of them plays. */
let videoUp = null, videoNow = '';
/** The music videos, or the filters, by name. A row puts its video on the wall, and the button under the list then opens that one. */
function videoList({ id: piece, videos, listed = 'Six of the videos' }) {
    if (!videos) return [];
    return [element('ul', { class: 'videos', 'aria-label': listed }, ...videos.map(({ id, title, artist, part, views, seen, year }) => {
        const row = button('', () => {
            videoUp = videoUp === id ? null : id;
            scene?.reel.show(videoUp ? `video-${videoUp}` : piece, null, 500);
            markVideo();
            schedule();
        }, { class: 'video', 'data-video': id, 'data-name': title });
        const count = seen ?? (views && figures?.manual?.[views]?.value);
        row.append(element('b', {}, title), element('span', {}, `${artist.split(',')[0]}${part === 'Camera' ? ', camera' : ''}`), element('small', {}, ...(count ? [count, element('i', {}, ' views')] : year ? [year] : [])));
        return element('li', {}, row);
    }))];
}
/** The row of the video that is on the wall now, and where the button goes. */
function markVideo(now = videoNow) {
    videoNow = now;
    const rows = body.querySelectorAll('[data-video]');
    if (!rows.length) return;
    for (const row of rows) {
        row.setAttribute('aria-pressed', String(row.dataset.video === videoUp));
        row.classList.toggle('is-up', videoUp ? row.dataset.video === videoUp : row.dataset.name === now);
    }
    const { videos, verb = 'Watch', link: reel } = WORK_PROJECTS[index], one = videos?.find(({ id }) => id === videoUp), out = body.querySelector('.project-copy .actions a');
    out.href = one?.href ?? reel.href;
    out.textContent = one ? `${verb} ${one.title} ↗` : `${reel.text} ↗`;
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
        ...videoList(project),
        // A film made of several says which one is up, and what his part in it is. The music videos have their list for that.
        ...(project.films?.length > 1 && !project.videos ? [element('p', { class: 'on-wall', 'aria-hidden': 'true' })] : []),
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
/** Whose art he commissioned, piece by piece. It opens from one row: the words about the role come first. */
function projectCredits(project) {
    if (!project.commissioned) return [];
    const drawn = (art) => element('img', { class: 'credit-art', src: art, alt: '', width: 208, height: 208, decoding: 'async' });
    const list = element('ul', { class: 'credits' }, ...project.commissioned.map(([piece, artist, { href, art } = {}]) =>
        element('li', art ? { class: 'has-art' } : {}, ...(art ? [drawn(art)] : []),
            element('p', {}, href ? element('a', { href }, `${piece}\u00a0↗`) : piece), element('small', {}, `Art by ${artist}`))));
    // Open, it takes the place of the pictures under the wall, so all of it is in view at once (css/gate.css).
    const name = element('span', {}, 'Art I commissioned for the game');
    const box = element('details', { class: 'project-credits' }, element('summary', { class: 'action' },
        ...project.commissioned.flatMap(([, , { art } = {}]) => (art ? [drawn(art)] : [])), name), list);
    box.addEventListener('toggle', () => { name.textContent = box.open ? 'Close the list' : 'Art I commissioned for the game'; scroll.scrollTop = 0; markMore(); });
    return [box];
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
const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'][WORK_PROJECTS.length] ?? WORK_PROJECTS.length;
/** Every piece with its picture and its name. A row under the wall, or a grid of all of them on a phone. */
function picks(kind) {
    return element('ul', { class: `picks ${kind}`, 'aria-label': 'Every piece' }, ...WORK_PROJECTS.map((project, i) => {
        const pick = button('', () => selectProject(i, true), { class: 'pick', 'data-piece': i });
        const grid = kind === 'is-grid', did = grid && DID[project.id], close = grid && CLOSER.includes(project.id);
        pick.append(element('img', { src: close ? project.thumb.replace('-t.webp', '-g.webp') : project.thumb, alt: '', width: 400, height: 250, decoding: 'async' }), element('span', {}, project.short ?? project.title));
        if (did) pick.append(element('small', { 'data-did': project.id }, typeof did === 'function' ? did(figures) : did));
        return element('li', grid && project.id === 'films' ? { class: 'is-wide' } : {}, pick);
    }));
}
let overview = false, strip, wallFrom = null;
/** The row of pictures: one element for the whole visit. On a phone it runs sideways, and the piece on the wall stays in its middle. */
function centreStrip(behavior = 'auto') {
    const { offsetLeft, offsetWidth } = strip.children[index];
    strip.scrollTo({ left: offsetLeft - (strip.clientWidth - offsetWidth) / 2, behavior });
}
function showStrip(along, moving) {
    if (!strip) {
        strip = picks('is-strip system-row');
        // The pictures shrink when the words need the room (the client sites arrive late), and then the middle is elsewhere.
        let tall = 0;
        new ResizeObserver(() => { if (tall && tall !== strip.offsetHeight && narrowView() && strip.isConnected) centreStrip(); tall = strip.offsetHeight; }).observe(strip);
    }
    for (const pick of strip.querySelectorAll('.pick')) {
        if (Number(pick.dataset.piece) === index) pick.setAttribute('aria-current', 'true');
        else pick.removeAttribute('aria-current');
    }
    if (!narrowView()) { panel.append(strip); return; }
    // The words are read out when they change. The row is the same row every time.
    strip.setAttribute('aria-live', 'off');
    body.querySelector('.project-words').append(strip);
    strip.scrollLeft = along;
    centreStrip(moving && !reduce ? 'smooth' : 'auto');
}
/** Where a thing of the window stands on the page once the window is at rest. */
function placeOf(node) {
    let left = windowTo[0] - windowTo[2] / 2, top = windowTo[1] - windowTo[3] / 2;
    for (; node && node !== panel; node = node.offsetParent) { left += node.offsetLeft; top += node.offsetTop; }
    return { left, top };
}
/** Tell the room where the picture goes. The page decides the place, and the wall is hung on it. */
function hangWall() {
    if (tab !== 'work' || !scene) return;
    const slot = body.querySelector('.project-screen');
    if (!slot || !windowTo) { scene.frame(null); return; }
    // A closed window measures nothing. The wall stays where it was.
    if (!slot.offsetWidth) return;
    const { left, top } = placeOf(slot);
    // On a very wide window the wall stops at two to one, so no film loses its top and its foot.
    const width = narrowView() ? slot.offsetWidth : Math.min(slot.offsetWidth, slot.offsetHeight * 2.06);
    // The row of pictures under it is what the ninja runs along.
    const pick = !narrowView() && strip?.isConnected && strip.children[index]?.offsetWidth ? strip.children : null, foot = windowTo[1] - windowTo[3] / 2, side = windowTo[0] - windowTo[2] / 2;
    const ledge = pick && { x: side + strip.offsetLeft + pick[index].offsetLeft + pick[index].offsetWidth / 2, y: foot + strip.offsetTop, step: pick[1].offsetLeft - pick[0].offsetLeft };
    // What the words leave free of their column.
    const words = narrowView() ? null : body.querySelector('.project-words'), last = words?.lastElementChild, end = last && placeOf(last);
    const nook = end && { left: end.left, width: words.clientWidth, top: end.top + last.offsetHeight };
    scene.frame({ left: left + (slot.offsetWidth - width) / 2, top: top - scroll.scrollTop, width, height: slot.offsetHeight, ledge, nook, edge: innerWidth });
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
        requestFigures();
        const all = picks('is-grid');
        // The last place in the grid is the way to the rest.
        all.append(element('li', { class: 'pick-more' }, link('Everything else, on the Monitor ↗', '/monitor')));
        body.replaceChildren(all);
        hangWall();
        schedule();
        return;
    }
    const project = WORK_PROJECTS[index], along = strip?.scrollLeft ?? 0, moving = !!strip?.isConnected;
    videoUp = null;
    requestFigures();
    // The redraw is for reduced motion, where nothing else asks for a frame once the model is in.
    scene?.feature(project.id, project.beside).then(schedule).catch((error) => console.warn('What stands beside the work did not load', error));
    scene?.reel.show(project.id, wallFrom, 500);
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
    body.replaceChildren(
        element('article', { class: 'project', 'aria-live': reelPlaying ? 'off' : 'polite' },
            element('div', { class: 'project-screen', role: 'img', 'aria-label': `${project.title}, playing on the wall` }), element('div', { class: 'project-words' }, details, ...projectCredits(project), ...projectRoster(project))),
    );
    showStrip(along, moving);
    markVideo('');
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
    const cards = CREW_ROLES.map(({ name, job, actor }) => {
        const card = button('', () => {
            crewActor = actor;
            for (const node of cards) node.setAttribute('aria-pressed', String(node === card));
            castLabels.forEach((node, j) => node.classList.toggle('is-selected', actor === j));
            scene?.focusCrew(actor);
        }, { class: 'action system-row', 'aria-pressed': String(actor === crewActor) });
        card.replaceChildren(element('strong', {}, name), element('span', {}, job));
        return card;
    });
    const roster = element('div', { class: 'crew-cards', role: 'group', 'aria-label': 'Working roles' }, ...cards);
    roster.addEventListener('keydown', (event) => {
        const current = cards.indexOf(event.target);
        if (current < 0 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        cards[wrapIndex(current + (event.key === 'ArrowRight' ? 1 : -1), cards.length)].focus();
    });
    body.replaceChildren(element('p', { class: 'crew-lead' }, CREW_LEAD), roster);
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

// Contact asks for a time over WhatsApp; the live calendar stays one tap away at /book.
function showContact() {
    if (!contact.childElementCount) contact.append(contactCard({ still: () => reduce || lowEffects }));
}

function enterRoof() {
    if (room) return;
    roomReady = false;
    lastFrame = 0;
    scene?.resetTiming();
    room = element('iframe', { title: 'Passion’s rooftop', src: `${ROOF}/?room=1#world`, allow: 'autoplay; encrypted-media; fullscreen' });
    const back = button('‹ Studio', () => go('home'));
    back.append(element('span', { class: 'by-key' }, ' · Esc'));
    const tools = element('div', { class: 'roof-tools' }, back);
    document.body.classList.remove('is-ripping');
    roof.replaceChildren(room, tools);
    // The picture of her roof is what he opened the rift on, and it stays up until her page has something to show.
    roof.classList.remove('is-there');
    setTimeout(() => roof.classList.add('is-there'), 6000);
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
        roof.classList.add('is-there');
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
                osGuide = makeOsGuide({ iframe, hush, button, reduce, // On a phone the screen is all there is to read, so he speaks when he is tapped.
                    quiet: narrowView() || innerHeight < 500,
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
            child.document.querySelectorAll('.sitebar a[href="/"]').forEach((home) => home.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopImmediatePropagation();
                leaveComputer();
            }, { capture: true }));
            child.addEventListener('keydown', (event) => {
                // Escape closes a running game or an open window before it leaves the computer.
                if (event.key !== 'Escape' || osPlaying || child.document.querySelector('.os-window:not([hidden])')) return;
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
    const label = TABS[tabIndex]?.[1] ?? HIS_SCENES.find(([id]) => id === tab)?.[1] ?? 'Passion';
    document.body.dataset.tab = tab;

    panel.setAttribute('aria-labelledby', tabIndex < 0 ? 'window-title' : `tab-${tab}`);
    $('window-kicker').textContent = tabIndex < 0 ? 'Character file' : `${number(tabIndex)} / ${label}`;
    $('window-title').textContent = tab === 'home' ? 'James' : label;
    panelMin.closes = tab === 'home';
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
    // No button that does nothing: he stands still for whoever asked their device for less motion.
    if (tab === 'moves') body.replaceChildren(reduce ? message('Your device asks for less motion, so he stands still.') : choiceButtons(MOVES, (id, valid) => scene?.action(id, valid)));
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
        body.replaceChildren(element('p', { class: 'build-label' }, 'In the works'),
            element('p', {}, 'A new body for pi.exe, the agent that runs small jobs on his own computer.'));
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
function say(line, controls, { spot = null, side = 'left', hold = 0, label = 'Rogue', high = false, edge = 0 } = {}) {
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
    // The longest state decides the size, so the bubble never grows while he is typing.
    $('rogue-ghost').textContent = line;
    const at = spot ? { x: spot[0] * innerWidth, y: spot[1] * innerHeight, r: innerHeight * .055 } : scene?.rogue.marker();
    // `edge` keeps him inside the column of words, so his box never stands on James.
    const gap = at?.r + (edge ? 8 : 22);
    says.classList.toggle('is-inside', !!edge);
    says.style.width = edge && !narrowView() ? `${Math.round(edge - at.x - gap)}px` : '';
    if (narrowView() || !at) says.style.left = says.style.top = '';
    else {
        const { offsetWidth: w, offsetHeight: h } = says;
        if (!spot) side = at.x - gap - w > 16 ? 'left' : at.x + gap + w < innerWidth - 16 ? 'right' : 'below';
        const x = side === 'left' ? at.x - gap - w : side === 'right' ? at.x + gap : at.x - w / 2;
        const y = side === 'below' ? at.y + gap + 8 : side === 'above' ? at.y - gap - h : at.y - h * .5;
        says.style.left = `${Math.round(Math.min(innerWidth - w - 16, Math.max(16, x)))}px`;
        says.style.top = `${Math.round(Math.min(tabBar.getBoundingClientRect().top - h - 12, Math.max(136, y)))}px`;
    }
    if (wasHidden) openWindow(says);
    if (hold) saysTimer = setTimeout(hush, hold);
    // With less motion the room is drawn once: he has to be in that picture.
    schedule();
}
function hush() {
    clearTimeout(saysTimer);
    clearInterval(sayTyping);
    if (says.hidden || windowClosing(says)) return;
    says.inert = true;
    if (tourAt < 0) { scene?.rogue.hold(null); scene?.rogue.call(false); }
    closeWindow(says, () => { says.hidden = true; });
    schedule();
}
// Off the tour he only has one good place to talk from while James is standing: up by the hood.
const PERCH = [.47, .24], PHONE_PERCH = [.2, .45], COLUMN_PERCH = [.40, .27];
// With the first screen up there is an empty corner under its buttons, and from there he never covers the wall. It has to hold his
// line and both answers beside each other. On a narrow window it does not, and he talks from up by the hood.
function corner() {
    const box = pitch.getBoundingClientRect(), foot = $('keys').offsetHeight ? $('keys').getBoundingClientRect().top : dockTop;
    const room = box.width - 28 - innerHeight * .055 - 8;
    return foot - box.bottom > 146 && room > 210 ? [(box.left + 28) / innerWidth, (box.bottom + foot + 6) / 2 / innerHeight] : PERCH;
}
function chat(line, controls, hold) {
    const standing = ['home', 'contact', 'style', 'moves'].includes(tab);
    const narrow = narrowView();
    // While the first screen is up on a phone he speaks from the bottom edge: the sentence and the pictures stay in view.
    const under = narrow && tab === 'home' && !pitch.classList.contains('is-away');
    const spot = standing && !under && !(narrow && tab !== 'home') ? (narrow ? PHONE_PERCH : tab === 'home' && !pitch.classList.contains('is-away') ? corner() : PERCH) : null;
    // Beside the words in the column he hangs his line under him, between them and James.
    const between = spot === PERCH && tab !== 'home' && inColumn(tab, innerWidth, innerHeight);
    scene.rogue.call(true);
    if (spot) scene.rogue.hold(between ? COLUMN_PERCH : spot);
    const inside = spot && ![PERCH, PHONE_PERCH].includes(spot);
    say(line, controls, { spot: between ? COLUMN_PERCH : spot, side: between ? 'below' : 'right', hold, high: tab === 'home' && !under, edge: inside ? pitch.getBoundingClientRect().right : 0 });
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
    } else if (frame) x = tab !== 'work' && inColumn(tab, innerWidth, innerHeight) ? frame.right + away : frame.left - away * 1.45;
    scene?.rogue.visit(Math.min(innerWidth - away, Math.max(away, x)), y, options);
    schedule();
}
const greetable = () => !!scene && !narrowView() && tab === 'home' && tourAt < 0 && !homeOpen && !free && !settings.open && says.hidden && !held.size;
/** The first time round he runs past in person when Nin comes up, and says hello after it. Never in the middle. */
const onHisWay = () => !!scene?.crossing || (cameBy === -Infinity && auto && !over && !laps && stageAt <= ON_STAGE.indexOf('g-wiki') && greetable());
function offerTour() {
    if (onHisWay()) { setTimeout(offerTour, 700); return; }
    if (!greetable()) return;
    chat(ROGUE_LINES.hello, [button('Show me around', () => tour(0)), button('I’m good', () => { remember(); hush(); })], 16000);
}
function welcomeBack() {
    if (onHisWay()) { setTimeout(welcomeBack, 700); return; }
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
    // Not onto his face: somebody may be about to pull his hood back.
    else if (event.target === canvas && !scene?.rogue.hit(event.clientX, event.clientY) && !scene?.hitJames(event.clientX, event.clientY)) scene?.rogue.visit(event.clientX, event.clientY, { hold: 1.5, circle: .07 });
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
    const { phone, column, ...stop } = TOUR[tourAt];
    const { line, spot: place, side, point } = { ...stop, ...(narrowView() ? phone : inColumn(tab, innerWidth, innerHeight) && column) };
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
const FITTED = ['home', 'contact', 'crew', 'build', 'photo', 'style', 'moves', 'on-set'];
const sizes = new ResizeObserver((changes) => {
    markMore();
    // The window and what it holds often change in the same frame, so every change is looked at, not the first.
    if (windowTo && FITTED.includes(tab) && changes.some(({ target }) => target !== scroll)) { resizeWindow(); schedule(); }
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
    const { force } = options, change = () => { pendingTab = null; activateTab(id, options); };
    // A phone has no room beside a window to show it closing.
    if (id !== tab && narrowView() && !windowClosing(panel)) { fadeOver(change, reduce || lowEffects, panel); return; }
    if (force || free || panel.hidden || panelMin.minimized || id === tab) { change(); return; }
    pendingTab = [id, options];
    if (windowClosing(panel)) return;
    panel.inert = true;
    closeWindow(panel, windowClosed);
}
/** The window has closed: on to the tab somebody asked for, or back to what belongs here. */
function windowClosed() {
    const next = pendingTab;
    pendingTab = null;
    if (next) activateTab(...next);
    else {
        showPanel(homeOpen);
        schedule();
    }
}

function activateTab(id, { historyMode = 'push', touring = false, force = false, event, focus = false, piece = false } = {}) {
    focusWindow = focus;
    // A phone shows every piece first. Asked for one piece, or on the tour, it goes straight to it.
    if (id === 'work' && (id !== tab || force)) overview = !piece && !touring;
    if (id === 'home') closeCard();
    showCharacterMenu(false);
    if (!touring && tourAt >= 0) leaveTour();
    else if (!touring && id !== tab) hush();
    if (!force && revision && id === tab) {
        if (id === 'passion') enterRoof();
        if (free) setFree(false);
        if (!windowClosing(panel)) showPanel();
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
        else if (tab === 'home' && homeOpen) closeCard(true);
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
        touch = e.touches.length === 1 && !free && !e.target.closest('button, a, input, textarea, .is-strip')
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
let drag = null, dragged = false, pulling = null;
/* Pull on him and his hood comes down. A tap still opens his card: only a pointer that travels up or down is a pull. */
canvas.addEventListener('pointerdown', (event) => {
    if (free || computerMode || !event.isPrimary || event.button || !scene?.hitJames(event.clientX, event.clientY)) return;
    pulling = { id: event.pointerId, y: event.clientY, x: event.clientX, on: false };
});
canvas.addEventListener('pointermove', (event) => {
    if (pulling?.id !== event.pointerId) return;
    const by = event.clientY - pulling.y;
    if (!pulling.on) {
        if (Math.abs(by) < 7 || Math.abs(by) < Math.abs(event.clientX - pulling.x)) return;
        pulling.on = true;
        // It is not a swipe to the next tab either.
        touch = null;
        canvas.setPointerCapture(event.pointerId);
        canvas.classList.add('is-pulling');
        showCharacterMenu(false);
    }
    scene?.pullHood(by);
    pulling.y = event.clientY;
    schedule();
});
function letGo(event) {
    if (pulling?.id !== event.pointerId) return;
    if (pulling.on) {
        scene?.wardrobe.letGo();
        canvas.classList.remove('is-pulling');
        nameHood();
        schedule();
        // The click that comes after a pull is not a tap on him.
        dragged = true;
        setTimeout(() => { dragged = false; }, 60);
    }
    pulling = null;
}
// A finger that has hold of him does not scroll the page: without this the browser takes the pull away after a few pixels.
canvas.addEventListener('touchmove', (event) => { if (pulling && event.cancelable) event.preventDefault(); }, { passive: false });
canvas.addEventListener('pointerup', letGo);
canvas.addEventListener('pointercancel', letGo);
canvas.addEventListener('pointerdown', (event) => {
    if (!free) return;
    dragged = false;
    canvas.setPointerCapture(event.pointerId);
    drag = { originX: event.clientX, originY: event.clientY, x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointermove', (event) => {
    if (!free) {
        canvas.classList.toggle('computer-hover', !!(scene?.hitComputer(event.clientX, event.clientY) || scene?.rogue.hit(event.clientX, event.clientY) || scene?.hitShrine(event.clientX, event.clientY) || scene?.company(event.clientX, event.clientY) || scene?.reel.hit(event.clientX, event.clientY)));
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
    if (computerMode || (dragged && !free)) return;
    if (prepared && scene?.hitComputer(event.clientX, event.clientY)) enterComputer(event);
    else if (free) {
        if (dragged) return;
        // He goes and opens it. Where he cannot, it is simply a door.
        if (scene?.hitRift(event.clientX, event.clientY)) { if (!scene.openDoor(() => go('passion', { event }))) go('passion', { event }); schedule(); }
        else if (scene?.hitThrone(event.clientX, event.clientY)) go('on-set', { event });
    } else if (scene?.rogue.hit(event.clientX, event.clientY)) pokeRogue(event);
    else if (scene?.hitShrine(event.clientX, event.clientY)) swapRogue(event);
    else if (scene?.hitJames(event.clientX, event.clientY)) strike(event);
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

/** The tab the window was last placed for. */
let posedFor = null;
function resizeWindow(fitDetail = false) {
    const narrow = innerWidth <= 760 || innerWidth / innerHeight < .8;
    const notch = narrow ? headerRoom() : 0;
    dockTop = tabBar.getBoundingClientRect().top;
    windowTo = windowPose(tab, innerWidth, innerHeight, notch);
    // These are exactly as tall as what they hold: nothing is cut at the lower edge, and none stands half empty.
    const under = narrow && UNDER_HIM.includes(tab) && homeDetail.hidden, foot = dockTop - 12;
    if (narrow && tab === 'home' && !under) windowTo[1] = 100 + notch + windowTo[3] / 2;
    if ((FITTED.includes(tab) || under) && !panel.hidden) {
        const top = under ? 100 + notch : windowTo[1] - windowTo[3] / 2, held = [...scroll.children].filter((node) => node.offsetHeight).at(-1);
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
    // Coming from there the next window opens at its own size, and does not shrink out of the whole room.
    if (!windowFrom || tab === 'work' || posedFor === 'work' || (fitDetail && narrow && tab === 'home')) {
        windowFrom = windowTo.map((value) => ({ value, velocity: 0 }));
        // It has that size now and not at the next frame: the wall is measured on it, and the last tab's window was narrow.
        Object.assign(panel.style, { width: `${windowTo[2]}px`, height: `${windowTo[3]}px` });
    }
    posedFor = tab;
    hangWall();
    positionHomeDetail();
    fitRoom();
}
/** A phone: the room is as large as the space from under his name to above the words, or above the open window. */
function fitRoom() {
    if (!scene || !windowTo || !narrowView()) return;
    const open = UNDER_HIM.includes(tab) && homeDetail.hidden && !panel.hidden && !panelMin.minimized;
    const words = open ? windowTo[1] - windowTo[3] / 2 : tab === 'home' && !homeOpen ? pitch.offsetTop : innerHeight * .63;
    // The ways to reach him fill most of a phone. There the three of them stand on the upper edge of that card, whole.
    const card = open && tab === 'contact';
    scene.stand(94 + headerRoom(), words - (card || innerHeight < 720 ? 10 : open || homeOpen ? 50 : 20), card ? .36 : .56, !homeOpen);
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
    // It opens the moment it is in view, once.
    if (!panel.inert) {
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
    if (!frameId && !document.hidden && !onStage && !room && windowFrom) frameId = requestAnimationFrame(frame);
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
        // The keys under his words step aside while the ninja runs past them.
        root.classList.toggle('is-crossed', scene.crossing);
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
        if (document.body.classList.contains('is-ripping') !== scene.ripping) document.body.classList.toggle('is-ripping', scene.ripping);
        if (!computerMode && !room && !settings.open) playPad();
        // The film plays in the page while the room loads. The room opens when everybody is in and has that film on its wall.
        if (!root.classList.contains('room-up') && (scene.ready || tab !== 'home' || ms > 6000)) {
            scene.open();
            root.classList.add('room-up');
            // The small pictures of the work come while nothing else is asked for, so the first visit to Work has them.
            if (!navigator.connection?.saveData) setTimeout(() => { for (const { thumb } of WORK_PROJECTS) new Image().src = thumb; }, 1500);
        }
        // Under his shoes, like a name plate, and never on the tab bar.
        const anchor = !free && scene.jamesMarker(-.02);
        if (anchor) anchor.y = Math.min(anchor.y, dockTop - 42);
        // On a phone the open panel starts right under him. His tag waits until there is room for it above the title,
        // and the lowest button of his ring stays above it too.
        const panelTop = tab === 'home' && homeOpen && narrowView() ? windowTo[1] - windowTo[3] / 2 : Infinity;
        hint.hidden = !anchor || anchor.y + 36 > panelTop;
        const name = homeOpen || tab !== 'home' ? 'James' : mouse.matches ? 'Click or pull him' : 'Tap or pull him';
        if (hint.textContent !== name) hint.textContent = name;
        if (!anchor && !menu.hidden) showCharacterMenu(false);
        place(hint, anchor);
        if (!menu.hidden && anchor) {
            // Beside him from his shoulders down, on the side with room for it, and clear of the window under him on a phone.
            const low = scene.jamesMarker(0), high = scene.jamesMarker(1), unit = low.y - high.y, side = unit * .30 + 14, wide = menu.offsetWidth;
            const x = high.x + side + wide > innerWidth - 12 ? high.x - side - wide : high.x + side;
            const y = Math.min(low.y - unit * 1.24, panelTop - menu.offsetHeight - 14, dockTop - menu.offsetHeight - 14);
            // On the smallest phone the card takes the whole page. Its Menu lists the same five.
            if (y < 76 && panelTop < innerHeight) showCharacterMenu(false);
            else place(menu, { x: Math.max(12, x), y: Math.max(76, y) });
        }
        const throne = free && scene.throneMarker();
        throneEntry.hidden = !throne;
        place(throneEntry, throne);
        const plaque = prepared && scene.inspirationMarker();
        inspiration.hidden = !plaque;
        place(inspiration, plaque);
        const statue = !reduce && tab === 'work' && scene.shrineMarker();
        rogueSwap.hidden = !statue;
        // It says what to do for a few seconds, once. After that he is there to be found.
        if (statue && !statue.aside) tagSince ??= time;
        rogueSwap.classList.toggle('is-aside', !!statue?.aside || time - tagSince > TAG_FOR);
        place(rogueSwap, statue);
        const names = scene.crewMarkers();
        castLabelBox.hidden = !names.length;
        castLabels.forEach((label, i) => {
            label.hidden = !names[i];
            if (!names[i]) return;
            // Nobody's name leaves the screen.
            const half = label.offsetWidth / 2 + 5;
            names[i].x = Math.min(innerWidth - half, Math.max(half, names[i].x));
            names[i].y = Math.min(names[i].y, dockTop - label.offsetHeight - 3);
            names[i].half = half;
        });
        clearName(names, CREW_ROLES.find(({ name }) => name === 'Rogue').actor, castLabels[0].offsetHeight + 2);
        castLabels.forEach((label, i) => place(label, names[i]));
        drawCount++;
    }
    drawWindow(dt);
    drawPitch();
    tickNumbers();
    if (!reduce || computerMode === 'entering' || computerMode === 'leaving') schedule();
}
let wasNarrow = narrowView();
function resize() {
    const narrow = narrowView();
    // The two shapes of Work are built differently.
    if (narrow !== wasNarrow && tab === 'work') work();
    wasNarrow = narrow;
    resizeWindow();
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
