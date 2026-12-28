/* The powers that take the whole picture. They get a stage of their own over the page: it opens, he does one, it closes, and the room is
 * as it was. A tap or Escape ends it early. Nothing of this is loaded before somebody has tapped him once. */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { makeHim } from './powers.js';

export const ON_STAGE = ['screenPunch', 'stoppedMoment', 'oneCut', 'shadows', 'blackPull', 'everywhere', 'domain', 'echoes', 'phaseRush', 'dropIn', 'sideFlip',
    'threeOneFour', 'madeOfPi', 'bendCity', 'smallWorld', 'insideHood', 'noGravity', 'futures'];
/** The ones with his films and websites in them. They join in when those pictures have loaded. */
export const WITH_PICTURES = ['timeline', 'everyTimeline', 'snap'];
const FADE = 180;

export async function makePowerStage() {
    const box = document.createElement('div'), canvas = document.createElement('canvas'), skip = document.createElement('button');
    box.id = 'power-stage';
    box.hidden = true;
    skip.type = 'button';
    skip.textContent = 'Skip';
    box.append(canvas, skip);
    document.body.append(box);
    const renderer = new T.WebGLRenderer({ canvas, antialias: true }), scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .1, 120);
    const him = await makeHim(T, { renderer, scene, camera });
    let frame = 0, last = 0, leave = null;
    function fit() {
        renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth <= 760 ? 1.5 : 2));
        renderer.setSize(innerWidth, innerHeight, false);
        camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();
    }
    function draw(ms) {
        const dt = last ? Math.min(.05, (ms - last) / 1000) : 1 / 60;
        last = ms;
        him.update(dt);
        him.film();
        him.render();
        frame = requestAnimationFrame(draw);
    }
    const end = () => leave?.(), key = (event) => { if (event.key === 'Escape') { event.stopPropagation(); event.preventDefault(); end(); } };
    box.addEventListener('click', end);
    fit();
    await him.ready([...ON_STAGE, ...WITH_PICTURES]);
    return {
        pictures: him.pictures,
        /** Hands the loaded pictures to the graphics card, which takes a moment. Gives the moves that needed them. */
        async unpack() { (await him.pictures).forEach((map) => renderer.initTexture(map)); return WITH_PICTURES; },
        /** Resolves when the room has the screen again. */
        async play(name) {
            const before = document.activeElement;
            fit();
            him.at.set(0, 0, 0);
            him.heading = 0;
            last = 0;
            box.hidden = false;
            addEventListener('resize', fit);
            addEventListener('keydown', key, true);
            skip.focus({ preventScroll: true });
            const over = new Promise((ok) => { leave = ok; });
            frame = requestAnimationFrame(draw);
            box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE, easing: 'ease-out' });
            await Promise.race([him.play(name), over]);
            leave = null;
            await box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE, easing: 'ease-in', fill: 'forwards' }).finished.then((fade) => { box.hidden = true; fade.cancel(); });
            cancelAnimationFrame(frame);
            him.stop();
            removeEventListener('resize', fit);
            removeEventListener('keydown', key, true);
            before?.focus?.({ preventScroll: true });
        },
    };
}
