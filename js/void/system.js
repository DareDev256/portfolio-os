/* The system he has to live with. It opens windows beside his head; he reads them and throws them off the page. Whoever is looking may
 * answer for him. Nothing here is needed to use the page, so none of it is read out. */
const SAYS = [
    { says: 'You have a visitor.', then: 'Act natural.', answers: ['OK'] },
    { says: 'Three shadows are copying everything you do.', answers: ['Allow', 'Allow'] },
    { says: 'The ninja wants to fight.', answers: ['Yes', 'Also yes'], asks: 'combo' },
    { says: 'Quest: find out which way is up.', then: 'Failed. There is no up.', answers: ['Fine'] },
    { many: [{ says: 'Reality needs to restart.' }, { says: 'Reality needs to restart.' }, { says: 'Are you still there?' }] },
    { says: 'Rogue has his own pi now.', then: 'He will not shut up about it.', answers: ['Good for him'] },
    { says: 'You are in four dimensions.', then: 'Your visitor is looking at two of them.', answers: ['Wave'], asks: 'frontFlip' },
    { says: 'PiKnight is on guard.', then: 'Nobody asked him to be.', answers: ['Let him'] },
];

export function makeSystem(holder, { ask = () => {} } = {}) {
    let turn = 0, open = [];
    const line = document.createElement('i');
    line.className = 'thread';
    holder.append(line);
    function put({ says, then, answers = [], asks }, nth) {
        const one = document.createElement('div'), add = (tag, text, name = '') => { const part = document.createElement(tag); part.textContent = text; part.className = name; one.append(part); return part; };
        one.className = 'window';
        one.style.setProperty('--nth', nth);
        add('b', 'System');
        add('p', says);
        if (then) add('p', then, 'then');
        if (answers.length) {
            const row = add('div', '', 'answers');
            for (const answer of answers) {
                const button = document.createElement('button');
                button.type = 'button'; button.tabIndex = -1; button.textContent = answer;
                button.addEventListener('click', () => { away(one); if (asks) ask(asks); });
                row.append(button);
            }
        }
        holder.append(one);
        open.push(one);
    }
    function away(one) {
        if (!open.includes(one)) return;
        open = open.filter((other) => other !== one);
        one.classList.add('is-gone');
        setTimeout(() => one.remove(), 420);
        if (!open.length) holder.classList.remove('is-on');
    }
    return {
        /** The next thing it has to say. It answers with what he has to do about it. */
        next() {
            const now = SAYS[turn++ % SAYS.length];
            (now.many ?? [now]).forEach(put);
            holder.classList.add('is-on');
            return now.many ? 'swarm' : 'deal';
        },
        /** His hand went past: the one in front goes. */
        flick() { if (open.length) away(open.at(-1)); },
        clear() { [...open].forEach(away); },
        /** Beside his head (in dots from the top left), on the side away from the middle, and never over the words. */
        follow(x, y) {
            if (!open.length || innerWidth <= 640) return;
            const { offsetWidth: w, offsetHeight: h } = open[0], left = x < innerWidth * .52, gap = 54;
            let to = left ? x - gap - w : x + gap, top = y - h * .5;
            to = Math.max(24, Math.min(innerWidth - w - 24, to));
            top = Math.max(to < 250 ? 150 : 20, Math.min(innerHeight - h - 90, top));
            holder.style.transform = `translate(${to}px, ${top}px)`;
            holder.style.setProperty('--way', left ? -1 : 1);
            const from = left ? w : 0, dx = x - to - from, dy = y - top - 22;
            line.style.transform = `translate(${from}px, 22px) rotate(${Math.atan2(dy, dx)}rad) scaleX(${Math.max(0, Math.hypot(dx, dy) - 26)})`;
        },
        get open() { return open.length; },
        says: SAYS,
    };
}
