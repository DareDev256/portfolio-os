/* What he can do when somebody has picked him (select.js). The moves and what the world does with them are the kit in gate/powers; here he is
 * the one who is already in the void, with his hands away, and the pictures on his timelines are of himself. */
import { MOVES } from '../gate/powers/moves.js';
import { pocketing } from './still.js';

/** In the order they stand under his name. The first is what touching him does; `everywhere` does not fit on a stage (storm.js). */
export const SKILLS = ['surges', 'dropIn', 'screenPunch', 'blackPull', 'everywhere', 'everyTimeline', 'futures', 'golden', 'swap', 'matter'];
export const called = (name) => (name === 'surges' ? 'Lets it out' : MOVES[name].say);
/** What he has to know for each. In his futures he does everything at once. */
const NEEDS = { futures: ['frontFlip', 'corkscrew', 'screenPunch', 'oneCut', 'backFlip', 'combo', 'domain', 'sideFlip'] };
const REEL = { file: 'reel.webp', cols: 12, rows: 8, films: Array.from({ length: 8 }, (_, i) => [i * 12, 12]) };

export function makeSkills(T, { renderer, scene, camera, him, motion, aside }) {
    const queue = ['everywhere', ...SKILLS.filter((name) => !['surges', 'everywhere'].includes(name)), ...NEEDS.futures].filter((name, i, all) => all.indexOf(name) === i), known = new Set();
    let work = null, kit = null, asked = null;
    /** One step of the move he is learning; false once he knows them all. */
    function step() {
        if (!work) { const name = queue.shift(); if (!name) return false; work = { name, steps: pocketing(him(), motion(), name) }; }
        if (work.steps.next().done) { known.add(work.name); work = null; }
        return true;
    }
    const knows = (name) => [name, ...(NEEDS[name] ?? [])].every((one) => known.has(one));
    return {
        /** He learns while the page moves, a few thousandths of a second at a time. */
        learn(most = 3) { if (!work && !queue.length) return; aside(() => { const until = performance.now() + most; while (performance.now() < until && step()); }); },
        get left() { return queue.length + +!!work; },
        /** The kit comes once the void is there, and builds its light in the dark. */
        load() { return asked ??= import('../gate/powers/powers.js').then(async ({ makeHim }) => { const made = await makeHim(T, { renderer, scene, camera, base: '/assets/void/', logo: false, ground: '#2b0f78', shade: '#12043d', given: { figure: him(), motion: motion(), reel: REEL } }); made.ground = scene.background; scene.background = null; made.away(); await Promise.all([made.warm(), made.pictures]); kit = made; }).catch((error) => { asked = null; console.warn('He keeps it to himself', error); }); },
        get kit() { return kit; },
        /** Starts one. What he was still learning for it, he learns now. */
        begin(name, heading) {
            if (!kit) return false;
            if (!knows(name)) { queue.unshift(...[name, ...(NEEDS[name] ?? [])].filter((one) => !known.has(one) && one !== work?.name)); aside(() => { while (!knows(name) && step()); }); }
            kit.at.set(0, 0, 0); kit.play(name, { heading });
            return true;
        },
    };
}
