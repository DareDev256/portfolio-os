/* What he does, they do. His moves are worked out for his own body (js/gate/powers/motion.js). This carries one over to a shadow bot:
 * every bone turns in the world as his does, from the way the bot itself is built, and the length of its legs sets how high and how far. */
const CHAIN = [['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand'], ['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand'],
    ['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot'], ['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot']];
const RATE = 30, SOLES = ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'];

export function makeEcho(T, him, bot) {
    const v = () => new T.Vector3(), turnOf = (bone) => bone.getWorldQuaternion(new T.Quaternion()), at = (B, name) => B[name].getWorldPosition(v());
    him.reset(); him.man.updateMatrixWorld(true);
    bot.begin(); bot.root.updateMatrixWorld(true);
    const names = Object.keys(bot.B).filter((name) => him.B[name] && !/Hand.|End/.test(name));
    // Parents first, so each bone knows what carries it.
    const depth = (bone) => { let n = 0; while ((bone = bone.parent)) n++; return n; };
    names.sort((a, b) => depth(bot.B[a]) - depth(bot.B[b]));
    for (const name of names) if (name !== 'Hips' && !names.includes(bot.B[name].parent.name.replace(/^mixamorig:?/, ''))) throw new Error(`echo: nothing carries ${name}`);
    const own = new Map(names.map((name) => {
        const next = CHAIN.find(([from]) => from === name)?.[1], way = (B) => at(B, next).sub(at(B, name)).normalize();
        const align = next ? new T.Quaternion().setFromUnitVectors(way(bot.B), way(him.B)) : new T.Quaternion();
        return [name, { his: turnOf(him.B[name]).invert(), rest: align.multiply(turnOf(bot.B[name])) }];
    }));
    const hips = at(bot.B, 'Hips'), size = hips.y / at(him.B, 'Hips').y, low = Math.min(...SOLES.map((name) => at(bot.B, name).y));
    him.pose('stand');
    const made = new Map(), back = new T.Quaternion(), turn = new T.Quaternion();

    /** Works a move out, once for all the bots. `motion` has him in the middle of an empty world. */
    function learn(name, motion) {
        if (made.has(name)) return;
        const move = motion.bake(name), frames = [];
        for (let t = 0; t <= move.ends + 1e-6; t += 1 / RATE) {
            motion.show(move, t);
            him.man.updateMatrixWorld(true);
            back.copy(him.man.quaternion).invert();
            const whole = him.man.quaternion.clone(), place = him.man.position.clone().multiplyScalar(size), middle = at(him.B, 'Hips').sub(him.man.position).applyQuaternion(back).multiplyScalar(size);
            const turns = names.map((bone) => back.clone().multiply(turnOf(him.B[bone])).multiply(own.get(bone).his).multiply(own.get(bone).rest));
            const frame = { whole, place, middle, turns, lift: 0 };
            const i = Math.min(move.frames.length - 1, Math.round(t * 60));
            if (!move.frames[i].air) {
                // On the ground the lowest of its soles is on the ground, however short its legs are.
                wear(bot, frame, frame, 0);
                bot.root.updateMatrixWorld(true);
                frame.lift = low - Math.min(...SOLES.map((bone) => at(bot.B, bone).y));
            } else frame.lift = frames.at(-1)?.lift ?? 0;
            frames.push(frame);
        }
        bot.begin(); bot.root.position.set(0, 0, 0); bot.root.quaternion.identity();
        him.man.position.set(0, 0, 0); him.man.quaternion.identity(); him.pose('stand');
        made.set(name, { ends: move.ends, frames, hits: move.hits });
    }
    const spot = v();
    /** Puts one moment of a move on an actor, in the space of whatever it stands on. */
    function wear(actor, a, b, u) {
        const { B, root } = actor;
        root.position.lerpVectors(a.place, b.place, u); root.position.y += a.lift + (b.lift - a.lift) * u;
        root.quaternion.slerpQuaternions(a.whole, b.whole, u);
        const world = new Map();
        names.forEach((name, i) => {
            const bone = B[name], carried = world.get(bone.parent) ?? base(actor).turn;
            turn.slerpQuaternions(a.turns[i], b.turns[i], u);
            world.set(bone, turn.clone());
            bone.quaternion.copy(carried).invert().multiply(turn);
        });
        spot.lerpVectors(a.middle, b.middle, u);
        B.Hips.position.copy(spot).applyMatrix4(base(actor).into);
    }
    /** What lies between the figure and its hips never moves, so it is read once. */
    const bases = new Map();
    function base(actor) {
        if (!bases.has(actor)) {
            const into = new T.Matrix4(), turn = new T.Quaternion();
            for (let node = actor.B.Hips.parent; node && node !== actor.root; node = node.parent) { node.updateMatrix(); into.premultiply(node.matrix); turn.premultiply(node.quaternion); }
            bases.set(actor, { turn, into: into.invert() });
        }
        return bases.get(actor);
    }

    return {
        learn, size,
        get: (name) => made.get(name),
        show(actor, name, t) {
            const { frames } = made.get(name), k = Math.min(frames.length - 1.001, Math.max(0, t * RATE)), i = Math.floor(k);
            actor.begin();
            wear(actor, frames[i], frames[i + 1], k - i);
        },
    };
}
