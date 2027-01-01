/* What he does out here, and all of it with his hands in his pockets (James, 1 January 2027). He turns over in the air, he leaves the ground, he
 * lets it out. Nobody sees a hand, and nothing is done with one: what moves things is what comes off him. */
import { OPENING, OPENING_TALL, STAND } from '../gate/powers/moves.js';

const but = (pose, change) => ({ ...pose, ...change }), none = { air: [], go: [], hits: [] };
const READS = but(STAND, { bend: [0, -.10, 0], neck: [.02, -.16, 0], head: [-.02, -.34, .05] }), DONE = but(READS, { head: [.16, -.40, .02], neck: [.08, -.18, 0] });
const LOW = but(STAND, { hip: [0, -.03, 0], spine: [.05, 0, 0], neck: [.10, 0, 0], head: [.24, 0, 0] }), HIGH = but(STAND, { spine: [-.06, 0, 0], neck: [-.06, 0, 0], head: [-.14, 0, 0] });
const HANGS = but(HIGH, { gL: [.10, .02, .12, .62], gR: [-.10, -.05, -.12, .78], spine: [-.04, 0, .02], head: [.08, 0, -.04] });

export const STILL = {
    /** A window of the system: he reads it, drops his head a little, and it breaks. */
    looks: { say: 'Looks at it', ends: 4.3, side: 0, touch: 2.62, marks: [[.15, .45, READS, 'ease'], [2.44, .16, DONE, 'snap'], [3.30, .70, STAND, 'ease']], ...none, hits: [[2.62, 0, 'touch']] },
    rises: { say: 'Leaves the ground', ends: 5.6, side: 0, lift: .62, marks: [[0, .5, LOW, 'ease'], [.55, .9, HANGS, 'ease'], [4.2, .8, LOW, 'ease'], [5.0, .55, STAND, 'ease']], ...none, hits: [[.60, .8, 'surge'], [4.95, .8, 'land']] },
    surges: { say: 'Lets it out', ends: 4.2, side: 0, marks: [[0, .9, LOW, 'ease'], [1.05, .14, HIGH, 'snap'], [3.2, .8, STAND, 'ease']], ...none, hits: [[1.10, 1.8, 'surge']] },
    opening: OPENING, openingTall: OPENING_TALL,
};
/** How far off the ground he is at a moment of a move. */
export const lifted = ({ lift = 0, ends }, t) => { const s = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); }; return lift * s((t - .6) / 1.1) * (1 - s((t - ends + 1.5) / .85)) * (1 + .07 * Math.sin(t * 2.6)); };

/** A move as it was worked out, with both arms put away: every frame of it, by where his pockets are then. */
export function pocketed(...all) { const work = pocketing(...all); let step; do step = work.next(); while (!step.done); return step.value; }
/** The same a little at a time. */
export function* pocketing(figure, motion, name, rate = 60) {
    const made = yield* motion.steps(name);
    if (made.pocketed) return made;
    const names = Object.keys(figure.B), arms = names.map((n, i) => [n, i]).filter(([n]) => /^(Left|Right)(Arm|ForeArm|Hand)/.test(n));
    for (const [i, frame] of made.frames.entries()) { motion.show(made, i / rate); figure.man.updateMatrixWorld(true); figure.pocket(); for (const [n, j] of arms) frame.q[j].copy(figure.B[n].quaternion); if (i % 4 === 3) yield; }
    made.trails = (made.trails ?? []).filter(([limb]) => !/Hand/.test(limb));
    made.pocketed = true;
    return made;
}
