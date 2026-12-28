// Rogue at the computer. The screen is live, and he is on your side of the glass: he watches what you
// touch, has something to say about what you open, and if you let him he works the machine for you.
export const OS_LINES = {
    hello: 'You’re on his computer now. Want me to drive?',
    back: 'Where to?',
    turn: 'All yours again.',
    still: 'You stopped. Want me to drive?',
    played: 'Had enough? There’s more in here.',
    open: {
        about: 'That one’s him talking about himself.',
        resume: 'Same guy, on paper.',
        videos: 'His music videos. Turn it up.',
        code: 'His code, out in the open.',
        terminal: 'Type help. Then get curious.',
        arcade: 'He made these. Some run right here. Pick one.',
        contact: 'Say hi. He reads these.',
        stier: 'That’s his studio.',
        'g-wiki': 'That’s where I’m from.',
        'g-fcp': 'He taught an AI to edit in Final Cut.',
        edson: 'Move over the lens on their front page.',
        cars: 'He got close to that one.',
        sites: 'Everybody he builds for.',
        manyroads: 'He made that one. It runs right here.',
        'g-bib': 'Survive the whole song. I dare you.',
        films: 'He’s been at those since 2012.',
        filters: 'Half reps don’t count. I tried.',
    },
};
export const RIDES = [['videos', 'Show me the reel'], ['arcade', 'Play something'], ['contact', 'Reach James']];
const STILL_MS = 25000;

// Page position of something inside the live screen.
export function onPage(frame, box) {
    const k = [frame.width / (frame.clientWidth || frame.width), frame.height / (frame.clientHeight || frame.height)];
    return { x: frame.left + (box.left + box.width / 2) * k[0], y: frame.top + (box.top + box.height / 2) * k[1] };
}

export function makeOsGuide({ iframe, say, hush, fly, point, button, quiet, reduce, playing = () => {} }) {
    const child = iframe.contentWindow, doc = child.document, heard = new Set(), timers = new Set();
    let gone = false, driving = false, nudged = false, busy = false, still = 0, comment = 0;
    const later = (run, ms) => {
        const id = setTimeout(() => { timers.delete(id); if (!gone) run(); }, ms);
        timers.add(id);
        return id;
    };
    const frame = () => {
        const { left, top, width, height } = iframe.getBoundingClientRect();
        return { left, top, width, height, clientWidth: iframe.clientWidth, clientHeight: iframe.clientHeight };
    };
    const icon = (id) => doc.querySelector(`[data-open="${id}"]`);
    const where = (node) => onPage(frame(), node.getBoundingClientRect());
    // Nothing that is already open in front of them.
    const rides = () => RIDES.filter(([id]) => icon(id) && !doc.getElementById(`window-${id}`)).map(([id, label]) => button(label, () => drive(id)));
    const mine = () => button('I’ll drive', hush);

    function offer(line = OS_LINES.back) {
        if (driving || busy) return;
        clearTimeout(comment);
        say(line, [...rides(), mine()], 15000);
    }
    function drive(id) {
        const target = icon(id);
        if (!target || driving) return;
        driving = true;
        hush();
        const at = where(target);
        fly(at.x + 34, at.y - 20, { hold: 2.4, strong: true, circle: .03 });
        // He reaches the icon first. The window opens because he touched it.
        later(() => {
            target.focus({ preventScroll: true });
            target.click();
            heard.add(id);
            later(() => {
                driving = false;
                if (busy) return;
                say(`${OS_LINES.open[id] ?? ''} ${OS_LINES.turn}`.trim(), [button('Keep going', () => offer())], 6500);
            }, 1300);
        }, reduce ? 0 : 950);
    }
    // One nudge a visit. Anyone still for longer than that is reading.
    function rest() {
        clearTimeout(still);
        timers.delete(still);
        if (nudged || quiet) return;
        still = later(() => {
            if (driving || busy) return;
            nudged = true;
            offer(OS_LINES.still);
        }, STILL_MS);
    }
    // Covers and apps alike say what they open.
    const opened = (target) => target.closest?.('[data-open]')?.dataset.open;
    const on = (type, run) => doc.addEventListener(type, run, { capture: true, passive: true });
    on('pointermove', (event) => {
        const f = frame();
        if (event.pointerType === 'mouse') point(f.left + event.clientX, f.top + event.clientY);
        if (heard.size) rest();
    });
    on('pointerdown', (event) => {
        // He keeps out of the way of anyone typing.
        if (driving || event.target.closest?.('input, textarea')) return;
        const f = frame();
        fly(f.left + event.clientX + 62, f.top + event.clientY - 46, { hold: 1.1 });
    });
    on('click', (event) => {
        const id = opened(event.target);
        if (driving || !id) return;
        hush();
        rest();
        if (heard.has(id)) return;
        heard.add(id);
        if (OS_LINES.open[id]) comment = later(() => say(OS_LINES.open[id], [], 4200), 700);
    });
    // A game is running: he clears the screen and says nothing until it is closed.
    const game = (id) => {
        busy = !!id;
        clearTimeout(comment);
        hush();
        playing(id);
    };
    // It can be running before he gets here, when the visitor came straight to it.
    const running = doc.getElementById('play-layer')?.dataset.game;
    if (running) game(running);
    on('os:play', ({ detail }) => {
        const ended = busy && !detail.id;
        game(detail.id);
        if (ended && !quiet) comment = later(() => offer(OS_LINES.played), 500);
    });
    // He waits for the home screen before he opens his mouth, and on a screen too short for his bubble he
    // only speaks when tapped.
    (function ready(tries = 0) {
        if (!icon('arcade')) {
            if (tries < 120) later(() => ready(tries + 1), 500);
        } else later(() => { if (!heard.size && !quiet && !doc.getElementById('window-arcade')) offer(OS_LINES.hello); }, 1600);
    })();
    return {
        poke: () => offer(),
        stop() { gone = true; timers.forEach(clearTimeout); },
    };
}
