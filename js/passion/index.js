/* index.js: the board of Passion Agent, as a visitor can try it (4.113.0).
 *
 * The rows, the run and the ages stand in passion/index.html, so they read without this file. It adds what moves:
 * she answers when a row is opened or closed, the run plays again, and the morning's film starts. Nothing here talks
 * to a server that can do something. The one file it reads is the date of the film. */
import { dayText } from '../day.js';
import { systemChime } from '../gate/chime.js';
import { LINES, NEXT, atMoment, checked, foundText, openWords, spoken } from './logic.js';

const FILM = '/data/agent-feed.json';
const LOOK = 1150;          // how long she looks before a row closes
const PLAY = 7200;          // how long a run of three minutes takes here
const DONE = [[0, 987.8, 'sine', .022, .08], [.07, 1480, 'sine', .026, .2]];
const TICK = [[0, 740, 'sine', .014, .05]];

export function startBoard(doc = document, win = window) {
    const $ = (id) => doc.getElementById(id);
    const matches = (query) => !!win.matchMedia?.(query).matches;
    const reduce = matches('(prefers-reduced-motion: reduce)');
    const wall = $('wall'), her = $('her'), talk = $('talk'), says = $('says'), left = $('left'), again = $('again'), replay = $('replay'), clock = $('clock'), told = $('told'), sound = $('sound');
    const rows = [...$('rows').children], agents = [...$('graph').querySelectorAll('.agent')];
    const chime = systemChime(win);

    /* ---------- what she says ---------- */
    let quiet = 0;
    function say(line) {
        // On a phone she may have scrolled away: her words come up from the bottom and leave again (css/board.css).
        talk.classList.add('is-speaking');
        win.clearTimeout(quiet);
        quiet = win.setTimeout(() => talk.classList.remove('is-speaking'), 3400);
        if (says.textContent === line) return;
        says.replaceChildren(...line.split(/(?<= )/).map((word, n) => {
            const span = doc.createElement('span');
            span.textContent = word;
            span.style.setProperty('--n', n);
            return span;
        }));
    }

    /* ---------- the wall: 28 panels, never two alike for long. All of them light up when a row closes. ---------- */
    const panels = Array.from({ length: 28 }, (_, n) => {
        const panel = doc.createElement('i');
        panel.style.cssText = `--n: ${n}; --off: ${((n * 5 + (n >> 2) * 3) % 11) / 10}`;
        return panel;
    });
    wall.append(...panels);
    if (!reduce) win.setInterval(() => {
        if (!doc.hidden) panels[Math.floor(Math.random() * panels.length)].style.setProperty('--off', Math.random().toFixed(2));
    }, 260);
    function light() {
        if (reduce) return;
        wall.classList.add('is-lit');
        win.setTimeout(() => wall.classList.remove('is-lit'), 420);
    }

    /* ---------- the rows ---------- */
    const first = rows.map((row) => row.querySelector('.state').textContent);
    const state = new Map(rows.map((row) => [row, 'waiting']));
    const waiting = () => rows.filter((row) => state.get(row) !== 'closed' && state.get(row) !== 'later');
    const fold = (row, open) => { row.querySelector('details').open = open; };

    function count() {
        left.textContent = openWords(waiting().length);
        again.hidden = !!waiting().length;
    }
    function set(row, to, words) {
        state.set(row, to);
        row.classList.remove('is-checking', 'is-closed', 'is-later');
        if (to !== 'waiting') row.classList.add(`is-${to}`);
        row.querySelector('.state').textContent = words;
    }
    // The next row opens by itself, and the button that was just used does not take the focus down with it.
    function onward(row) {
        fold(row, false);
        const next = waiting()[0];
        if (next) fold(next, true);
        const target = next ? next.querySelector('.yes') : again;
        count();
        if (row.contains(doc.activeElement) || doc.activeElement === doc.body) target.focus({ preventScroll: true });
    }
    for (const row of rows) {
        const id = row.dataset.row, details = row.querySelector('details');
        row.querySelector('.do').hidden = false;
        row.querySelector('summary').addEventListener('click', (event) => {
            chime.play(event, TICK);
            if (!details.open && state.get(row) === 'waiting') say(LINES[id].open);
        });
        row.querySelector('.yes').addEventListener('click', (event) => {
            if (state.get(row) !== 'waiting') return;
            set(row, NEXT.waiting, 'Checking');
            say(LINES.checking);
            chime.play(event, TICK);
            win.setTimeout(() => {
                if (state.get(row) !== 'checking') return;
                set(row, NEXT.checking, 'Closed');
                say(waiting().length ? LINES[id].closed : LINES.clear);
                light();
                chime.play(event, DONE);
                onward(row);
            }, LOOK);
        });
        row.querySelector('.later').addEventListener('click', (event) => {
            set(row, 'later', 'Tomorrow');
            say(LINES.later);
            chime.play(event, TICK);
            onward(row);
        });
    }
    again.addEventListener('click', (event) => {
        rows.forEach((row, i) => { set(row, 'waiting', first[i]); fold(row, i === 0); });
        count();
        say(LINES.start);
        chime.play(event, TICK);
        rows[0].querySelector('.yes').focus({ preventScroll: true });
    });

    /* ---------- the run ---------- */
    const times = agents.map(({ dataset: { from, to } }) => ({ from: +from, to: +to }));
    const whole = Math.max(...times.map(({ to }) => to));
    let began = 0, frame = 0;
    function paint(seconds) {
        atMoment(times, seconds).forEach((done, i) => {
            agents[i].style.setProperty('--done', done.toFixed(3));
            agents[i].classList.toggle('is-waiting', done === 0);
        });
        clock.textContent = spoken(seconds);
    }
    function step(now) {
        began ||= now;
        const seconds = Math.min(whole, ((now - began) / PLAY) * whole);
        paint(seconds);
        frame = seconds < whole ? win.requestAnimationFrame(step) : 0;
    }
    function play() {
        win.cancelAnimationFrame(frame);
        began = 0;
        paint(0);
        frame = win.requestAnimationFrame(step);
    }
    if (!reduce) {
        replay.hidden = false;
        replay.addEventListener('click', (event) => { chime.play(event, TICK); play(); });
    }
    for (const agent of agents) agent.addEventListener('click', (event) => {
        for (const one of agents) one.setAttribute('aria-pressed', String(one === agent));
        const [asked, answer] = told.querySelectorAll('dd');
        asked.textContent = agent.dataset.told;
        answer.textContent = agent.dataset.back;
        say(LINES.agent);
        chime.play(event, TICK);
    });
    agents[0].setAttribute('aria-pressed', 'true');

    /* ---------- what starts when it comes into view: the film, and the run once ---------- */
    const video = doc.querySelector('.film video'), saves = !!win.navigator?.connection?.saveData;
    const seen = new WeakSet();
    const watch = win.IntersectionObserver ? new win.IntersectionObserver((entries) => {
        for (const { target, isIntersecting } of entries) {
            if (target === video) {
                if (!isIntersecting) { video.pause(); continue; }
                if (!video.src) video.src = video.dataset.src;
                video.play()?.catch(() => {});
            } else if (isIntersecting && !seen.has(target)) { seen.add(target); play(); }
        }
    }, { threshold: .35 }) : null;
    if (watch && !reduce) {
        if (!saves) watch.observe(video);
        watch.observe($('graph'));
    }
    if (win.IntersectionObserver) new win.IntersectionObserver(([{ intersectionRatio }]) => talk.classList.toggle('is-away', intersectionRatio < .3), { threshold: [.25, .3, .35] }).observe($('host'));
    win.fetch?.(FILM).then((answer) => answer.ok ? answer.json() : null).then((film) => {
        if (!film?.recordedAt) return;
        doc.querySelector('[data-filmed]').textContent = `Filmed ${dayText(film.recordedAt)}`;
        doc.querySelector('[data-found]').textContent = foundText(film.drift);
        const found = checked(film.drift, film.said).map(([name, right, words]) => {
            const row = doc.createElement('div'), what = doc.createElement('dt'), is = doc.createElement('dd'), both = doc.createElement('small');
            both.textContent = words;
            what.append(name, both);
            is.textContent = right ? 'Matched' : 'Behind, corrected';
            is.classList.toggle('is-behind', !right);
            row.append(what, is);
            return row;
        });
        $('checks').replaceChildren(...found);
        $('checks').hidden = !found.length;
    }).catch(() => {});

    /* ---------- she breathes, and leans to where the pointer is ---------- */
    if (!reduce && matches('(hover: hover) and (pointer: fine)')) {
        let aimX = 0, aimY = 0, x = 0, y = 0, live = true;
        win.addEventListener('pointermove', ({ clientX, clientY }) => { aimX = clientX / win.innerWidth - .5; aimY = clientY / win.innerHeight - .5; }, { passive: true });
        doc.addEventListener('visibilitychange', () => { live = !doc.hidden; if (live) win.requestAnimationFrame(sway); });
        const sway = (now) => {
            x += (aimX - x) * .055;
            y += (aimY - y) * .055;
            const breath = Math.sin(now / 1350);
            her.style.transform = `translate3d(${(x * 16).toFixed(2)}px, ${(y * 7 + breath * 1.6).toFixed(2)}px, 0) rotate(${(x * 1.5).toFixed(3)}deg) scale(${(1.012 + breath * .0035).toFixed(4)})`;
            wall.style.transform = `translate3d(${(x * -7).toFixed(2)}px, 0, 0) scale(1.03)`;
            if (live) win.requestAnimationFrame(sway);
        };
        win.requestAnimationFrame(sway);
    }

    sound.hidden = false;
    sound.addEventListener('click', () => {
        const muted = chime.toggle();
        sound.textContent = muted ? 'Sound: off' : 'Sound: on';
        sound.setAttribute('aria-pressed', String(!muted));
    });
    count();
}

if (typeof document !== 'undefined' && document.getElementById('board')) startBoard();
