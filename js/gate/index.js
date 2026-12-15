import { parseCrew } from '../studio/slates.js';
import { TABS, tabId, wrapIndex, swipeDirection, spring, windowPose, activityRows, relativeAge } from './logic.js';
import { HOME, PROJECTS, COMPUTER, STYLE, MOVES, PHOTO_SHOTS, ROOF, THRONE } from './content.js';

const $ = (id) => document.getElementById(id);
const canvas = $('gl'), panel = $('gate-window'), body = $('window-content'), scroll = panel.firstElementChild;
const tabBar = $('tabs'), cards = $('wall-cards'), contact = $('contact'), roof = $('roof');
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
let drawCount = 0;
window.__gate = {
    get tab() { return tab; },
    get ready() { return ready; },
    go(id) { go(tabId(id)); },
    metrics() { return { ...scene?.info(), frames: drawCount }; },
};
const tabButtons = new Map(TABS.map(([id, title], i) => {
    const node = button('', (event) => {
        go(id);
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

let figuresTask, crewTask;
function work() {
    const project = PROJECTS[index];
    if (!figuresTask) figuresTask = json('/data/figures.json').then((data) => {
        figures = data;
        if (tab === 'work') work();
    });
    const related = project.id === 'g-wiki' ? [link('Watch Me Play Online ↗', 'https://www.youtube.com/channel/UCcqHLdd8nF3PVMWpvTxiCIQ')] : [];
    const details = element('div', {}, element('p', { class: 'readout' }, project.type),
        element('h3', {}, project.title), ...project.detail(figures).map((line) => element('p', {}, line)),
        actions(link(`${project.link.text} ↗`, project.link.href), ...related));
    const prev = button('← Prev', () => selectProject(index - 1, true), { 'aria-label': 'Previous project' });
    const next = button('Next →', () => selectProject(index + 1, true), { 'aria-label': 'Next project' });
    const closer = actions(prev, element('output', {}, `${number(index)} / ${PROJECTS.length}`), next);
    closer.classList.add('project-nav');
    body.replaceChildren(
        element('article', { class: 'project', 'aria-live': 'polite' },
            element('img', { src: project.art, alt: project.title, decoding: 'async' }), details),
        closer,
        element('a', { href: '/monitor#reel', class: 'reel-link' }, 'Play the reel ↗'),
        element('a', { href: '/monitor', class: 'reel-link' }, 'All projects ↗'),
    );
    const adjacent = [-1, 1, 2].map((offset) => wrapIndex(index + offset, PROJECTS.length));
    cards.replaceChildren(...adjacent.map((i) => {
        const entry = PROJECTS[i];
        const card = button('', () => selectProject(i, true), {
            class: 'wall-card', 'aria-label': `Open ${entry.title}`,
        });
        card.replaceChildren(element('img', { src: entry.art, alt: '', decoding: 'async' }), element('span', {}, entry.title));
        return card;
    }));
}
function selectProject(target, focus = false) {
    const before = document.activeElement?.getAttribute('aria-label');
    index = wrapIndex(target, PROJECTS.length);
    work();
    scroll.scrollTop = 0;
    if (focus) (before && body.querySelector(`[aria-label="${before === 'Previous project' ? 'Previous project' : 'Next project'}"]`) || panel).focus({ preventScroll: true });
}
function showCrew() {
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
    const list = element('ul', { class: 'crew-list' }, ...crew.map((member) => {
        const role = element('small', {}, member.role);
        role.style.setProperty('--crew-tint', member.tint);
        return element('li', {}, element('a', { href: `/monitor#${member.id}` }, role, member.scene));
    }));
    body.replaceChildren(list);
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
    room = element('iframe', { title: 'Passion’s rooftop', src: `${ROOF}/?room=1#world`, allow: 'autoplay; encrypted-media; fullscreen' });
    const tools = element('div', { class: 'roof-tools' },
        button('‹ Studio · Esc', () => go('home')),
        element('a', { href: `${ROOF}/?warp=1#world` }, 'Open rooftop ↗'));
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
    const label = TABS[tabIndex][1];
    document.body.dataset.tab = tab;
    panel.setAttribute('aria-labelledby', `tab-${tab}`);
    $('window-kicker').textContent = `${number(tabIndex)} / ${label}`;
    $('window-title').textContent = label;
    contact.hidden = tab !== 'contact';
    body.hidden = tab === 'contact';
    cards.hidden = tab !== 'work' || free;
    for (const [id, node] of tabButtons) {
        node.setAttribute('aria-selected', String(id === tab));
        node.tabIndex = id === tab ? 0 : -1;
    }
    const selected = tabButtons.get(tab);
    const bounds = tabBar.getBoundingClientRect(), target = selected.getBoundingClientRect();
    if (target.left < bounds.left || target.right > bounds.right) {
        tabBar.scrollLeft += (target.left + target.width / 2) - (bounds.left + bounds.width / 2);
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
    if (tab === 'style') body.replaceChildren(choiceButtons(STYLE, (id, valid) => id === 'on-set' ? go(id) : scene?.action(id, valid), 'j4'));
    if (tab === 'moves') body.replaceChildren(choiceButtons(MOVES, (id, valid) => scene?.action(id, valid)));
    if (tab === 'passion') body.replaceChildren(actions(button('Enter the rooftop', enterRoof), link('Open rooftop ↗', `${ROOF}/?warp=1#world`)));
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
        body.replaceChildren(element('p', { class: 'readout' }, THRONE.scene),
            element('p', {}, THRONE.what), element('p', {}, THRONE.call));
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
const TOUR = [['home'], ...PROJECTS.slice(0, 3).map((_, i) => ['work', i]), ['crew'], ['computer'], ['contact']];
function drawTour() {
    const controls = $('tour-controls');
    controls.hidden = tourAt < 0;
    $('tour').setAttribute('aria-pressed', String(tourAt >= 0));
    if (tourAt < 0) { controls.replaceChildren(); return; }
    controls.replaceChildren(element('p', { class: 'readout' }, `Tour ${tourAt + 1} / ${TOUR.length}`),
        actions(...(tourAt ? [button('Back', () => tour(tourAt - 1))] : []),
            ...(tourAt < TOUR.length - 1 ? [button('Next', () => tour(tourAt + 1))] : []),
            button('Exit tour', endTour)));
}
function tour(stop) {
    tourAt = stop;
    const [id, project] = TOUR[tourAt];
    if (project !== undefined) index = project;
    go(id, { touring: true });
    $('tour-controls').querySelector('button')?.focus();
}
function endTour() {
    tourAt = -1;
    drawTour();
    $('tour').focus();
}
$('tour').addEventListener('click', () => tourAt < 0 ? tour(0) : endTour());

function go(id, { historyMode = 'push', touring = false, force = false } = {}) {
    if (!touring) tourAt = -1;
    if (!force && revision && id === tab) {
        if (id === 'passion') enterRoof();
        if (free) setFree(false);
        drawTour();
        return;
    }
    const previous = tab;
    const token = ++revision;
    prepared = false;
    tab = id;
    if (previous === 'passion' && id !== 'passion') leaveRoof();
    setFree(false);
    scene?.select(id);
    if (historyMode === 'push' && tabId(location.hash) !== id) history.pushState(null, '', `#${id}`);
    if (id === 'passion') enterRoof();
    render();
    scroll.scrollTop = 0;
    resizeWindow();
    if (['photo', 'on-set', 'build'].includes(id) && scene) {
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
    $('look').setAttribute('aria-pressed', String(free));
    $('look').textContent = free ? 'Character file · Esc' : 'Free look · Esc';
    cards.hidden = tab !== 'work' || free;
    panel.inert = free || !!room;
    scene?.controls(free);
    schedule();
}
$('look').addEventListener('click', () => setFree(!free));

addEventListener('hashchange', () => go(tabId(location.hash), { historyMode: 'none' }));
addEventListener('popstate', () => go(tabId(location.hash), { historyMode: 'none' }));
addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        if (room) go('home');
        else if (tourAt >= 0) endTour();
        else setFree(!free);
        return;
    }
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || event.altKey || event.metaKey || event.ctrlKey ||
        event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    if (tab === 'work' && !tabBar.contains(event.target) && !free) {
        selectProject(index + direction, tab === 'work' && panel.contains(event.target));
    } else {
        const tabIndex = TABS.findIndex(([id]) => id === tab);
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
        else if (surface === canvas) go(TABS[wrapIndex(TABS.findIndex(([id]) => id === tab) + dir, TABS.length)][0]);
    }, { passive: true });
    surface.addEventListener('touchcancel', () => { touch = null; });
}
let drag = null;
canvas.addEventListener('pointerdown', (event) => {
    if (!free) return;
    canvas.setPointerCapture(event.pointerId);
    drag = [event.clientX, event.clientY];
});
canvas.addEventListener('pointermove', (event) => {
    if (!free || !drag) return;
    scene?.controls(true, event.clientX - drag[0], event.clientY - drag[1]);
    drag = [event.clientX, event.clientY];
});
canvas.addEventListener('lostpointercapture', () => { drag = null; });
canvas.addEventListener('click', (event) => {
    if (!free) scene?.greet(event.clientX, event.clientY);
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
    const opacity = spring(alpha, free ? 0 : 1, reduce ? 1 : dt, 12);
    const style = panel.style;
    // Layout is only updated while the spring moves. Text stays real DOM text at every size.
    const set = (key, value) => { if (style[key] !== value) style[key] = value; };
    set('left', `${x.toFixed(2)}px`); set('top', `${y.toFixed(2)}px`);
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
    const dt = lastFrame ? Math.min(.05, (ms - lastFrame) / 1000) : .016;
    lastFrame = ms;
    time += dt;
    drawWindow(dt);
    if (scene) {
        const capture = photoSave;
        photoSave = null;
        const image = scene.draw(time, dt, capture && tab === 'photo' && prepared);
        if (image) capture(image);
        drawCount++;
    }
    if (!reduce) schedule();
}
function resize() {
    scene?.resize(innerWidth, innerHeight);
    resizeWindow();
    schedule();
}
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        cancelAnimationFrame(frameId);
        frameId = lastFrame = 0;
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
        scene = createScene(canvas, reduce);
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
