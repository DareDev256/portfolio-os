/* The system he has to live with. It opens a window beside him; he looks at it, and it comes apart. His hands stay in his pockets.
 * Whoever is looking may answer for him. Nothing here is needed to use the page, so none of it is read out. */
const SAYS = [
    { says: 'You have a visitor.', then: 'Act natural.', answers: ['OK'] },
    { says: 'Your shadows stopped copying you.', then: 'They have hobbies now.', answers: ['Good'] },
    { kind: 'Quest', says: 'Fit in.', then: 'Declined.', answers: ['Delete'] },
    { says: 'The ninja wants to fight.', then: 'He can try.', answers: ['Let him'], asks: 'surges' },
    { kind: 'Quest', says: 'Find out which way is up.', then: 'Failed. There is no up.', answers: ['Fine'] },
    { many: [{ kind: 'Warning', says: 'Reality needs to restart.' }, { kind: 'Warning', says: 'Reality needs to restart.' }, { says: 'Are you still there?', answers: ['Yes'] }] },
    { says: 'Rogue found a way out.', then: 'It leads further in.', answers: ['Follow him'], asks: 'rogue' },
    { says: 'You are in four dimensions.', then: 'Your visitor is looking at two of them.', answers: ['Turn over'], asks: 'frontFlip' },
    { says: 'Power level: unreadable.', then: 'Hands still in pockets.', answers: ['Show me'], asks: 'rises' },
];
/** For somebody who has been here before. */
const AGAIN = { says: 'You came back.', then: 'The void kept your place.', answers: ['Good'] };
/** After Rogue has had one of them. */
const ATE = { says: 'Rogue ate the last one.', then: 'It was probably fine.', answers: ['Probably'] };
const ACROSS = 9, DOWN = 5;
/** Moves something once and takes it away after. */
const once = (part, frames, how) => { const run = part.animate?.(frames, how); if (run) run.onfinish = () => part.remove(); else part.remove(); };

/** A window comes apart in squares from a spot (in dots on the page), or goes into it. */
export function apart(holder, one, { x, y, wait = 0, into = false } = {}) {
    const box = one.getBoundingClientRect(), w = box.width / ACROSS, h = box.height / DOWN, from = [x ?? box.left + box.width / 2, y ?? box.top + box.height / 2], at = holder.getBoundingClientRect();
    one.classList.add('is-gone');
    one.style.animationDelay = `${wait}ms`;
    setTimeout(() => one.remove(), wait + 260);
    for (let i = 0; i < ACROSS * DOWN; i++) {
        const bit = document.createElement('i'), px = box.left + (i % ACROSS) * w, py = box.top + Math.floor(i / ACROSS) * h, far = Math.hypot(px + w / 2 - from[0], py + h / 2 - from[1]), rise = 30 + (i * 37 % 11) * 7, drift = ((i * 53 % 13) - 6) * 3;
        bit.className = 'bit';
        bit.style.cssText = `left:${px - at.left}px;top:${py - at.top}px;width:${w + .5}px;height:${h + .5}px`;
        holder.append(bit);
        // Eaten, it goes to where he is instead, the nearest first.
        if (into) { once(bit, [{ opacity: 0 }, { opacity: .8, offset: .18 }, { opacity: 1, offset: .75 }, { opacity: 0, transform: `translate(${from[0] - px - w / 2}px, ${from[1] - py - h / 2}px) rotate(${drift * 9}deg) scale(.15)` }], { duration: 340, delay: wait + far * 1.3, easing: 'cubic-bezier(.6, 0, .9, .5)', fill: 'both' }); continue; }
        once(bit, [{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 0, transform: `translate(${drift}px, ${-rise}px) scale(.1)` }], { duration: 620, delay: wait + far * 1.5, easing: 'cubic-bezier(.3, 0, .7, 1)', fill: 'both' });
    }
}

export function makeSystem(holder, { ask = () => {}, again = false } = {}) {
    let turn = again ? -1 : 0, open = [], reach = null, ate = false;
    function put({ kind = 'Notification', says, then, answers = [], asks }, nth) {
        const one = document.createElement('div'), add = (tag, text, name = '') => { const part = document.createElement(tag); part.textContent = text; part.className = name; one.append(part); return part; };
        one.className = 'window';
        one.style.setProperty('--nth', nth);
        add('b', kind);
        add('p', says);
        if (then) add('p', then, 'then');
        if (answers.length) {
            const row = add('div', '', 'answers');
            for (const answer of answers) {
                const button = document.createElement('button');
                button.type = 'button'; button.tabIndex = -1; button.textContent = answer;
                button.addEventListener('click', ({ clientX, clientY }) => { touch(clientX, clientY); if (asks) ask(asks); });
                row.append(button);
            }
        }
        holder.append(one);
        open.push(one);
    }
    /** It comes apart in squares, from where it was touched (in dots on the page) or all at once. */
    function away(one, x, y, wait = 0, into = false) {
        if (!open.includes(one)) return;
        open = open.filter((other) => other !== one);
        if (!open.length) holder.classList.remove('is-on');
        apart(holder, one, { x, y, wait, into });
    }
    /** It breaks, by his look or by a finger on the page: a ring from there, and everything that is open goes, the one in front first. */
    function touch(x = reach?.[0], y = reach?.[1]) {
        if (!open.length) return;
        const at = holder.getBoundingClientRect(), ring = document.createElement('i');
        if (x !== undefined) {
            ring.className = 'ring';
            ring.style.cssText = `left:${x - at.left}px;top:${y - at.top}px`;
            holder.append(ring);
            once(ring, [{ transform: 'translate(-50%, -50%) scale(.1)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.1, .7, .3, 1)' });
        }
        [...open].reverse().forEach((one, i) => away(one, x, y, i * 130));
    }
    return {
        /** The next thing it has to say. */
        next() { const now = ate ? (ate = false, ATE) : turn < 0 ? (turn++, AGAIN) : SAYS[turn++ % SAYS.length]; (now.many ?? [now]).forEach(put); holder.classList.add('is-on'); },
        /** What PiKnight has found: real figures, one window on the other. */
        show(all) { [...open].forEach((one) => away(one)); all.forEach(put); holder.classList.add('is-on'); },
        touch,
        /** Rogue has it, all of it, from where he is on the page. */
        eat(x, y) { if (!open.length) return false; ate = true; [...open].reverse().forEach((one, i) => away(one, x, y, i * 110, true)); return true; },
        /** Where the one in front is, in dots. */
        box: () => open.at(-1)?.getBoundingClientRect() ?? null,
        clear() { [...open].forEach((one) => away(one)); },
        /** Its answer is at a spot beside him (in dots from the top left); the window hangs from there, away from him. */
        follow(x, y) {
            if (!open.length) return;
            reach = [x, y];
            const front = open.at(-1), { offsetWidth: w, offsetHeight: h } = front, button = front.querySelector('.answers button'), bw = button?.offsetWidth ?? 60, edge = innerWidth <= 640 ? 14 : 24;
            // Beside him where there is room for it, over him where there is not.
            const left = Math.max(edge, Math.min(innerWidth - w - edge, innerWidth <= 640 ? x - w * .5 : x - w + 30)), in_ = Math.max(bw / 2 + 12, Math.min(w - bw / 2 - 12, x - left)), top = Math.max(10, y - h + (innerWidth <= 640 ? 12 : 34));
            holder.style.transform = `translate(${left}px, ${top}px)`;
            front.style.setProperty('--answer', `${in_ - bw / 2}px`);
        },
        get open() { return open.length; },
        says: SAYS,
    };
}
