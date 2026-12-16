/* arcade.js: his games and demos, running inside James OS (4.98.0).
 *
 * Each one is the real site in a frame, not a copy, so it is always the version that is live. A site
 * only opens here when its own headers name jamesdare.com (frame-ancestors) and vercel.json names the
 * site (frame-src); `inside` says both are true. The rest open in their own tab. `tall` is the screen
 * height a game's menus are drawn for; on a shorter monitor it gets that much and is scaled to fit.
 */

export const ARCADE = [
    { id: 'many-roads', title: 'MANY ROADS', go: 'Play', inside: true, tall: 840, src: 'https://playmanyroads.com/?ref=jamesdare',
        line: 'Real-time grid fights across ten real Toronto places.' },
    { id: 'bodies-in-boxes', title: 'BODIES IN BOXES', go: 'Play ↗', inside: false, src: 'https://savv4x.com/play',
        line: 'Survive the whole song. Built for Savv4x. 18+.' },
    { id: 'speed-keys', title: 'SPEED KEYS', go: 'Play', inside: true, src: 'https://passionate-learning.pages.dev/w/keys/',
        line: 'Read the clue, type the tech word, beat the clock.' },
    { id: 'one-lesson', title: 'ONE LESSON', go: 'Run', inside: true, src: 'https://onelesson.jamesdare.com/',
        line: 'Teach one home robot and they all learn.' },
];
export const artOf = ({ id }) => `/assets/arcade/${id}.webp`;
/** Something that can run in here, or undefined. */
export const runs = (id) => ARCADE.find((item) => item.inside && item.id === id);
/** What an address like /os?play=many-roads asks for: 'arcade', the id of something that runs here, or null. */
export function asked(search) {
    const id = new URLSearchParams(search).get('play');
    return id === 'arcade' || runs(id) ? id : null;
}

const node = (tag, attributes = {}, ...children) => {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    el.append(...children);
    return el;
};
// The room around James OS listens for this: Rogue gets out of the way and the room eases off the graphics card.
const tell = (id) => document.dispatchEvent(new CustomEvent('os:play', { detail: { id } }));
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The size the frame is laid out at, and the scale that brings it back to the stage. Phones have their own menus. */
export function screenFor(width, height, tall) {
    if (!tall || width < 700 || height >= tall) return { width: '', height: '', transform: '' };
    const scale = height / tall;
    return { width: `${width / scale}px`, height: `${tall}px`, transform: `scale(${scale})` };
}

let playing = null;

/** Open one of them over the whole desktop, growing out of whatever was tapped. */
export function play(id, from = null) {
    const item = runs(id);
    if (!item || playing) return false;
    const close = node('button', { type: 'button', class: 'play-close' }, 'Close');
    const frame = node('iframe', { title: item.title, allow: 'autoplay; fullscreen; gamepad', allowfullscreen: '' });
    const wait = node('p', { class: 'play-wait', role: 'status' }, 'Loading…');
    const stage = node('div', { class: 'play-stage' }, wait, frame);
    const layer = node('section', { id: 'play-layer', 'data-game': id, role: 'dialog', 'aria-modal': 'true', 'aria-label': item.title },
        node('header', {}, node('strong', {}, item.title),
            node('a', { href: item.src, target: '_blank', rel: 'noopener' }, 'Own tab ↗'), close), stage);
    stage.style.setProperty('--art', `url("${artOf(item)}")`);
    const box = from?.getBoundingClientRect();
    const opener = from?.closest('button, a') ?? from;
    document.body.append(layer);
    const fit = () => Object.assign(frame.style, screenFor(stage.clientWidth, stage.clientHeight, item.tall));
    const sized = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    sized?.observe(stage);
    fit();
    playing = { layer, box, opener, sized };
    close.addEventListener('click', stop);
    close.focus({ preventScroll: true });
    tell(id);
    frame.addEventListener('load', () => {
        if (!frame.src) return;
        wait.remove();
        layer.classList.add('is-running');
        // The keyboard belongs to the game now.
        if (layer.contains(document.activeElement)) frame.focus({ preventScroll: true });
    });
    // The site loads once the move is over, so the move stays smooth.
    const start = () => { if (layer.isConnected) frame.src = item.src; };
    if (still() || !layer.animate) start();
    else layer.animate([grown(box), { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2, .8, .2, 1)' }).finished.then(start, start);
    return true;
}
function grown(box) {
    if (!box?.width) return { transform: 'scale(.94)', opacity: 0 };
    const x = box.left + box.width / 2 - innerWidth / 2, y = box.top + box.height / 2 - innerHeight / 2;
    return { transform: `translate(${x}px, ${y}px) scale(${box.width / innerWidth}, ${box.height / innerHeight})`, opacity: .2 };
}
export function stop() {
    if (!playing) return;
    const { layer, box, opener, sized } = playing;
    playing = null;
    sized?.disconnect();
    // Drop the frame first: the sound stops at once.
    layer.querySelector('iframe').remove();
    layer.classList.remove('is-running');
    layer.inert = true;
    const done = () => layer.remove();
    if (still() || !layer.animate) done();
    else layer.animate([{ transform: 'none', opacity: 1 }, grown(box)], { duration: 190, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' }).finished.then(done, done);
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    tell(null);
}
if (typeof document !== 'undefined') {
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !playing) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        stop();
    }, { capture: true });
}

export function arcadeContent() {
    return node('div', { class: 'arcade' }, ...ARCADE.map((game) => {
        const art = node('img', { src: artOf(game), alt: '', width: 720, height: 450, decoding: 'async' });
        const copy = node('span', { class: 'arcade-copy' }, node('strong', {}, game.title), node('span', {}, game.line));
        const go = node('span', { class: 'arcade-go', 'aria-hidden': 'true' }, game.go);
        if (!game.inside) return node('a', { class: 'arcade-card', 'data-game': game.id, href: game.src, target: '_blank', rel: 'noopener' }, art, copy, go);
        const card = node('button', { type: 'button', class: 'arcade-card', 'data-game': game.id }, art, copy, go);
        card.addEventListener('click', () => play(game.id, art));
        return card;
    }));
}
