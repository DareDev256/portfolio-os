import { systemChime } from './chime.js';
import { parseCrew, textOf } from '../studio/slates.js';
import { TABS, SETTINGS_SCENES, tabId, wrapIndex, swipeDirection, spring, windowPose, activityRows, relativeAge } from './logic.js';
import { HOME, WORK_PROJECTS, COMPUTER, STYLE, MOVES, PHOTO_SHOTS, ROOF, THRONE, CREW_CAST } from './content.js';

const $ = (id) => document.getElementById(id);
const hint = $('james-hint'), menu = $('james-menu'), throneEntry = $('throne-entry'), mute = $('gate-mute'), chime = systemChime();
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

let tab = tabId(location.hash), index = 0, ready = false, scene, figures, crew, rows = [];
let revision = 0, assetError = false, actionVersion = 0, prepared = false, free = false, photoSave;
let tourAt = -1, room = null, roomReady = false;
let frameId = 0, lastFrame = 0, time = 0, windowFrom, windowTo;
let wipeMotion, openMotion;
let drawCount = 0, walkSkipped = false, homeOpen = false;
const settings = $('settings-sheet'), settingsButton = $('gate-settings');
const settingsOptions = settings.querySelector('.settings-options');
const soundOption = button('Sound on', toggleSound, { 'aria-label': 'Mute system chime in settings', 'aria-pressed': 'false' });
const lookOption = button('Free look', () => {
    settings.close();
    setFree(!free);
}, { 'aria-pressed': 'false' });

function toggleSound() {
    const off = chime.toggle();
    for (const control of [mute, soundOption]) {
        control.setAttribute('aria-pressed', String(off));
        control.textContent = off ? 'Sound off' : 'Sound on';
    }
}
mute.addEventListener('click', toggleSound);
settingsOptions.append(...SETTINGS_SCENES.map(([id, label]) => button(label, (event) => {
    settings.close();
    go(id, { event });
})), link('Résumé ↗', '/cv'), soundOption, lookOption);
settingsButton.addEventListener('click', openSettings);
function openSettings() {
    showCharacterMenu(false);
    settingsButton.focus({ preventScroll: true });
    settings.showModal();
}
settings.addEventListener('click', (event) => {
    if (event.target === settings) {
        const bounds = settings.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) settings.close();
    }
});
const walkIn = !reduce && tab === 'home' && (() => {
    const replay = new URLSearchParams(location.search).has('walkin');
    try {
        const first = !sessionStorage.getItem('gate-walkin');
        sessionStorage.setItem('gate-walkin', '1');
        return replay || first;
    } catch {
        return true;
    }
})();
addEventListener('click', () => {
    walkSkipped = true;
    scene?.skipWalk();
}, { capture: true });
window.__gate = {
    get tab() { return tab; },
    get ready() { return ready; },
    go(id) { go(tabId(id)); },
    metrics() { return { ...scene?.info(), frames: drawCount }; },
};
const tabButtons = new Map(TABS.map(([id, title], i) => {
    const node = button('', (event) => {
        go(id, { event });
        if (id === 'work' && event.detail) panel.focus({ preventScroll: true });
    }, { id: `tab-${id}`, role: 'tab', 'aria-controls': panel.id });
    node.replaceChildren(element('small', { 'aria-hidden': 'true' }, number(i)), title);
    tabBar.append(node);
    return [id, node];
}));

function activity() {
    const heading = element('li', { class: 'readout' }, 'Latest activity');
    return rows.length ? element('ul', { class: 'activity' }, heading, ...rows.map(({ at, text }) =>
        element('li', {}, element('span', {}, text), element('time', { datetime: at }, relativeAge(at))))) : null;
}

function openHome(event) {
    if (homeOpen) return;
    homeOpen = true;
    panel.classList.add('boot');
    chime.play(event);
}

menu.append(button('Home', (event) => {
    go('home', { event });
    panel.focus({ preventScroll: true });
}), button('Settings', openSettings, { 'aria-haspopup': 'dialog', 'aria-controls': settings.id }));
function showCharacterMenu(open, restoreFocus = false) {
    menu.hidden = !open;
    hint.setAttribute('aria-expanded', String(open));
    if (open) menu.firstElementChild.focus({ preventScroll: true });
    else if (restoreFocus) hint.focus({ preventScroll: true });
}
function tapJames(event) {
    if (menu.hidden && tab === 'home') {
        openHome(event);
        showPanel();
        drawTour();
    }
    showCharacterMenu(menu.hidden, menu.contains(document.activeElement));
    schedule();
}
hint.addEventListener('click', tapJames);
throneEntry.addEventListener('click', (event) => {
    go('on-set', { event });
    panel.focus({ preventScroll: true });
});
addEventListener('click', (event) => {
    if (!menu.hidden && !menu.contains(event.target) && event.target !== hint && event.target !== canvas)
        showCharacterMenu(false);
});

function home() {
    const bio = element('dl', { class: 'home-bio' }, ...HOME.flatMap(([key, value]) => [
        element('dt', {}, key), element('dd', {}, value),
    ]));
    body.replaceChildren(bio);
    const feed = activity();
    if (feed) body.append(feed);
    if (!ready) body.append(message('Opening the gate…'));
    else if (assetError) body.append(link('Open the Monitor ↗', '/monitor'));
}

const castLabelBox = $('crew-names');
const castLabels = CREW_CAST.map((name) => element('span', {}, name));
castLabelBox.append(...castLabels);
let figuresTask, crewTask, crewIndex = 0, reelPlaying = false, reelTimer;
function requestFigures() {
    if (!figuresTask) figuresTask = json('/data/figures.json').then((data) => {
        figures = data;
        if (tab === 'work') work();
        if (tab === 'crew') showCrew();
    });
}
function work() {
    const project = WORK_PROJECTS[index];
    requestFigures();
    window.clearTimeout(reelTimer);
    const related = project.id === 'g-wiki' ? [link('Watch Me Play Online ↗', 'https://www.youtube.com/channel/UCcqHLdd8nF3PVMWpvTxiCIQ')] : [];
    const details = element('div', { class: 'project-copy' }, element('p', { class: 'readout' }, project.type),
        element('h3', {}, project.title), ...project.detail(figures).map((line) => element('p', {}, line)),
        actions(link(`${project.link.text} ↗`, project.link.href), ...related));
    const media = project.clip
        ? element('video', { poster: project.art, preload: 'none', playsinline: '', muted: '',
            'aria-label': `${project.title} project clip` })
        : element('img', { src: project.art, alt: project.title, decoding: 'async' });
    if (project.clip && reelPlaying) {
        media.muted = true;
        media.src = project.clip;
        media.play().catch(() => {});
    }
    if (reelPlaying) reelTimer = window.setTimeout(() => selectProject(index + 1, false, true), 9500);
    const prev = button('← Prev', () => selectProject(index - 1, true), { 'aria-label': 'Previous project' });
    const next = button('Next →', () => selectProject(index + 1, true), { 'aria-label': 'Next project' });
    const play = button(reelPlaying ? 'Pause' : 'Play', () => {
        reelPlaying = !reelPlaying;
        work();
        body.querySelector('[data-play]').focus({ preventScroll: true });
    }, { 'aria-label': reelPlaying ? 'Pause project reel' : 'Play project reel', 'data-play': '' });
    const closer = actions(prev, play, element('output', {}, `${number(index)} / ${WORK_PROJECTS.length}`), next);
    closer.classList.add('project-nav');
    body.replaceChildren(
        element('article', { class: 'project', 'aria-live': reelPlaying ? 'off' : 'polite' },
            element('div', { class: 'project-screen' }, media, closer), details),
        element('a', { href: '/monitor#reel', class: 'reel-link' }, 'Full reel ↗'),
        element('a', { href: '/monitor', class: 'reel-link' }, 'All projects ↗'),
    );
}
function selectProject(target, focus = false, preserveFocus = false) {
    const before = document.activeElement;
    const label = before?.getAttribute('aria-label');
    const keep = preserveFocus && body.contains(before);
    index = wrapIndex(target, WORK_PROJECTS.length);
    work();
    scroll.scrollTop = 0;
    if (focus || keep) {
        const control = label && [...body.querySelectorAll('button')].find((node) => node.getAttribute('aria-label') === label);
        (control || panel).focus({ preventScroll: true });
    }
}
function showCrew() {
    requestFigures();
    if (!crewTask) {
        crewTask = fetch('/monitor', { headers: { Accept: 'text/html' } })
            .then((r) => r.ok ? r.text() : '')
            .then((html) => parseCrew(new DOMParser().parseFromString(html, 'text/html')))
            .catch(() => [])
            .then((list) => { crew = list; if (tab === 'crew') showCrew(); });
    }
    if (!crew?.length) {
        body.replaceChildren(crew ? link('Open the Monitor ↗', '/monitor') : message('Calling the crew…'));
        return;
    }
    const details = element('article', { class: 'crew-detail', 'aria-live': 'polite' });
    const list = element('div', { class: 'crew-cards', role: 'group', 'aria-label': 'Crew roster' });
    const controls = crew.map(({ role, scene, tint }, i) => {
        const tile = button('', () => select(i), { 'aria-pressed': 'false', 'aria-controls': 'crew-detail' });
        tile.replaceChildren(element('small', {}, role), element('strong', {}, scene));
        tile.style.setProperty('--crew-tint', tint);
        return tile;
    });
    function select(i, focus = false) {
        crewIndex = i;
        const member = crew[i];
        controls.forEach((node, j) => node.setAttribute('aria-pressed', String(i === j)));
        details.replaceChildren(element('p', { class: 'readout' }, member.role), element('h3', {}, member.scene),
            ...[textOf(member.what, figures?.figures), textOf(member.call, figures?.figures)].filter(Boolean)
                .map((line) => element('p', {}, line)),
            link('On the Monitor ↗', `/monitor#${member.id}`));
        const control = controls[i];
        if (focus) control.focus({ preventScroll: true });
        if (control.offsetLeft < list.scrollLeft || control.offsetLeft + control.offsetWidth > list.scrollLeft + list.clientWidth)
            list.scrollLeft = control.offsetLeft;
    }
    list.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        select(wrapIndex(controls.indexOf(event.target) + (event.key === 'ArrowRight' ? 1 : -1), crew.length), true);
    });
    details.id = 'crew-detail';
    list.append(...controls);
    body.replaceChildren(list, details);
    select(crewIndex);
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

function showContact() {
    if (contact.childElementCount) return;
    contact.append(actions(link('Book a call ↗', '/book'), link('Résumé ↗', '/cv'),
        link('GitHub ↗', 'https://github.com/DareDev256'), link('S-Tier ↗', 'https://stiersolutions.ca')));
    contact.append(element('div', { 'data-book-intro': '', 'data-site': 'jamesdare', 'data-theme': 'dark' }, message('Checking times…')));
    const widget = element('script', { src: '/booking/widget.js' });
    widget.addEventListener('error', () => contact.querySelector('[data-book-intro]').replaceChildren(link('Book a call ↗', '/book')));
    document.head.append(widget);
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

function render() {
    const tabIndex = TABS.findIndex(([id]) => id === tab);
    const label = TABS[tabIndex]?.[1] ?? SETTINGS_SCENES.find(([id]) => id === tab)?.[1] ?? 'Passion';
    document.body.dataset.tab = tab;
    showPanel();
    if (tab !== 'home') panel.classList.remove('boot');
    panel.setAttribute('aria-labelledby', tabIndex < 0 ? 'window-title' : `tab-${tab}`);
    $('window-kicker').textContent = tabIndex < 0 ? 'Character file' : `${number(tabIndex)} / ${label}`;
    $('window-title').textContent = label;
    $('tour').hidden = tab !== 'home' || tourAt >= 0;
    contact.hidden = tab !== 'contact';
    body.hidden = tab === 'contact';
    for (const [id, node] of tabButtons) {
        node.setAttribute('aria-selected', String(id === tab));
        node.tabIndex = id === tab || (tabIndex < 0 && id === 'home') ? 0 : -1;
    }
    if (tab === 'home') home();
    if (tab === 'work') work();
    if (tab === 'crew') showCrew();
    if (tab === 'computer') {
        body.replaceChildren(element('div', { class: 'computer-entries' }, ...COMPUTER.map(({ title, href, art }) =>
            element('a', { class: 'computer-entry', href },
                element('img', { src: art, alt: '', decoding: 'async' }),
                element('span', {}, title, element('i', { 'aria-hidden': 'true' }, '↗')),
            ))));
    }
    if (tab === 'style') body.replaceChildren(choiceButtons(STYLE, (id, valid) => scene?.action(id, valid), 'j4'));
    if (tab === 'moves') body.replaceChildren(choiceButtons(MOVES, (id, valid) => scene?.action(id, valid)));
    if (tab === 'contact') showContact();
    if (tab === 'photo') body.replaceChildren(prepared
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
        if (!prepared) body.append(message('Opening the throne…'));
    }
    if (tab === 'build') {
        $('window-title').textContent = 'PiKnight · PROTO 01';
        body.replaceChildren(element('p', { class: 'build-label' }, 'IN THE WORKS'),
            element('p', {}, 'A new body for PiKnight, being prototyped.'));
        const feed = activity();
        if (feed) body.append(feed);
        if (!prepared) body.append(message('Opening the build bay…'));
    }
    drawTour();
}

// The tour only enters a stop when a visitor advances to it.
const TOUR = [['home'], ...WORK_PROJECTS.slice(0, 3).map((_, i) => ['work', i]), ['crew'], ['contact']];
function drawTour() {
    const controls = $('tour-controls');
    controls.hidden = tourAt < 0;
    $('tour').setAttribute('aria-pressed', String(tourAt >= 0));
    $('tour').hidden = tab !== 'home' || tourAt >= 0;
    if (tourAt < 0) { controls.replaceChildren(); return; }
    const floating = tab === 'home' && !homeOpen;
    const parent = floating ? panel.parentElement : scroll;
    if (controls.parentElement !== parent) parent.append(controls);
    controls.classList.toggle('tour-float', floating);
    controls.replaceChildren(element('p', { class: 'readout' }, `Tour ${tourAt + 1} / ${TOUR.length}`),
        actions(...(tourAt ? [button('Back', () => tour(tourAt - 1))] : []),
            ...(tourAt < TOUR.length - 1 ? [button('Next', () => tour(tourAt + 1))] : []),
            button('Exit tour', endTour)));
}
function tour(stop) {
    tourAt = stop;
    const [id, project] = TOUR[tourAt];
    if (project !== undefined) {
        if (tab === 'work') selectProject(project);
        else index = project;
    }
    go(id, { touring: true });
    $('tour-controls').querySelector('button')?.focus();
}
function endTour() {
    tourAt = -1;
    drawTour();
    (tab === 'home' ? $('tour') : tabButtons.get(tab) ?? settingsButton).focus();
}
$('tour').addEventListener('click', () => tourAt < 0 ? tour(0) : endTour());

function showPanel() {
    panel.hidden = tab === 'passion' || (tab === 'home' && !homeOpen);
    panel.inert = panel.hidden || free || !!room;
}

function animateTab() {
    if (reduce) return;
    wipeMotion?.cancel();
    openMotion?.cancel();
    wipeMotion = $('shadow-wipe').animate([
        { transform: 'translateX(-105%) skewX(-14deg)', opacity: .16 },
        { transform: 'translateX(-30%) skewX(-7deg)', opacity: .84, offset: .41 },
        { transform: 'translateX(109%) skewX(9deg)', opacity: .03 },
    ], { duration: 310, easing: 'cubic-bezier(.25,.67,.31,1)' });
    if (!panel.hidden) {
        openMotion = scroll.animate([
            { opacity: 0, transform: 'translateX(8px) scaleY(.96)', offset: 0 },
            { opacity: .47, transform: 'translateX(-4px)', offset: .38 },
            { opacity: .78, transform: 'translateX(2px)', offset: .59 },
            { opacity: 1, transform: 'none', offset: .76 },
            { opacity: 1, transform: 'none' },
        ], { duration: 330, easing: 'steps(1, end)' });
    }
}

function go(id, { historyMode = 'push', touring = false, force = false, event } = {}) {
    if (id === 'home' && event) openHome(event);
    showCharacterMenu(false);
    if (!touring) tourAt = -1;
    if (!force && revision && id === tab) {
        if (id === 'passion') enterRoof();
        if (free) setFree(false);
        showPanel();
        drawTour();
        schedule();
        return;
    }
    const previous = tab;
    const token = ++revision;
    prepared = false;
    tab = id;
    if (previous === 'work' && id !== 'work') {
        reelPlaying = false;
        window.clearTimeout(reelTimer);
    }
    if (previous === 'passion' && id !== 'passion') leaveRoof();
    setFree(false);
    scene?.select(id);
    if (historyMode === 'push' && tabId(location.hash) !== id) history.pushState(null, '', `#${id}`);
    if (id === 'passion') enterRoof();
    render();
    if (previous !== id && id !== 'passion') animateTab();
    scroll.scrollTop = 0;
    resizeWindow();
    if (['work', 'computer', 'photo', 'on-set', 'build'].includes(id) && scene) {
        scene.prepare(id).then(() => {
            if (token !== revision) return;
            prepared = true;
            render();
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
    free = active;
    canvas.classList.toggle('free', free);
    canvas.classList.remove('rift-hover');
    document.body.classList.toggle('free-look-active', free);
    lookOption.setAttribute('aria-pressed', String(free));
    lookOption.textContent = free ? 'Exit free look' : 'Free look';
    $('roam-hint').hidden = !free;
    if (free) showCharacterMenu(false);
    showPanel();
    scene?.controls(free);
    if (free) scene?.prepare('on-set').then(schedule).catch((error) => console.warn('Throne unavailable', error));
    schedule();
}

addEventListener('hashchange', () => go(tabId(location.hash), { historyMode: 'none' }));
addEventListener('popstate', () => go(tabId(location.hash), { historyMode: 'none' }));
let secretProgress = 0;
addEventListener('keydown', (event) => {
    if (settings.open) return;
    if (event.key === 'Escape') {
        if (!menu.hidden) showCharacterMenu(false, true);
        else if (room) go('home');
        else if (tourAt >= 0) endTour();
        else setFree(!free);
        return;
    }
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
        event.target.closest?.('input, textarea, select, [contenteditable]')) return;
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
        const dir = swipeDirection(e.changedTouches[0].clientX - touch[0], e.changedTouches[0].clientY - touch[1]);
        touch = null;
        if (!dir) return;
        if (tab === 'work') selectProject(index + dir);
        else if (surface === canvas) go(TABS[wrapIndex(Math.max(0, TABS.findIndex(([id]) => id === tab)) + dir, TABS.length)][0]);
    }, { passive: true });
    surface.addEventListener('touchcancel', () => { touch = null; });
}
addEventListener('pointermove', (event) => { if (event.pointerType === 'mouse') scene?.point(event.clientX); }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => scene?.point(null));
let drag = null, dragged = false;
canvas.addEventListener('pointerdown', (event) => {
    if (!free) return;
    dragged = false;
    canvas.setPointerCapture(event.pointerId);
    drag = { originX: event.clientX, originY: event.clientY, x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointermove', (event) => {
    if (!free) return;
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
    if (free) {
        if (dragged) return;
        if (scene?.hitRift(event.clientX, event.clientY)) go('passion', { event });
        else if (scene?.hitThrone(event.clientX, event.clientY)) go('on-set', { event });
    } else if (scene?.hitJames(event.clientX, event.clientY)) tapJames(event);
    else {
        showCharacterMenu(false);
        scene?.greet(event.clientX, event.clientY);
    }
});

function resizeWindow() {
    const narrow = innerWidth <= 760 || innerWidth / innerHeight < .8;
    const headerBottom = narrow ? $('cf').getBoundingClientRect().bottom : 0;
    windowTo = windowPose(tab, innerWidth, innerHeight, Math.max(0, headerBottom - 136));
    if (!windowFrom) windowFrom = windowTo.map((value) => ({ value, velocity: 0 }));
}
let alpha = { value: 1, velocity: 0 };
function drawWindow(dt) {
    const [x, y, width, height, rotateY, rotateZ] = windowFrom.map((channel, i) =>
        reduce ? windowTo[i] : spring(channel, windowTo[i], dt, 9.5));
    const offset = scene?.screenOffset(tab) ?? 0;
    const arriving = Math.abs(offset) > innerWidth * .45;
    const opacity = spring(alpha, free || arriving ? 0 : 1, reduce ? 1 : dt, 12);
    if (!panel.hidden) panel.inert = free || !!room || arriving;
    const style = panel.style;
    // Layout is only updated while the spring moves. Text stays real DOM text at every size.
    const set = (key, value) => { if (style[key] !== value) style[key] = value; };
    set('left', `${(x + offset).toFixed(2)}px`); set('top', `${y.toFixed(2)}px`);
    set('width', `${width.toFixed(2)}px`); set('height', `${height.toFixed(2)}px`);
    set('transform', `translate(-50%, -50%) perspective(520px) rotateY(${rotateY.toFixed(2)}deg) rotateZ(${rotateZ.toFixed(2)}deg)`);
    set('opacity', opacity.toFixed(3));
    set('visibility', free && opacity < .002 ? 'hidden' : 'visible');
}

function schedule() {
    if (!frameId && !document.hidden && !room && windowFrom) frameId = requestAnimationFrame(frame);
}
function frame(ms) {
    frameId = 0;
    const frameMs = lastFrame ? ms - lastFrame : 0;
    const dt = frameMs ? Math.min(.05, frameMs / 1000) : .016;
    lastFrame = ms;
    time += dt;
    if (scene) {
        const capture = photoSave;
        photoSave = null;
        const image = scene.draw(time, dt, capture && tab === 'photo' && prepared, frameMs);
        if (image) capture(image);
        const place = (node, marker) => {
            if (!marker) return;
            node.style.left = `${marker.x.toFixed(1)}px`;
            node.style.top = `${marker.y.toFixed(1)}px`;
        };
        const anchor = !free && scene.jamesMarker(.19);
        hint.hidden = !anchor;
        hint.textContent = homeOpen || tab !== 'home' ? 'James' : 'Tap him';
        if (!anchor && !menu.hidden) showCharacterMenu(false);
        place(hint, anchor);
        if (!menu.hidden) place(menu, scene.jamesMarker(.97));
        const throne = free && scene.throneMarker();
        throneEntry.hidden = !throne;
        place(throneEntry, throne);
        const names = scene.crewMarkers();
        castLabelBox.hidden = !names.length;
        castLabels.forEach((label, i) => {
            label.hidden = !names[i];
            place(label, names[i]);
        });
        drawCount++;
    }
    drawWindow(dt);
    if (!reduce) schedule();
}
function resize() {
    resizeWindow();
    const narrow = innerWidth <= 760 || innerWidth / innerHeight < .8;
    scene?.resize(innerWidth, innerHeight, narrow ? Math.max(0, $('cf').getBoundingClientRect().bottom - 136) : 0);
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
canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); location.replace('/monitor'); });

Promise.all([json('/data/agent-feed.json'), json('/data/activity.json')]).then(([feed, activityData]) => {
    rows = activityRows(feed, activityData);
    if (tab === 'home' || tab === 'build') render();
});

async function start() {
    resize();
    go(tab, { historyMode: 'none', force: true });
    if (!window.WebGL2RenderingContext) {
        location.replace('/monitor');
        return;
    }
    try {
        const { createScene } = await import('./scene.js');
        scene = createScene(canvas, reduce, walkIn && !walkSkipped);
        if (!scene) { location.replace('/monitor'); return; }
        resize();
        go(tab, { historyMode: 'none', force: true, touring: tourAt >= 0 });
        assetError = !(await scene.load);
    } catch (error) {
        console.warn('Gate could not start', error);
        assetError = true;
    }
    ready = true;
    if (tab === 'home') home();
    schedule();
}
start();
