/* What is round the game: the keys and buttons, what he has written so far, and where he was last time. */
import { LIFE, FULL, POWERS } from './rules.js';

const KEYS = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }, DOES = { ' ': 'jump', ArrowUp: 'jump', w: 'jump', x: 'strike', j: 'strike', f: 'strike', Enter: 'strike', Shift: 'dash', k: 'dash', c: 'dash' }, SLOT = 'void-pi';

export function makeTable(space, system) {
    const box = document.getElementById('game'), play = document.getElementById('play'), $ = (name) => box.querySelector(name), { body } = document;
    const done = $('.done'), next = $('.next'), life = $('.life'), bar = $('.power i'), calls = $('.calls'), down = new Map();
    life.append(...Array.from({ length: LIFE }, () => document.createElement('i')));
    const buttons = POWERS.map(({ says }, i) => { const one = document.createElement('button'), key = document.createElement('b'); one.type = 'button'; one.hidden = true; one.tabIndex = -1; key.textContent = i + 1; one.append(key, says); one.addEventListener('pointerdown', (event) => { event.preventDefault(); space.input.power = i; }); calls.append(one); return one; });
    const read = () => { try { const { at = 0, best = 0 } = JSON.parse(localStorage.getItem(SLOT)) ?? {}; return { at: Math.max(0, at | 0), best: Math.max(0, best | 0) }; } catch { return { at: 0, best: 0 }; } };
    let kept = read(), was = {};
    play.textContent = kept.best ? 'Keep writing' : 'Play';

    function write(game) {
        // The last of what is written, and the ones on their way.
        const count = game.written, long = innerWidth <= 640 ? 9 : 16, first = Math.max(0, count - long), text = Array.from({ length: count - first }, (_, i) => game.digit(first + i)).join('');
        done.textContent = (first ? '' : '3.') + text.slice(0, -1);
        if (text) { const last = document.createElement('b'); last.textContent = text.at(-1); done.append(last); }
        next.textContent = Array.from({ length: Math.max(0, game.sent - count) }, (_, i) => game.digit(count + i)).join('');
    }
    function tells({ type }, game) {
        if (type === 'left all') return;
        if (type === 'wrote' || type === 'again' || type === 'came') write(game);
        if (type === 'again' || type === 'learned' || type === 'wrote') buttons.forEach((one, i) => { one.hidden = game.written < POWERS[i].at; });
        body.dataset.realm = game.realm();
    }
    const way = () => { const on = [...down.values()].at(-1) ?? 0; space.input.way = space.under ? -on : on; };
    function begin() {
        if (!space.begin(kept.at, tells)) return false;
        body.dataset.play = 'on'; box.hidden = false; was = {}; down.clear();
        document.activeElement?.blur();
        const touch = matchMedia('(pointer: coarse)').matches;
        system.say(kept.at ? { says: `You are at digit ${kept.at}.`, then: 'Pi goes on from here.' } : { says: 'Pi is coming. All of it.', then: touch ? 'Beat the digits and it gets written down.' : 'Arrows run, Space jumps, X hits, Shift dashes.' }, 6500);
        return true;
    }
    function leave() {
        space.leave(); system.clear();
        delete body.dataset.play; delete body.dataset.realm; delete body.dataset.stopped;
        box.hidden = true; play.textContent = 'Keep writing';
    }
    play.addEventListener('click', begin);
    $('#leave').addEventListener('click', leave);
    for (const one of box.querySelectorAll('.pad button')) {
        const { way: to, do: does } = one.dataset;
        one.tabIndex = -1;
        one.addEventListener('contextmenu', (event) => event.preventDefault());
        one.addEventListener('pointerdown', (event) => { event.preventDefault(); one.setPointerCapture(event.pointerId); one.classList.add('is-down'); if (to) { down.set(one, Number(to)); way(); } else space.input[does] = true; });
        for (const end of ['pointerup', 'pointercancel']) one.addEventListener(end, () => { one.classList.remove('is-down'); down.delete(one); way(); });
    }
    addEventListener('blur', () => { down.clear(); if (space.game) way(); });
    return {
        /** A key went down or up. True when the game took it. */
        key(event) {
            if (event.metaKey || event.ctrlKey || event.altKey) return false;
            const name = event.key.length === 1 ? event.key.toLowerCase() : event.key, to = KEYS[name];
            if (!space.game) { if (event.type === 'keydown' && (name === 'ArrowLeft' || name === 'ArrowRight')) { event.preventDefault(); return begin(); } return false; }
            if (to) { event.preventDefault(); if (event.type === 'keydown') { if (!down.has(name)) down.set(name, to); } else down.delete(name); way(); return true; }
            if (event.type !== 'keydown') return false;
            if (name === 'Escape') { leave(); return true; }
            if (event.target.closest?.('#leave') && (name === 'Enter' || name === ' ')) return false;
            if (DOES[name]) { event.preventDefault(); if (!event.repeat) space.input[DOES[name]] = true; return true; }
            if (/^[1-4]$/.test(name)) { space.input.power = Number(name) - 1; return true; }
            return false;
        },
        /** A click in the world is a blow that way. */
        strike(x) { const { him } = space.game, side = Math.sign(x - space.head()[0]) * (space.under ? -1 : 1); if (!him.strike) him.way = side || 1; space.input.strike = true; },
        save(count) { kept = { at: Math.floor(count / 10) * 10, best: Math.max(kept.best, count) }; try { localStorage.setItem(SLOT, JSON.stringify(kept)); } catch { /* Then it is only for now. */ } },
        frame() {
            const { game } = space;
            if (!game) return;
            const { him } = game, full = him.power / FULL, stopped = game.slow > 0;
            if (was.life !== him.life) { was.life = him.life; [...life.children].forEach((one, i) => one.classList.toggle('is-out', i >= him.life)); life.setAttribute('aria-label', `Life: ${him.life} of ${LIFE}`); }
            if (was.full !== full) { was.full = full; bar.style.transform = `scaleX(${full})`; buttons.forEach((one, i) => one.classList.toggle('is-full', him.power >= POWERS[i].cost)); }
            if (was.stopped !== stopped) { was.stopped = stopped; if (stopped) body.dataset.stopped = ''; else delete body.dataset.stopped; }
        },
    };
}
