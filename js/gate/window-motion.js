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

export function windowClosing(node) {
    return node.dataset.windowMotion === 'close';
}
