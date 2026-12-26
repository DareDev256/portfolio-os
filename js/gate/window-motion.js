const running = new WeakMap();
const alphabet = '0123456789/+-';

function stop(node) {
    const current = running.get(node);
    if (current) current.timers.forEach(clearTimeout);
    running.delete(node);
    delete node.dataset.windowMotion;
    delete current?.title?.dataset.decode;
}

function play(node, direction, title, onEnd) {
    const replay = node.dataset.windowMotion === direction;
    stop(node);
    if (replay) node.getAnimations(); // Flush the old animation before applying the same state.
    const current = { title, timers: [] };
    running.set(node, current);
    node.dataset.windowMotion = direction;
    if (title && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.hidden && !document.body.classList.contains('gate-low-effects')) {
        const label = title.textContent;
        [130, 162, 194, 226, 258].forEach((delay, step) => {
            current.timers.push(setTimeout(() => {
                if (step === 4 || document.hidden) {
                    delete title.dataset.decode;
                    return;
                }
                title.dataset.decode = [...label].map((letter, i) => i < label.length * step / 4 || /\s/.test(letter)
                    ? letter : alphabet[(i * 7 + step * 3) % alphabet.length]).join('');
            }, delay));
        });
    }
    const animation = node.getAnimations().find(({ animationName }) =>
        animationName === `window-${direction}` || animationName === `window-fade-${direction}`);
    const finish = () => {
        if (running.get(node) !== current) return;
        stop(node);
        onEnd?.();
    };
    if (animation) animation.finished.then(finish, finish);
    else finish();
}

export function openWindow(node, title) {
    play(node, 'open', title);
}

export function closeWindow(node, onEnd) {
    if (node.hidden || document.hidden) {
        stop(node);
        onEnd?.();
    } else {
        play(node, 'close', null, onEnd);
    }
}

/** What is on the screen stays up while `change` sets the next view, and fades into it. `still`: nothing may move. `full` is the
 *  part of the page whose pictures have to be there first: the old view waits for them, a quarter of a second at the most. */
export function fadeOver(change, still = false, full = null) {
    if (still || document.hidden || !document.startViewTransition) { change(); return; }
    document.startViewTransition(() => {
        change();
        const pictures = [...full?.querySelectorAll('img') ?? []].map((img) => img.decode());
        if (pictures.length) return Promise.race([Promise.allSettled(pictures), new Promise((done) => setTimeout(done, 240))]);
    // Another tap before this one is through ends it early, and that is fine.
    }).ready.catch(() => {});
}

export function windowClosing(node) {
    return node.dataset.windowMotion === 'close';
}

export function minimizable(node, title, { bounds, collapse, expand }) {
    const header = title.closest('header');
    const minimize = document.createElement('button');
    const pill = document.createElement('button');
    minimize.type = pill.type = 'button';
    minimize.className = 'window-minimize';
    minimize.setAttribute('aria-label', 'Minimize window');
    minimize.textContent = '−';
    pill.className = 'window-pill';
    pill.setAttribute('aria-controls', node.id);
    pill.setAttribute('aria-expanded', 'false');
    pill.hidden = true;
    header.append(minimize);
    document.querySelector('main').append(pill);

    let minimized = false, anchor;
    function position() {
        if (!anchor || pill.hidden) return;
        const { top, bottom } = bounds();
        const gap = 12;
        const right = Math.max(gap, Math.min(innerWidth - pill.offsetWidth - gap, innerWidth * anchor.right));
        const y = Math.max(top + gap, Math.min(bottom - pill.offsetHeight - gap, innerHeight * anchor.top));
        pill.style.right = `${right}px`;
        pill.style.top = `${y}px`;
    }
    function hide() {
        if (minimized || node.hidden || windowClosing(node)) return;
        const rect = node.getBoundingClientRect();
        anchor = { top: rect.top / innerHeight, right: (innerWidth - rect.right) / innerWidth };
        minimized = true;
        node.inert = true;
        if (node.contains(document.activeElement)) document.activeElement.blur();
        closeWindow(node, () => {
            // A window that simply closes says so, and leaves no pill behind.
            if (collapse() === false) { minimized = false; return; }
            pill.textContent = `${title.textContent} ↗`;
            pill.setAttribute('aria-label', `Expand ${title.textContent}`);
            pill.hidden = false;
            position();
            pill.focus({ preventScroll: true });
        });
    }
    function reset() {
        if (!minimized) return;
        stop(node);
        minimized = false;
        pill.hidden = true;
    }
    header.classList.add('minimizable-header');
    header.addEventListener('click', (event) => {
        if (!event.target.closest('button, a, .project-nav') || minimize.contains(event.target)) hide();
    });
    pill.addEventListener('click', () => {
        reset();
        expand(minimize);
    });
    return {
        hide, reset, position,
        /** What its button does: put the window away for later, or close it. */
        set closes(yes) { minimize.textContent = yes ? '×' : '−'; minimize.setAttribute('aria-label', yes ? 'Close' : 'Minimize window'); },
        get minimized() { return minimized; },
    };
}
