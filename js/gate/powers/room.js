/* His powers in the room, done by the figure that already stands there. The poses and the weight are the kit's (motion.js, moves.js);
 * this turns him so a move runs across the picture, and brings him back to his mark by phasing: he never slides home.
 * Everything here is in his own metres, inside the slot he stands in, so it fits every screen the room fits. */
import { makeMotion } from './motion.js';
import { makeGround, makeTrail } from './world.js';

/** How far he turns for each, so that he travels in front of the wall and not out of the picture. */
const WAY = { frontFlip: .95, backFlip: -.95, doubleFlip: .95, corkscrew: -.95, combo: .95 };
export const IN_ROOM = Object.keys(WAY);
/** Seconds to fade where he landed, and to be back on his mark. */
const OUT = .20, IN = .24;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export function makeRoomPowers(T, figure, slot, camera) {
    const { man } = figure, eye = { position: new T.Vector3() }, from = new T.Vector3(), a = new T.Vector3();
    let motion = null, floor = null, trails = null, now = null, clock = 0;
    /** The moves are worked out with him in the middle of an empty world. Then he goes back to where he was. */
    function aside(work) {
        const home = man.parent, place = man.position.clone(), turn = man.quaternion.clone();
        man.removeFromParent();
        man.position.set(0, 0, 0);
        man.quaternion.identity();
        try { return work(); } finally {
            man.position.copy(place);
            man.quaternion.copy(turn);
            home?.add(man);
        }
    }
    function prepare(name) {
        aside(() => { motion ??= makeMotion(T, figure); motion.bake(name); });
        if (floor) return;
        floor = makeGround(T, slot);
        floor.ink('#9b6bff', '#cdb8ff');
        trails = [makeTrail(T, slot), makeTrail(T, slot)];
    }
    const quiet = () => trails?.forEach(({ mesh }) => { mesh.visible = false; });
    return {
        get on() { return !!now; },
        prepare,
        start(name) {
            prepare(name);
            now = { made: motion.bake(name), t: 0, way: WAY[name], beat: 0, hold: 0 };
        },
        stop() {
            if (!now) return;
            now = null;
            quiet();
            floor.clear();
            man.position.set(0, 0, 0);
            man.rotation.set(0, 0, 0);
        },
        /** Puts him where the move has him. Returns how much of him is there, or null when he is not at it. `facing` is how he stands. */
        update(dt, facing) {
            clock += dt;
            floor?.update(clock);
            if (!now) return null;
            // A blow that lands holds everything for a moment.
            now.hold -= dt;
            now.t += now.hold > 0 ? dt * .04 : dt;
            const { made, t } = now, { ends } = made, home = t > ends + OUT, heading = facing + now.way * smooth(t / .36);
            if (t >= ends + OUT + IN) { this.stop(); return null; }
            if (home) motion.show(made, 0, from, facing);
            else motion.show(made, Math.min(t, ends), from, heading);
            const at = (when, name, to) => to.copy(motion.point(made, when, name, from, heading));
            while (now.beat < made.hits.length && t >= made.hits[now.beat][0]) {
                const [when, hard, what, limb = 'Hips'] = made.hits[now.beat++], spot = at(when, limb, a).clone();
                if (what === 'jump') floor.dust(spot, hard * .9, clock, 7);
                if (what === 'land') floor.dust(at(when, 'LeftToeBase', a).lerp(motion.point(made, when, 'RightToeBase', from, heading), .5), hard, clock, 12);
                if (what === 'slam') floor.dust(spot, hard * .85, clock, 16);
                if (what === 'slam' || (what === 'land' && hard > 1.4)) floor.crack(spot, what === 'slam' ? .75 * hard : .9, clock);
                if (what === 'hit' || what === 'slam') now.hold = what === 'slam' ? .10 : .055 + hard * .02;
            }
            quiet();
            slot.worldToLocal(eye.position.copy(camera.position));
            let k = 0;
            for (const [limb, start, stop] of made.trails ?? []) if (t > start && t < stop && k < 2)
                trails[k++].draw((s, to) => at(Math.max(start, Math.min(s, stop)), limb, to), t, .09, .05, eye);
            return t <= ends ? 1 : home ? smooth((t - ends - OUT) / IN) : 1 - smooth((t - ends) / OUT);
        },
    };
}
