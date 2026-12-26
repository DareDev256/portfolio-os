/* monitor.js: one wall, and what you pick for it (4.105.0).
 *
 *   1. The rooms. Four views (monitor, crew, reel, call), one per tab, and none of them scrolls. Anchors from
 *      older versions of the page (#gates, #system, #play, #contact) still land somewhere sensible.
 *   2. The rows. Sixteen robots and six films work the same way: a row to pick from, the words that go with
 *      the pick, and the wall. The keys, the arrows over the words and a swipe on the wall all do one thing.
 *   3. The wall. It plays a clip, a still, the agent's log or the repository graph. When the picture changes
 *      its panels turn over, the nearest to your pick first, like the wall in the front room.
 *
 * Every word and link is in index.html, not here, so the page reads completely with scripting off.
 */

import { drawCrew } from './crew.js';

const VIEWS = ['monitor', 'crew', 'reel', 'call'];
/* The caption over the robots shows until the first pick, once per browser. Storage can be blocked (private
 * mode); then it shows again next time, which is the harmless failure. */
const SEEN_COACH = 'jd-coach-seen';
const seen = (k) => { try { return localStorage.getItem(k) === '1'; } catch { return false; } };
const mark = (k) => { try { localStorage.setItem(k, '1'); } catch { /* blocked */ } };
const LEGACY = { gates: 'monitor', work: 'monitor', system: 'monitor', play: 'monitor', contact: 'call', book: 'call', betmetrics: 'monitor', shopbay: 'monitor' };
const LEGACY_SOURCE = { system: 'registry', play: 'manyroads', betmetrics: 'sites', shopbay: 'sites' };
const ACTIVITY = '/data/activity.json';
/* tools/record-agent-feed.sh films a real Claude Code run every morning and writes this file beside the clip.
 * The wall plays that clip only when the file says the run finished cleanly; otherwise it shows the log. */
const AGENT_FEED = '/data/agent-feed.json';
const FIGURES = '/data/figures.json';
/* build-activity reads a 36 hour window. Past that the file describes a day that is over, so the feed says
 * how old it is instead of passing as current. */
const ACTIVITY_STALE_HOURS = 36;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const TURN = 920;

const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

export function hudDate(iso) {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return '';
    return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
}

/** The day something was read or filmed, with its age once it is more than a day and a half old. */
export function dayText(iso, now = Date.now()) {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return '';
    const month = MONTHS[d.getMonth()];
    const days = Math.round((now - d.getTime()) / 86400000);
    return `${d.getDate()} ${month[0]}${month.slice(1).toLowerCase()} ${d.getFullYear()}${days >= 2 ? `, ${days} days ago` : ''}`;
}

/* The agent feed's closing line. Exported so the stale branch is testable without a clock: a feed that cannot
 * admit its age is the bug this page has shipped before (a panel froze on 1 Sep for two months). */
export function activitySummary(data, now = Date.now()) {
    const ageH = (now - new Date(data.generatedAt).getTime()) / 3600000;
    const ran = `${data.ranInWindow} of ${data.jobsWatched} watched jobs wrote a log in ${data.windowHours} h`;
    if (!Number.isFinite(ageH)) return { text: `${ran}, read at an unrecorded time`, stale: true };
    if (ageH < ACTIVITY_STALE_HOURS) return { text: ran, stale: false };
    const age = ageH < 48 ? `${Math.round(ageH)} hours` : `${Math.round(ageH / 24)} days`;
    return { text: `${ran}. Read ${age} ago, not since`, stale: true };
}

/* The label for the filmed run. A recording older than the activity window says so: footage from last week must
 * not read as this morning's. */
export function agentFeedLabel(feed, now = Date.now()) {
    if (!feed || feed.exitCode !== 0) return null;
    const at = new Date(feed.recordedAt).getTime();
    if (!Number.isFinite(at)) return null;
    const ageH = (now - at) / 3600000;
    const date = hudDate(feed.recordedAt);
    if (ageH < ACTIVITY_STALE_HOURS) return date;
    return `${date} · ${ageH < 48 ? `${Math.round(ageH)} H` : `${Math.round(ageH / 24)} DAYS`} OLD`;
}

export function routeFor(hash, sourceIds = []) {
    const [head, rest] = (hash || '').replace(/^#/, '').split('/');
    if (VIEWS.includes(head)) return { view: head, source: head === 'reel' && rest ? rest : null };
    if (sourceIds.includes(head)) return { view: 'monitor', source: head };
    if (LEGACY[head]) return { view: LEGACY[head], source: LEGACY_SOURCE[head] ?? null };
    return { view: 'monitor', source: null };
}

/** Which film of a loop is on the wall at a second of its own time: "0=First|2.87=Second". */
export function markAt(marks, seconds) {
    let name = '';
    for (const one of (marks || '').split('|')) {
        const cut = one.indexOf('=');
        if (cut > 0 && seconds >= Number(one.slice(0, cut)) - .02) name = one.slice(cut + 1);
    }
    return name;
}

/** How far one panel of the wall has turned, 0 to 1, when the whole change is at `turn`. The nearest goes first. */
export function panelTurn(turn, dx, dy) {
    return smooth((turn - Math.min(1, Math.hypot(dx, dy) / 2.1) * .66) / .34);
}

export function initMonitor(doc = document, win = window) {
    const $ = (id) => doc.getElementById(id);
    const wall = $('wall');
    const screen = $('screen');
    const pgm = $('pgm');
    const switcher = $('switcher');
    if (!wall || !screen || !pgm || !switcher) return null;

    const still = $('still');
    const logfeed = $('logfeed');
    const graphfeed = $('graphfeed');
    const onWall = $('onWall');
    const holds = [...doc.querySelectorAll('.hold')];
    const matches = (query) => !!win.matchMedia && win.matchMedia(query).matches;
    const reduce = matches('(prefers-reduced-motion: reduce)');
    const small = matches('(max-width: 760px)');
    const canDraw = !!win.CanvasRenderingContext2D;

    let view = null;
    let up = null;       // the button whose picture is on the wall
    let clip = 0;
    let logTimer = null;
    let held = reduce;   // reduced motion starts on hold: the still is up until somebody presses play

    const play = (v) => { try { v.play()?.catch?.(() => {}); } catch { /* jsdom and very old engines */ } };
    const pause = (v) => { try { v.pause(); } catch { /* not loaded */ } };
    const clipsOf = (b) => (b.dataset.clips || '').split(/\s+/).filter(Boolean);
    const isFilm = (b) => b?.dataset.kind === 'rec' || b?.dataset.kind === 'play';
    const file = (url) => (small && /\/(wall|film)-[^/]+\.mp4$/.test(url) ? url.replace(/\.mp4$/, '-s.mp4') : url);

    const pictures = new Map();
    function pictureOf(b) {
        const url = b.dataset.poster || b.dataset.still;
        if (!url || !win.Image) return null;
        if (!pictures.has(url)) { const img = new win.Image(); img.src = url; pictures.set(url, img); }
        return pictures.get(url);
    }

    /* ---------- the panels ---------- */
    const turnCanvas = $('turn');
    const floor = $('floor');
    let turning = 0;

    /* What the wall shows right now, or null when it is words or a graph and there is nothing to copy. */
    function frameNow() {
        if (!up) return null;
        if (isFilm(up) && pgm.readyState >= 2 && pgm.videoWidth) return pgm;
        const pic = up.dataset.kind === 'still' || isFilm(up) ? pictureOf(up) : null;
        return pic?.complete && pic.naturalWidth ? pic : null;
    }
    function paint(target, pic, flip = false) {
        const c = target.getContext('2d');
        const w = target.width;
        const h = target.height;
        const pw = pic.videoWidth || pic.naturalWidth;
        const ph = pic.videoHeight || pic.naturalHeight;
        const s = Math.max(w / pw, h / ph);
        c.setTransform(1, 0, 0, flip ? -1 : 1, 0, flip ? h : 0);
        c.drawImage(pic, (pw - w / s) / 2, (ph - h / s) / 2, w / s, h / s, 0, 0, w, h);
        c.setTransform(1, 0, 0, 1, 0, 0);
        return target;
    }
    function copyWall() {
        const box = screen.getBoundingClientRect();
        const pic = frameNow();
        if (!canDraw || reduce || !box.width || !box.height) return null;
        const c = doc.createElement('canvas');
        c.width = 960;
        c.height = Math.round(960 * box.height / box.width);
        if (pic) paint(c, pic);
        return c;
    }
    /* `from` is where the change starts, as a fraction of the wall. A panel that has finished turning is left
     * clear, so the wall itself shows through it. */
    function turnPanels(before, from = [.5, 1.1]) {
        if (!before) return;
        win.cancelAnimationFrame(turning);
        const w = turnCanvas.width = before.width;
        const h = turnCanvas.height = before.height;
        const c = turnCanvas.getContext('2d');
        const next = doc.createElement('canvas');
        next.width = w;
        next.height = h;
        const cols = 8;
        const rows = 4;
        const cw = w / cols;
        const ch = h / rows;
        const start = win.performance.now();
        const step = (time) => {
            const at = Math.min(1, Math.max(0, time - start) / TURN);
            const pic = frameNow();
            if (pic) paint(next, pic);
            c.clearRect(0, 0, w, h);
            for (let y = 0; y < rows; y += 1) {
                for (let x = 0; x < cols; x += 1) {
                    const t = panelTurn(at, ((x + .5) / cols - from[0]) * w / h, (y + .5) / rows - from[1]);
                    if (t >= 1) continue;
                    const face = Math.cos(t * Math.PI);
                    const wide = cw * Math.abs(face);
                    c.fillStyle = '#000';
                    c.fillRect(x * cw, y * ch, cw + 1, ch + 1);
                    if (wide < 1) continue;
                    const left = x * cw + (cw - wide) / 2;
                    c.drawImage(face > 0 ? before : next, x * cw, y * ch, cw, ch, left, y * ch, wide, ch);
                    c.fillStyle = `rgba(0,0,0,${(.7 * (1 - Math.abs(face))).toFixed(3)})`;
                    c.fillRect(left, y * ch, wide, ch);
                }
            }
            if (at < 1) turning = win.requestAnimationFrame(step);
            else turnCanvas.hidden = true;
        };
        turnCanvas.hidden = false;
        step(start);
    }
    /* The floor under the wall: the same picture, upside down, very small and soft. */
    function mirror() {
        if (!canDraw || !floor) return;
        const pic = frameNow();
        if (pic) { paint(floor, pic, true); return; }
        const c = floor.getContext('2d');
        c.fillStyle = up ? '#16343a' : '#3a2360';
        c.fillRect(0, 0, floor.width, floor.height);
    }

    /* ---------- the agent's log ---------- */
    let activity = null;
    const activityReady = () => {
        activity ??= fetch(ACTIVITY)
            .then((r) => { if (!r.ok) throw new Error(`${ACTIVITY} -> ${r.status}`); return r.json(); })
            .catch(() => null);
        return activity;
    };
    function line(cells, kind = '') {
        const d = doc.createElement('div');
        d.className = `ln ${kind}`.trim();
        d.append(...cells.map((text) => { const s = doc.createElement('span'); s.textContent = text; return s; }));
        return d;
    }
    function runLog(b) {
        logfeed.replaceChildren();
        logfeed.hidden = false;
        activityReady().then((data) => {
            // The same button can change kind while this was in flight (the filmed run arrives and turns it
            // into a clip), so the kind is checked, not just the button.
            if (up !== b || b.dataset.kind !== 'log') return;
            const rows = [];
            if (!data) {
                // A panel that cannot read its source must not look like a quiet day.
                rows.push(line(['', 'The log could not be read from here.'], 'sum'));
            } else {
                const events = Array.isArray(data.events) ? data.events.slice(0, 5) : [];
                if (!events.length) rows.push(line(['', `Nothing ran in the last ${data.windowHours} hours.`], 'sum'));
                events.forEach((e) => rows.push(line([String(e.time ?? ''), String(e.id ?? ''), String(e.label ?? 'ran')])));
                const sum = activitySummary(data);
                const last = line([`${data.windowHours} h`, sum.text], 'sum');
                if (sum.stale) last.dataset.state = 'stale';
                rows.push(last);
            }
            logfeed.replaceChildren(...rows);
            if (held) { rows.forEach((r) => r.classList.add('on')); return; }
            let i = 0;
            (function next() {
                if (up !== b || i >= rows.length) return;
                rows[i].classList.add('on');
                i += 1;
                logTimer = win.setTimeout(next, 420);
            })();
        });
    }

    /* ---------- the wall ---------- */
    function credit() {
        const tags = up?.dataset.tags ? up.dataset.tags.split('|') : [];
        const text = up?.dataset.marks ? markAt(up.dataset.marks, pgm.currentTime || 0) : tags[clip] || '';
        if (onWall.textContent !== text) onWall.textContent = text;
    }
    function start(url) {
        pgm.src = file(url);
        if (!held) play(pgm);
        credit();
    }
    function put(b, from) {
        if (up === b) return;
        const before = up ? copyWall() : null;
        up = b;
        clip = 0;
        win.clearTimeout(logTimer);
        doc.documentElement.style.setProperty('--light', b.dataset.tint);
        const { kind } = b.dataset;
        const clips = clipsOf(b);
        screen.dataset.kind = kind;
        logfeed.hidden = true;
        graphfeed.hidden = kind !== 'graph';
        still.hidden = kind !== 'still';
        pgm.hidden = !isFilm(b);
        if (isFilm(b)) {
            pgm.poster = b.dataset.poster || '';
            pgm.loop = clips.length === 1 && !b.dataset.hold;
            start(clips[0]);
        } else {
            pause(pgm);
            pgm.removeAttribute('src');
            try { pgm.load(); } catch { /* jsdom */ }
            if (kind === 'still') { still.src = b.dataset.still; still.alt = b.dataset.scene || ''; }
            if (kind === 'log') runLog(b);
            credit();
        }
        pictureOf(b);
        turnPanels(before, from);
        mirror();
    }
    /* Numbers and Call hang something else on the wall, so it stops playing. */
    function rest() {
        up = null;
        pause(pgm);
        win.clearTimeout(logTimer);
        turnCanvas.hidden = true;
        onWall.textContent = '';
        mirror();
    }
    pgm.addEventListener('ended', () => {
        if (!isFilm(up)) return;
        const { hold } = up.dataset;
        const clips = clipsOf(up);
        // The Nin logo is drawn once and then holds: the clip goes back to the held part, not to the start.
        if (hold) { pgm.currentTime = Number(hold); play(pgm); return; }
        if (clips.length < 2) return;
        const before = copyWall();
        clip = (clip + 1) % clips.length;
        start(clips[clip]);
        turnPanels(before, [.5, .5]);
    });
    pgm.addEventListener('timeupdate', () => { if (up?.dataset.marks) credit(); });

    function setHeld(next) {
        held = next;
        holds.forEach((h) => {
            h.setAttribute('aria-pressed', String(held));
            h.setAttribute('aria-label', held ? 'Play the wall' : 'Pause the wall');
        });
        doc.body.classList.toggle('held', held);
        if (!isFilm(up)) return;
        if (held) pause(pgm); else play(pgm);
    }
    holds.forEach((h) => h.addEventListener('click', () => setHeld(!held)));

    /* ---------- the rows ---------- */
    function deck(name, row, attr, panelId) {
        const section = $(name);
        const buttons = [...row.querySelectorAll('[role="tab"]')];
        const ids = buttons.map((b) => b.dataset[attr]);
        const count = section.querySelector('[data-at]');
        let current = null;
        function pick(id, { focus = false } = {}) {
            const n = ids.indexOf(id);
            if (n < 0) return;
            const b = buttons[n];
            const again = current === b;
            const changed = current && !again;
            current = b;
            if (!again) {
                buttons.forEach((x) => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
                ids.forEach((x) => { $(panelId(x)).hidden = x !== id; });
                if (count) count.textContent = pad(n + 1);
                section.querySelector('.copy').scrollTop = 0;
                if (changed && !reduce) { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); }
            }
            if (focus) b.focus({ preventScroll: true });
            if (view !== name) return;
            // The change starts at the panel over the thing you picked.
            const w = wall.getBoundingClientRect();
            const at = b.getBoundingClientRect();
            put(b, w.width ? [(at.left + at.width / 2 - w.left) / w.width, 1.1] : undefined);
        }
        const step = (by, how) => { pick(ids[(ids.indexOf(current.dataset[attr]) + by + ids.length) % ids.length], how); retireCoach(); };
        const columns = () => (win.getComputedStyle(row).gridTemplateColumns || '').split(' ').filter(Boolean).length;
        buttons.forEach((b) => {
            b.addEventListener('click', () => { pick(b.dataset[attr]); retireCoach(); });
            b.addEventListener('pointerenter', () => pictureOf(b));
        });
        section.querySelectorAll('[data-step]').forEach((s) => s.addEventListener('click', () => step(Number(s.dataset.step))));
        return { row, ids, pick, step, columns, get current() { return current && current.dataset[attr]; } };
    }
    const decks = {
        monitor: deck('monitor', switcher, 'src', (id) => `take-${id}`),
        reel: deck('reel', $('films'), 'film', (id) => `film-${id}`),
    };

    const coach = $('coach');
    function retireCoach() {
        if (!coach || coach.hidden || coach.classList.contains('gone')) return;
        mark(SEEN_COACH);
        coach.classList.add('gone');
        win.setTimeout(() => { coach.hidden = true; }, 220);
    }
    if (coach && !seen(SEEN_COACH)) coach.hidden = false;

    /* Left and right choose from anywhere in the room, Space stops the wall. A field, a link and the graph
     * keep their own keys. */
    doc.addEventListener('keydown', (e) => {
        const d = decks[view];
        const on = e.target.closest ? e.target : doc.body;
        if (!d || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || on.closest('input, textarea, dialog, svg')) return;
        const inRow = d.row.contains(on);
        const cols = d.columns();
        let by = { ArrowRight: 1, ArrowLeft: -1 }[e.key] ?? 0;
        if (!by && inRow && cols > 1 && cols < d.ids.length) by = { ArrowDown: cols, ArrowUp: -cols }[e.key] ?? 0;
        if (by) d.step(by, { focus: inRow });
        else if (inRow && (e.key === 'Home' || e.key === 'End')) { d.pick(d.ids.at(e.key === 'Home' ? 0 : -1), { focus: true }); retireCoach(); }
        else if (e.key === ' ' && (inRow || !on.closest('a, button'))) setHeld(!held);
        else return;
        e.preventDefault();
    });

    /* A press on the wall stops and starts it; a swipe goes to the next one. The graph keeps its own presses. */
    let down = null;
    wall.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
    wall.addEventListener('pointerup', (e) => {
        if (!down || !decks[view]) return;
        const dx = e.clientX - down.x;
        const far = Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(e.clientY - down.y);
        down = null;
        if (far) decks[view].step(dx < 0 ? 1 : -1);
        else if (up && isFilm(up)) setHeld(!held);
    });

    /* ---------- the numbers ---------- */
    /* Under the board stand the robots the numbers belong to, two to a column. Pointing at either one lights
     * the other; a press takes you to that robot's work. */
    const cells = [...doc.querySelectorAll('[data-robot]')];
    if (cells.length) {
        const stand = doc.createElement('nav');
        const half = Math.ceil(cells.length / 2);
        stand.className = 'stand';
        stand.setAttribute('aria-label', 'The robots behind the numbers');
        cells.slice(0, half).flatMap((c, i) => [c, cells[i + half]]).filter(Boolean).forEach((cell) => {
            const robot = $(`src-${cell.dataset.robot}`);
            const a = doc.createElement('a');
            const name = doc.createElement('span');
            const { tool, tint } = robot.dataset;
            a.className = 'src';
            a.href = `#${cell.dataset.robot}`;
            Object.assign(a.dataset, { tool, tint });
            name.className = 'name';
            name.textContent = robot.textContent.trim();
            a.append(name);
            stand.append(a);
            [a, cell].forEach((x) => x.style.setProperty('--light', tint));
            const light = (on) => { [a, cell].forEach((x) => x.classList.toggle('is-on', on)); a.classList.toggle('hop', on && !reduce); };
            [a, cell].forEach((x) => ['pointerenter', 'focusin'].forEach((e) => x.addEventListener(e, () => light(true))));
            [a, cell].forEach((x) => ['pointerleave', 'focusout'].forEach((e) => x.addEventListener(e, () => light(false))));
            // The board explains its number when the pointer is on the robot, too.
            a.addEventListener('pointerenter', () => cell.dispatchEvent(new win.Event('pointerenter')));
            a.addEventListener('pointerleave', () => cell.dispatchEvent(new win.Event('pointerleave')));
        });
        $('crew').append(stand);
    }

    /* ---------- the rooms ---------- */
    function route() {
        const r = routeFor(win.location.hash, decks.monitor.ids);
        view = r.view;
        VIEWS.forEach((v) => { const s = $(v); if (s) s.hidden = v !== view; });
        doc.body.dataset.view = view;
        doc.querySelectorAll('.tabs a').forEach((a) => {
            if (a.getAttribute('href') === `#${view}`) a.setAttribute('aria-current', 'page');
            else a.removeAttribute('aria-current');
        });
        const d = decks[view];
        if (d) {
            d.pick(d.ids.includes(r.source) ? r.source : d.current ?? d.ids[0]);
            if (isFilm(up) && !held) play(pgm);
        } else rest();
        win.scrollTo(0, 0);
    }
    win.addEventListener('hashchange', route);
    doc.addEventListener('visibilitychange', () => {
        if (doc.hidden) pause(pgm);
        else if (!held && isFilm(up)) play(pgm);
    });

    /* ---------- call ---------- */
    const copy = $('copy');
    if (copy) {
        copy.addEventListener('click', () => {
            const done = (label) => { copy.textContent = label; };
            const select = () => {
                const r = doc.createRange();
                r.selectNodeContents($('email'));
                const s = win.getSelection();
                s.removeAllRanges();
                s.addRange(r);
                done('Selected');
            };
            try { win.navigator.clipboard.writeText('dev@jamesdare.com').then(() => done('Copied'), select); } catch { select(); }
        });
    }
    const ask = $('ask');
    if (ask && typeof ask.showModal === 'function') {
        doc.querySelectorAll('[data-open-chat]').forEach((b) => b.addEventListener('click', () => {
            ask.showModal();
            const input = ask.querySelector('[data-chat-input]');
            if (input && matches('(min-width: 980px)')) input.focus();
        }));
        doc.querySelectorAll('[data-close-chat]').forEach((b) => b.addEventListener('click', () => ask.close()));
        // A press outside the sheet closes it, and so does an in-page link inside a reply: without that the
        // room changes behind a sheet that stays up.
        ask.addEventListener('click', (e) => {
            if (e.target === ask || e.target.closest?.('a[href^="#"]')) ask.close();
        });
    }

    /* ---------- what is measured ---------- */
    doc.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
    const agent = switcher.querySelector('[data-src="agent"]');
    if (agent?.dataset.clips) {
        fetch(AGENT_FEED)
            .then((r) => (r.ok ? r.json() : null))
            .then((feed) => {
                if (!agentFeedLabel(feed)) return;
                agent.dataset.kind = 'rec';
                const filmed = doc.querySelector('[data-filmed]');
                if (filmed) filmed.textContent = `Filmed ${dayText(feed.recordedAt)}.`;
                if (up === agent) { up = null; put(agent); }
            })
            .catch(() => {});
    }
    const activityLine = doc.querySelector('[data-activity-line]');
    if (activityLine) {
        activityReady().then((data) => {
            if (!data) return;
            const sum = activitySummary(data);
            activityLine.textContent = `${sum.text}.`;
            activityLine.dataset.state = sum.stale ? 'stale' : 'fresh';
        });
    }
    const readAt = doc.querySelector('[data-read-at]');
    if (readAt) {
        fetch(FIGURES)
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => { const day = data && dayText(data.generatedAt); if (day) readAt.textContent = `Last read ${day}.`; })
            .catch(() => {});
    }

    drawCrew(doc);
    setHeld(held);
    decks.reel.pick(decks.reel.ids[0]);
    route();
    if (canDraw) win.setInterval(() => { if (!doc.hidden && up && !held) mirror(); }, 100);

    return { route, pick: decks.monitor.pick, get current() { return decks.monitor.current; }, get held() { return held; } };
}

if (typeof document !== 'undefined' && document.getElementById('screen')) initMonitor();
