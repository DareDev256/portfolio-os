// Where Rogue wants to be. He keeps close to James, wanders off to check on the crew, and darts to
// whatever the visitor touches, then drifts back. Spirit.js gives the body its weight.
export function makeFlight(T) {
    const goal = new T.Vector3(), look = new T.Vector3(), flit = new T.Vector3(), nextFlit = new T.Vector3();
    const plan = { goal, look, rate: 3.4, excite: 0, free: true };
    let wish = null, beat = 0, beatAt = null, flitAt = 0;
    // What he does when nobody needs him: [seconds, where].
    const rounds = [[6, 'perch'], [3.6, 'circle'], [5, 'perch'], [3.4, 'knight'], [4.5, 'perch'], [3, 'dog'], [5, 'perch'], [3.6, 'circle'], [3, 'bot']];

    return {
        // A place in the world worth looking at, for a while. Strong wishes are not overridden by weak ones.
        want(point, { time, hold = 1.6, size = null, strong = false, circle = 0 }) {
            if (wish?.strong && !strong && time < wish.until) return;
            wish = { at: point.clone(), from: time, until: time + hold, size, strong, circle };
        },
        release() { wish = null; },
        // places: perch, james (chest), knight, dog, bot. pointer: world point under the cursor, or null.
        update({ time, places, pointer, size, calm, roam }) {
            if (beatAt === null) beatAt = time;
            if (time - beatAt > rounds[beat][0]) { beat = (beat + 1) % rounds.length; beatAt = time; }
            const wished = wish && time < wish.until ? wish : (wish = null);
            let where = roam && !calm ? rounds[beat][1] : 'perch';
            if (!places[where]) where = 'perch';
            const u = (time - beatAt) / rounds[beat][0], scale = places.scale ?? 1;
            plan.rate = 3.6;
            plan.excite = 0;
            plan.size = size;
            plan.still = !wished && where === 'perch';
            goal.copy(places.perch);
            if (pointer) look.copy(pointer);
            else look.set(goal.x + Math.sin(time * .5) * .9, goal.y - .1 + Math.sin(time * .37) * .3, goal.z + 2);
            if (wished) {
                const age = time - wished.from;
                goal.copy(wished.at);
                if (wished.circle && !calm) {
                    const a = age * 5.2;
                    goal.x += Math.cos(a) * wished.circle;
                    goal.y += Math.sin(a) * wished.circle * .55;
                }
                plan.rate = 7.4;
                plan.size = wished.size ?? size;
                plan.excite = Math.exp(-age * 1.5);
            } else if (where === 'circle') {
                // Once round James: behind his shoulders, then across the front.
                const a = Math.PI * (1 - 2.5 * T.MathUtils.smootherstep(u, 0, 1));
                goal.copy(places.james);
                goal.x += Math.cos(a) * .74 * scale;
                goal.y += (.22 + Math.sin(a * 2 + .5) * .20) * scale;
                goal.z += Math.sin(a) * .62 * scale;
                plan.rate = 6.2;
                plan.size = size * .72;
            } else if (where !== 'perch') {
                goal.copy(places[where]);
                look.copy(places[where]);
                look.y -= .7 * scale;
                look.z += .25;
                plan.size = size * .68;
                plan.rate = 4.4;
            }
            if (!calm) {
                // Small quick changes of mind, the way a hovering thing never quite holds still.
                if (time > flitAt) {
                    flitAt = time + .7 + Math.random() * 1.5;
                    nextFlit.set(Math.random() - .5, Math.random() - .5, (Math.random() - .5) * .6).multiplyScalar(.20 * size);
                }
                flit.lerp(nextFlit, .09);
                goal.add(flit);
                goal.x += Math.sin(time * 1.9) * .05 * size;
                goal.y += Math.sin(time * 3.1) * .055 * size + Math.sin(time * 1.3) * .04 * size;
            }
            return plan;
        },
    };
}
