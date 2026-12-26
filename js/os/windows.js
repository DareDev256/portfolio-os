/* windows.js: the windows of James OS.
 *
 * Drag one by its bar, bring it forward with a click, send it down to its icon, fill the screen with it, close it.
 * On a phone a window is a sheet over the page and there is one at a time. */
import { openWindow, closeWindow, windowClosing } from '../gate/window-motion.js';
import { el, icon } from './el.js';
import { keepReachable, windowSpot } from './logic.js';

const EASE = 'cubic-bezier(.23, 1, .32, 1)';
const DRAWN = { away: 'M6 17h12', full: 'M5 5h14v14H5z', close: 'm6 6 12 12M18 6 6 18' };

/** `home` is everything behind the windows. `doorOf(id)` is the icon a window goes back to, or null. */
export function makeWindows({ host, home, small = () => false, still = () => false, doorOf = () => null, changed = () => {} }) {
    const all = new Map();
    let front = 1;
    const shown = () => [...all.values()].filter(({ node }) => !node.hidden && !windowClosing(node));
    const top = () => shown().sort((a, b) => b.level - a.level)[0] ?? null;
    const place = (one) => { one.node.style.transform = one.full || small() ? '' : `translate(${one.x}px, ${one.y}px)`; };
    const settle = () => {
        home.inert = small() && shown().length > 0;
        changed([...all.keys()]);
    };
    function raise(one) {
        one.level = front += 1;
        one.node.style.zIndex = one.level;
        for (const other of all.values()) other.node.classList.toggle('is-front', other === one);
    }
    function forward(one) {
        raise(one);
        one.node.focus({ preventScroll: true });
        settle();
    }
    // From one box to another without laying anything out in between.
    function glide(node, from, to, done) {
        if (still() || !node.animate) { done?.(); return; }
        const shape = (box) => `translate(${box.x}px, ${box.y}px) scale(${box.w}, ${box.h})`;
        node.animate([{ transformOrigin: '0 0', transform: shape(from), opacity: from.o ?? 1 }, { transformOrigin: '0 0', transform: shape(to), opacity: to.o ?? 1 }],
            { duration: 220, easing: EASE }).finished.then(done, done);
    }
    const boxOf = (node) => { const { left, top: y, width, height } = node.getBoundingClientRect(); return { left, y, width, height }; };

    function fill(one) {
        const was = boxOf(one.node);
        one.full = !one.full;
        one.node.classList.toggle('is-full', one.full);
        one.fullButton.setAttribute('aria-pressed', String(one.full));
        one.fullButton.setAttribute('aria-label', one.full ? 'Back to its size' : 'Fill the screen');
        place(one);
        const now = boxOf(one.node), rest = { x: one.full ? 0 : one.x, y: one.full ? 0 : one.y, w: 1, h: 1 };
        glide(one.node, { x: rest.x + was.left - now.left, y: rest.y + was.y - now.y, w: was.width / now.width, h: was.height / now.height }, rest);
    }
    const door = (one) => {
        const at = doorOf(one.id)?.getBoundingClientRect(), box = boxOf(one.node);
        const x = one.full ? 0 : one.x, y = one.full ? 0 : one.y;
        return at && { x: x + at.left + at.width / 2 - box.left - box.width * .05, y: y + at.top - box.y, w: .1, h: .1, o: 0 };
    };
    function send(one) {
        const to = door(one);
        const gone = () => { one.node.hidden = true; settle(); };
        doorOf(one.id)?.focus({ preventScroll: true });
        if (to) glide(one.node, { x: one.full ? 0 : one.x, y: one.full ? 0 : one.y, w: 1, h: 1 }, to, gone); else gone();
    }
    function bring(one) {
        if (one.node.hidden) {
            one.node.hidden = false;
            const from = door(one);
            if (from) glide(one.node, from, { x: one.full ? 0 : one.x, y: one.full ? 0 : one.y, w: 1, h: 1 });
        }
        forward(one);
    }
    function close(one) {
        if (!one || windowClosing(one.node)) return;
        const mine = one.node.contains(document.activeElement);
        all.delete(one.id);
        one.node.inert = true;
        closeWindow(one.node, () => { one.node.remove(); one.closed?.(); });
        settle();
        const next = top();
        if (next) raise(next);
        if (mine) (one.opener?.isConnected ? one.opener : doorOf(one.id) ?? next?.node)?.focus({ preventScroll: true });
    }
    function drag(one, bar) {
        let start = null;
        bar.addEventListener('pointerdown', (event) => {
            if (event.button || one.full || small() || event.target.closest('button')) return;
            start = { x: event.clientX - one.x, y: event.clientY - one.y };
            bar.setPointerCapture(event.pointerId);
            one.node.classList.add('is-moving');
        });
        bar.addEventListener('pointermove', (event) => {
            if (!start) return;
            Object.assign(one, keepReachable({ x: event.clientX - start.x, y: event.clientY - start.y }, { w: innerWidth, h: innerHeight }, one.node.offsetWidth));
            place(one);
        });
        const drop = () => { start = null; one.node.classList.remove('is-moving'); };
        bar.addEventListener('pointerup', drop);
        bar.addEventListener('pointercancel', drop);
        bar.addEventListener('dblclick', (event) => { if (!small() && !event.target.closest('button')) fill(one); });
    }
    const tool = (kind, label, run) => {
        const button = el('button', { type: 'button', class: `tool tool-${kind}`, 'aria-label': label }, icon(DRAWN[kind]));
        button.addEventListener('click', run);
        return button;
    };

    // What goes on below the lower edge fades out there, so no line looks cut off.
    const goesOn = (body, content) => {
        const look = () => body.classList.toggle('goes-on', body.scrollHeight - body.clientHeight - body.scrollTop > 6);
        body.addEventListener('scroll', look, { passive: true });
        if (!globalThis.ResizeObserver) return;
        const sizes = new ResizeObserver(look);
        sizes.observe(body);
        sizes.observe(content);
    };

    return {
        /** `make()` gives `{ title, w, h, node, ready, closed }`. Asking for one that is open brings it forward. */
        open(id, make, opener = null) {
            const here = all.get(id);
            if (here) { bring(here); return here; }
            if (small()) for (const other of [...all.values()]) close(other);
            const { title, w = 720, h = 500, node: content, closed, ready } = make();
            const name = el('h2', { id: `window-${id}-name`, class: 'system-title' }, title);
            const one = { id, opener, closed, full: false, level: 0 };
            one.fullButton = tool('full', 'Fill the screen', () => fill(one));
            one.fullButton.setAttribute('aria-pressed', 'false');
            const bar = el('header', { class: 'window-bar' }, name,
                doorOf(id) ? tool('away', 'Minimize', () => send(one)) : null, one.fullButton, tool('close', 'Close', () => close(one)));
            one.node = el('section', { id: `window-${id}`, class: 'os-window system-window', role: 'dialog', 'aria-labelledby': name.id, tabindex: '-1' },
                bar, el('div', { class: 'window-body', 'data-of': id }, content));
            goesOn(one.node.lastElementChild, content);
            Object.assign(one, windowSpot(all.size, { w: innerWidth, h: innerHeight }, { w, h }));
            one.node.style.setProperty('--w', `${one.w}px`);
            one.node.style.setProperty('--h', `${one.h}px`);
            place(one);
            one.node.addEventListener('pointerdown', () => { if (!one.node.classList.contains('is-front')) raise(one); }, { capture: true });
            drag(one, bar);
            all.set(id, one);
            host.append(one.node);
            openWindow(one.node, name);
            forward(one);
            ready?.();
            return one;
        },
        close: (id) => close(all.get(id)),
        /** True when there was one to close. */
        closeTop() {
            const one = top();
            close(one);
            return !!one;
        },
        has: (id) => all.has(id),
        get top() { return top()?.id ?? null; },
        /** The window was resized: nothing may stay out of reach. */
        fit() {
            for (const one of all.values()) {
                Object.assign(one, keepReachable(one, { w: innerWidth, h: innerHeight }, one.node.offsetWidth || one.w));
                place(one);
            }
            settle();
        },
    };
}
