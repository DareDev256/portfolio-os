/* The front page: a canvas of the void behind three ways to reach him. The words and links are in the page itself and need none of this. */

import { makeSystem } from './system.js';
import { makeTable } from './table.js';

// Links people still have to the tabs of the page before this one (/#play, /#work) open them where they live now.
if (/^#(home|work|crew|build|play|computer|powers|moves)\b/.test(location.hash)) location.replace(`/room${location.hash}`);

const canvas = document.getElementById('void'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let space = null, table = null;
const system = reduce ? null : makeSystem(document.getElementById('system'), { ask: (name) => space.ask(name) });
try { space = (await import('./scene.js')).makeVoid(canvas, { reduce, system, save: (count) => table?.save(count) }); } catch { /* No 3D here: the picture takes its place. */ }
if (!space || reduce) document.body.dataset.void = 'still';

if (space) {
    let old = 0, running = false, slow = 0, sharp = Math.min(devicePixelRatio || 1, 2);
    const sign = document.querySelector('.tdots'), fit = () => { const { left, top, width } = sign.getBoundingClientRect(); space.sign((left + width * .24) / innerWidth * 2 - 1, 1 - (top + width * .30) / innerHeight * 2); space.resize(innerWidth, innerHeight, sharp); if (!running) space.draw(); };
    const at = ({ clientX, clientY }) => [clientX / innerWidth * 2 - 1, 1 - clientY / innerHeight * 2];
    /** The page follows him: dark, his sign, and open. The words come once there is somewhere for them to be. */
    const say = () => {
        const now = space.stage() || 'open';
        if (document.body.dataset.void !== now) document.body.dataset.void = now;
        if (now === 'open' && system?.open) { const [x, y] = space.reached(); system.follow((x + 1) / 2 * innerWidth, (1 - y) / 2 * innerHeight); }
        table?.frame();
    };
    function frame(now) {
        if (!running) return;
        const dt = Math.min(.05, (now - old) / 1000);
        // A machine that cannot keep up gets fewer dots, not fewer pictures.
        slow = now - old > 24 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 45 && sharp > 1) { sharp = Math.max(1, sharp - .5); slow = 0; fit(); }
        old = now;
        space.update(dt);
        say();
        space.draw();
        requestAnimationFrame(frame);
    }
    const go = () => { if (running || reduce || document.hidden) return; running = true; old = performance.now(); requestAnimationFrame(frame); };
    fit();
    addEventListener('resize', fit);
    document.addEventListener('visibilitychange', () => { if (document.hidden) running = false; else go(); });
    space.load.then(async () => {
        space.update(.016);
        await space.compile();
        // Long enough for space to come to rest on its first side and for the ninja's cloak to hang.
        for (let i = 0; i < 300; i++) space.update(1 / 60);
        // He learns what he can do while the small pi still turns in the dark, so nothing stutters once he is there.
        await space.learn();
        space.open();
        say();
        space.draw();
        go();
        document.body.dataset.moves = 'ready';
        if (!reduce) table = makeTable(space, system);
    }).catch((error) => { document.body.dataset.void = 'still'; console.warn('The void stays a picture', error); });

    let from = null;
    canvas.addEventListener('pointerdown', (event) => {
        // Somebody in a hurry goes straight in.
        if (space.stage()) { space.skip(); return; }
        if (space.game) { table.strike(...at(event)); return; }
        from = { x: event.clientX, y: event.clientY, time: event.timeStamp, far: 0 };
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (space.game) return;
        if (!from) { if (event.pointerType === 'mouse') canvas.classList.toggle('is-on', space.over(...at(event))); return; }
        const dx = event.clientX - from.x, dy = event.clientY - from.y, took = Math.max(8, event.timeStamp - from.time) / 1000;
        if (!from.far && Math.hypot(dx, dy) < 6) return;
        if (!from.far) space.grab();
        from.far += Math.hypot(dx, dy);
        const turn = 3.4 / Math.min(innerWidth, innerHeight);
        space.drag(dx * turn / took, dy * turn / took);
        Object.assign(from, { x: event.clientX, y: event.clientY, time: event.timeStamp });
        if (reduce) { space.update(.016); space.draw(); }
    });
    const end = (event) => {
        if (!from) return;
        if (from.far) space.drop(); else if (event.type === 'pointerup' && !reduce) space.tap(...at(event));
        from = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    addEventListener('keydown', (event) => {
        if (space.stage() && (event.key === ' ' || event.key === 'Escape')) { event.preventDefault(); space.skip(); return; }
        if (table?.key(event)) return;
        if (event.key !== ' ' || reduce || event.target.closest?.('a, button')) return;
        event.preventDefault();
        space.perform();
    });
    addEventListener('keyup', (event) => table?.key(event));
    // For the page's own checks.
    window.__void = Object.assign(space, { say });
}
