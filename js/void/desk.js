/* PiKnight's desk. Touch him and what he looks after opens round him: who is here and what each of them is doing this moment, a map of it seen
 * from above, and pi, which somebody has to count. Nothing in it is made up: it is read from the void while it runs. One window is not for
 * visitors, and he is quick. Like the other windows it is a toy, and none of it is read out. */
import { digits } from './pi.js';
import { apart } from './system.js';

export const ENOUGH = 3141, SHUTS = 1.05, HUNGRY = 6;
const LINES = 3, line = () => (innerWidth <= 640 ? 12 : 20);

export function makeDesk(holder, { shuts = () => {} } = {}) {
    const count = digits(); let found = '', open = {}, t = 0, next = 0, draw = 0, secret = false;
    const add = (on, tag, text = '', name = '') => { const part = document.createElement(tag); if (text) part.textContent = text; if (name) part.className = name; on.append(part); return part; };
    function pane(id, title, nth) {
        const one = add(holder, 'div', '', `window pane pane-${id}`); one.style.setProperty('--nth', nth);
        add(one, 'b', title);
        const shut = add(one, 'button', '×', 'shut'); shut.type = 'button'; shut.tabIndex = -1; shut.addEventListener('click', () => close(id));
        return open[id] = { one };
    }
    function close(id, x, y, into = false) { const it = open[id]; if (!it) return; delete open[id]; apart(holder, it.one, { x, y, into }); }
    function map({ sheet, ink }, all) {
        const { clientWidth: w, clientHeight: h } = sheet, sharp = Math.min(2, devicePixelRatio || 1); if (!w || !ink) return;
        if (sheet.width !== Math.round(w * sharp)) { sheet.width = Math.round(w * sharp); sheet.height = Math.round(h * sharp); }
        ink.setTransform(sharp, 0, 0, sharp, 0, 0); ink.clearRect(0, 0, w, h);
        // From above: left is left, and the bottom is whoever is looking.
        const at = ({ x, z }) => [Math.max(8, Math.min(w - 8, w / 2 + x / all.wide * w / 2)), Math.max(8, Math.min(h - 26, (z + 11) / 19 * (h - 26)))];
        ink.strokeStyle = '#5a2bb8'; ink.lineWidth = 1; const [cx, cy] = at({ x: 0, z: 0 });
        for (const r of [.16, .34, .54]) { ink.beginPath(); ink.ellipse(cx, cy, r * w, r * h * .8, 0, 0, Math.PI * 2); ink.stroke(); }
        ink.fillStyle = '#8b4dff'; ink.fillRect(cx - .5 * all.sign / all.wide * w / 2 * 2, cy - 2, all.sign / all.wide * w / 2 * 2, 4);
        ink.font = '600 12px Onest, system-ui, sans-serif'; ink.textBaseline = 'middle';
        for (const one of all.dots) {
            const [x, y] = at(one), big = one.name ? 4 : 3;
            ink.fillStyle = one.name === 'James' ? '#fff' : one.name === 'Rogue' ? '#c78bff' : '#9d7be0';
            if (one.name === 'Rogue') { ink.globalAlpha = .3; ink.beginPath(); ink.arc(x, y, 9, 0, 7); ink.fill(); ink.globalAlpha = 1; }
            ink.beginPath(); ink.arc(x, y, big, 0, 7); ink.fill();
            // Where it is small only the two that matter have their names on it.
            if (one.name && (w > 220 || /^(James|Rogue)$/.test(one.name))) { const left = x > w - 70; ink.textAlign = left ? 'right' : 'left'; ink.fillText(one.name, x + (left ? -9 : 9), y + (one.name === 'PiKnight' ? 12 : 0)); }
        }
        ink.fillStyle = '#fff'; ink.beginPath(); ink.moveTo(w / 2, h - 16); ink.lineTo(w / 2 - 6, h - 6); ink.lineTo(w / 2 + 6, h - 6); ink.fill(); ink.textAlign = 'left'; ink.fillText('You', w / 2 + 11, h - 10);
    }
    return {
        get open() { return Object.keys(open).length; },
        get found() { return found; },
        show() {
            this.clear(); t = 0; draw = 0; secret = true;
            open.who = Object.assign(pane('who', 'Who is here', 0), { rows: null }); open.who.list = add(open.who.one, 'dl');
            open.map = pane('map', 'From above', 1); open.map.sheet = add(open.map.one, 'canvas'); open.map.ink = open.map.sheet.getContext?.('2d');
            open.pi = pane('pi', 'Counting pi', 2); open.pi.line = add(open.pi.one, 'p', '', 'digits'); open.pi.sum = add(open.pi.one, 'p', '', 'then');
            const hush = pane('hush', 'Private', 3).one; add(hush, 'p', 'Why everyone is here'); for (const wide of [92, 78, 55]) add(hush, 'i', '', 'bar').style.width = `${wide}%`;
        },
        clear() { for (const id of Object.keys(open)) close(id); },
        /** What Rogue can reach, once it has been there long enough to be read. */
        box: () => (t > HUNGRY && open.pi && getComputedStyle(open.pi.one).display !== 'none' ? open.pi.one.getBoundingClientRect() : null),
        eat(x, y) { if (!open.pi) return false; close('pi', x, y, true); return true; },
        /** `who()` is [[name, what it is doing]], `where()` is { dots, wide, sign }. */
        update(dt, { who, where }) {
            if (!this.open) return;
            t += dt;
            if (secret && t > SHUTS) { secret = false; if (open.hush) { close('hush'); shuts(); } }
            if (open.pi) {
                if ((next -= dt) < 0 && found.length < ENOUGH) { next = .045; found += count.next().value; const all = `3.${found}`, long = line(), from = Math.max(0, Math.floor((all.length - 1) / long) - LINES + 1) * long, rows = []; for (let i = from; i < all.length; i += long) rows.push(all.slice(i, i + long)); open.pi.line.textContent = rows.join('\n'); open.pi.sum.textContent = found.length < ENOUGH ? `${found.length.toLocaleString('en-CA')} places so far` : 'That is enough.'; }
            }
            if (open.who && (open.who.wait = (open.who.wait ?? 0) - dt) < 0) {
                open.who.wait = .2; const all = who(); open.who.rows ??= all.map(([name]) => { add(open.who.list, 'dt', name); return add(open.who.list, 'dd'); });
                all.forEach(([, doing], i) => { const row = open.who.rows[i]; if (row && row.textContent !== doing) row.textContent = doing; });
            }
            if (open.map && (draw -= dt) < 0) { draw = .03; map(open.map, where()); }
        },
    };
}
