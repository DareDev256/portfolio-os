/* The words of the character select: who it is, the others, and one thing to do. select.js draws them. */
import { ROSTER } from './select.js';

export function makePick(box, { go, step, act, leave }) {
    const part = (name) => box.querySelector(name), name = part('h2'), is = part('.is'), says = part('.says'), rows = part('dl'), list = part('ol'), does = part('.does');
    let here = false, kept = false;
    const out = () => { if (!here) return; if (kept) history.back(); else leave(); };
    const faces = ROSTER.map((one, i) => {
        const item = document.createElement('li'), button = document.createElement('button'), face = Object.assign(document.createElement('img'), { src: `/assets/void/who-${one.id}.webp`, alt: '', width: 96, height: 96, decoding: 'async', loading: 'lazy' });
        button.type = 'button'; button.setAttribute('aria-label', one.name); button.append(face);
        button.addEventListener('click', () => go(i));
        item.append(button); list.append(item);
        return button;
    });
    does.addEventListener('click', act); part('.out').addEventListener('click', out);
    addEventListener('popstate', () => { if (kept) { kept = false; leave(); } });
    return {
        get here() { return here; }, out, step,
        event(what, one) {
            if (what === 'home') { here = false; box.inert = true; delete document.body.dataset.there; return; }
            const write = (all) => rows.replaceChildren(...all.flatMap(([a, b]) => [Object.assign(document.createElement('dt'), { textContent: a }), Object.assign(document.createElement('dd'), { textContent: b })]));
            // He who runs the system shows what it is made of, so his words stay.
            if (what === 'act') { box.dataset.does = one.id; if (one.id === 'knight') write(one.rows); return; }
            if (what === 'rest' && box.dataset.does === 'knight') write(one.rows);
            delete box.dataset.does;
            if (what !== 'pick') return;
            if (!here) { here = true; history.pushState({ void: 'pick' }, ''); kept = true; document.body.dataset.there = 'pick'; box.inert = false; }
            name.textContent = one.name; is.textContent = one.is; says.textContent = one.says; does.textContent = one.does;
            write(one.rows);
            faces.forEach((button, i) => button.setAttribute('aria-pressed', String(ROSTER[i] === one)));
            // The words come again for each of them.
            box.classList.remove('is-new'); void box.offsetWidth; box.classList.add('is-new');
        },
    };
}
