/* The front page: a canvas of the void behind three ways to reach him. The words and links are in the page itself and need none of this. */

import { makeDesk } from './desk.js';
import { makeGuide } from './guide.js';
import { makePick } from './pick.js';
import { makeLoot } from './rogue.js';
import { makeSystem } from './system.js';

// Links people still have to the tabs of the page before this one (/#play, /#work) open them where they live now.
if (/^#(home|work|crew|build|play|computer|powers|moves)\b/.test(location.hash)) location.replace(`/room${location.hash}`);

const canvas = document.getElementById('void'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let space = null, tell = () => {};
// Whether somebody has been here before. It stays in their own browser and says nothing else.
const again = (() => { try { const was = localStorage.getItem('void'); localStorage.setItem('void', '1'); return !!was; } catch { return false; } })();
const system = reduce ? null : makeSystem(document.getElementById('system'), { again, ask: (name) => space.ask(name) });
const desk = reduce ? null : makeDesk(document.getElementById('desk'));
try { space = (await import('./scene.js')).makeVoid(canvas, { reduce, system, desk, tell: (...all) => tell(...all) }); } catch { /* No 3D here: the picture takes its place. */ }
if (!space || reduce) document.body.dataset.void = 'still';

if (space) {
    let old = 0, running = false, slow = 0, sharp = Math.min(devicePixelRatio || 1, 2);
    const sign = document.querySelector('.tdots'), page = (x, y) => [x / innerWidth * 2 - 1, 1 - y / innerHeight * 2], fit = () => { const { left, top, width, height } = sign.getBoundingClientRect(), [x, y] = page(left + width / 2, top + height / 2);  space.resize(innerWidth, innerHeight, sharp); space.sign({ x, y, w: width / innerWidth, perch: page(left + width * .24, top + width * .30) }); if (!running) space.draw(); };
    const at = ({ clientX, clientY }) => [clientX / innerWidth * 2 - 1, 1 - clientY / innerHeight * 2];
    /** The page follows him: dark, his sign, and open. The words come once there is somewhere for them to be. */
    const say = () => {
        const now = space.stage() || 'open';
        if (document.body.dataset.void !== now) document.body.dataset.void = now;
        if (now === 'open' && system?.open) { const [x, y] = space.reached(); system.follow((x + 1) / 2 * innerWidth, (1 - y) / 2 * innerHeight); }
    };
    // Rogue takes the button with his name on it now and then, but never from under somebody's hand.
    const follow = document.getElementById('follow'), loot = makeLoot(follow);
    let mouse = null;
    space.grip = () => {
        const at = loot.home(), { film, there } = document.body.dataset;
        if (!at || film || there || !at[2] || getComputedStyle(follow).visibility !== 'visible' || follow.matches(':hover, :focus') || (mouse && Math.hypot(mouse[0] - at[0], mouse[1] - at[1]) < 190)) return null;
        return page(at[0], at[1]);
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
        if (loot.state !== 'home') { const [x, y] = space.under(); loot.update(dt, [(x + 1) / 2 * innerWidth, (1 - y) / 2 * innerHeight + 20], innerWidth); }
        if (desk?.open) desk.update(dt, { who: space.people, where: space.where });
        space.draw();
        requestAnimationFrame(frame);
    }
    const go = () => { if (running || reduce || document.hidden) return; running = true; old = performance.now(); requestAnimationFrame(frame); };
    // The other side, and the words that go with it.
    const guide = makeGuide(document.getElementById('there'), { visit: (id) => { space.visit(id); still(); }, leave: () => { space.leave(); still(); }, tell: (all) => { space.hall.facts(all); still(); } });
    const still = () => { if (reduce) { for (let i = 0; i < 40; i++) space.update(.05); space.draw(); } };
    const pick = makePick(document.getElementById('pick'), { go: (i) => { space.select.go(i); still(); }, step: (by) => { space.select.step(by); still(); }, act: (name) => { space.select.act(name); still(); }, leave: () => { space.unselect(); still(); } });
    tell = (what, stop) => {
        if (what === 'pick' || what === 'act' || what === 'rest') { pick.event(what, stop); return true; }
        if (what === 'dark') { if (stop) document.body.dataset.dark = 'on'; else delete document.body.dataset.dark; return true; }
        if (what === 'film') { if (stop) document.body.dataset.film = 'on'; else delete document.body.dataset.film; return true; }
        if (what === 'take') { loot.take(); return true; } if (what === 'drop') { loot.drop(); return true; }
        if (what === 'unpick') { pick.event('home'); return true; }
        if (what === 'next') { guide.step(1); return true; } if (what === 'draw') { still(); return true; } guide.event(what, stop); return true; };
    follow.addEventListener('click', () => { if (space.stage()) space.skip(); space.visit(space.places[0].id); still(); });
    for (const [type, on] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]]) sign.addEventListener(type, () => space.warm(on));
    fit();
    document.body.dataset.sign = 'solid';
    addEventListener('resize', () => { loot.reset(); fit(); });
    document.addEventListener('pointerleave', () => { mouse = null; space.eye(); });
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
        // Whoever knows the word does not have to wait for it.
        const word = () => { if (location.hash === '#dark') space.lightsOut(); }; word(); addEventListener('hashchange', word);
    }).catch((error) => { document.body.dataset.void = 'still'; console.warn('The void stays a picture', error); });

    let from = null;
    // Whoever does anything has the page back. Before it does anything else: what they cannot see they did not mean.
    const here = (event) => {
        if (event.type === 'pointermove' || event.type === 'pointerdown') space.eye(...at(event));
        if (event.type === 'pointermove') { const was = mouse; mouse = [event.clientX, event.clientY]; if (!was || Math.hypot(was[0] - mouse[0], was[1] - mouse[1]) < 3) return; }
        // In the dark they only look. Anything else, and the light comes back.
        if (space.dark.on) { if (event.type !== 'pointermove' && space.dark.out) { space.dark.stop(); event.stopPropagation(); if (event.key !== 'Tab') event.preventDefault(); } return; }
        if (space.touch() && event.type !== 'pointermove') { event.stopPropagation(); if (event.key !== 'Tab') event.preventDefault(); }
    };
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'focusin']) addEventListener(type, here, { capture: true, passive: false });
    canvas.addEventListener('pointerdown', (event) => {
        // Somebody in a hurry goes straight in.
        if (space.stage()) { space.skip(); return; }
        from = { x: event.clientX, y: event.clientY, time: event.timeStamp, far: 0 };
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (!from) { if (event.pointerType === 'mouse') canvas.classList.toggle('is-on', space.over(...at(event))); return; }
        const dx = event.clientX - from.x, dy = event.clientY - from.y, took = Math.max(8, event.timeStamp - from.time) / 1000;
        if (!from.far && Math.hypot(dx, dy) < 6) return;
        if (!from.far) space.grab();
        from.far += Math.hypot(dx, dy);
        const turn = 3.4 / Math.min(innerWidth, innerHeight);
        space.drag(dx * turn / took, dy * turn / took, dx * turn, dy * turn);
        Object.assign(from, { x: event.clientX, y: event.clientY, time: event.timeStamp });
        if (reduce) { space.update(.016); space.draw(); }
    });
    const end = (event) => {
        if (!from) return;
        if (from.far) space.drop(); else if (event.type === 'pointerup' && (!reduce || space.hall.on)) space.tap(...at(event));
        from = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    addEventListener('keydown', (event) => {
        if (space.stage() && (event.key === ' ' || event.key === 'Escape')) { event.preventDefault(); space.skip(); return; }
        if (pick.here) {
            if (event.key === 'Escape') pick.out(); else if (/^Arrow(Down|Right)$/.test(event.key)) pick.step(1); else if (/^Arrow(Up|Left)$/.test(event.key)) pick.step(-1); else if (event.key === ' ' && !event.target.closest?.('button')) { event.preventDefault(); space.select.act(); }
            return;
        }
        if (guide.here) {
            if (event.key === 'Escape') guide.out(); else if (event.key === 'ArrowRight') guide.step(1); else if (event.key === 'ArrowLeft') guide.step(-1);
            return;
        }
        if (event.key === 'Escape' && desk?.open) { desk.clear(); return; }
        if (event.key !== ' ' || reduce || event.target.closest?.('a, button')) return;
        event.preventDefault();
        space.perform();
    });
    console.log('%cπ', 'font-size:64px;color:#8b4dff', '\nYou look behind things. So do I. There is a dark screen drifting out there. Touch it.');
    // For the page's own checks.
    window.__void = Object.assign(space, { say });
}
