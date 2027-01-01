/* The shadow bots have the whole of space to run in, and nothing under them: where a foot comes down there is light, and it is gone a moment
 * later. Each has a way of its own round the big pi and a rhythm of its own. None of them does what another one does. */

const TAU = Math.PI * 2, LIFE = 1.25, MOST = 120;
const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt));

/** Where a foot came down: a plate of light and a ring that leaves it, as if space were water. */
export function makeSteps(T, scene) {
    const shape = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), data = new T.InstancedBufferAttribute(new Float32Array(MOST * 2).fill(-99), 2), M = new T.Matrix4(), at = new T.Vector3(), size = new T.Vector3();
    shape.setAttribute('born', data);
    const u = { time: { value: 0 } }, mesh = new T.InstancedMesh(shape, new T.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
        vertexShader: 'attribute vec2 born;uniform float time;varying vec2 at;varying float age,hard;void main(){at=uv*2.-1.;age=(time-born.x);hard=born.y;gl_Position=age>1.3||age<0.?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 at;varying float age,hard;void main(){
            float d=length(at),left=1.-age/${LIFE.toFixed(2)},r=.30+.64*(1.-exp(-age*3.6));
            float plate=smoothstep(.32,.27,d)*exp(-age*4.5),rim=smoothstep(.035,.0,abs(d-.30))*exp(-age*3.),ring=smoothstep(.05,.0,abs(d-r))*max(0.,left);
            vec3 c=vec3(.42,.14,1.)*plate*.9+vec3(.85,.66,1.)*rim+vec3(.56,.26,1.)*ring*.9;
            gl_FragColor=vec4(c*hard,1.);
            #include <colorspace_fragment>
        }` }), MOST);
    mesh.frustumCulled = false;
    scene.add(mesh);
    let next = 0;
    return {
        /** `turn` is which way is up there. */
        put(spot, turn, wide, hard = 1) {
            mesh.setMatrixAt(next, M.compose(at.copy(spot), turn, size.setScalar(wide)));
            data.setXY(next, u.time.value, hard);
            data.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
            next = (next + 1) % MOST;
        },
        update(time) { u.time.value = time; },
        get count() { return next; },
    };
}

/* A way through space: [across, up, how deep] on the page for a part of it from 0 to 1, where the page is wide and where it is narrow.
 * `inside` is the middle of a loop that is run on the inside of, like a wheel. */
const WAYS = [
    // Round the big pi, in front of it and behind it.
    { at: (a, wide) => [(wide ? .56 : .86) * Math.cos(a), (wide ? -.16 : -.10) + .17 * Math.sin(a) + .09 * Math.cos(a), -2 - 4.6 * Math.sin(a)], speed: 3.1, hops: 3.4, rests: 0 },
    // Up the side of nothing, over, and down again.
    { at: (a, wide) => wide ? [.72 + .165 * Math.sin(a), -.10 - .30 * Math.cos(a), -5 + 1.4 * Math.sin(a)] : [.50 + .34 * Math.sin(a), -.36 - .145 * Math.cos(a), -5 + 1.2 * Math.sin(a)], inside: (wide) => wide ? [.72, -.10] : [.50, -.36], speed: 3.7, hops: 0, rests: 7 },
    // A long way off, one end of space to the other. This one stops to look at things.
    { at: (a, wide) => wide ? [.16 + .72 * Math.sin(a), .47 + .13 * Math.sin(2 * a), -9 + 2.5 * Math.cos(a)] : [.80 * Math.sin(a), .48 + .10 * Math.sin(2 * a), -8 + 2 * Math.cos(a)], speed: 2.5, hops: 8, rests: 4.5 },
];

export function makeRunners(T, { steps, pageAt, tall = 1.45, clear = () => null, near = () => {} }) {
    const here = new T.Vector3(), then = new T.Vector3(), ahead = new T.Vector3(), up = new T.Vector3(), side = new T.Vector3(), mid = new T.Vector3(), foot = new T.Vector3(), chest = new T.Vector3(), push = new T.Vector3(), best = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion();
    return {
        /** Gives somebody a way to go. */
        begin: (nth) => ({ way: WAYS[nth % WAYS.length], a: [2.6, .4, 4.4][nth % 3], v: 0, phase: 0, foot: 0, h: 0, vh: 0, hop: 1.5 + nth, rest: [0, 3, 2][nth % 3], still: 0, turn: new T.Quaternion(), fresh: true, seed: nth * 2.3 }),
        /** One step on. `size` is how large they are for how far off we look from. */
        move(run, bot, slot, { dt, time, wide, size = 1, grow = 1, reduce = false }) {
            const { way } = run, put = (a, out) => { const [x, y, z] = way.at(a, wide); return pageAt(out, x, y, z); };
            put(run.a, here); put(run.a + .01, then);
            const long = then.distanceTo(here) / .01;
            ahead.subVectors(then, here).normalize();
            if (way.inside) { const [x, y] = way.inside(wide); up.subVectors(pageAt(mid, x, y, here.z), here).normalize(); } else {
                // They lean into a bend.
                put(run.a + .2, mid).sub(here).normalize();
                up.set(0, 1, 0).addScaledVector(mid.sub(ahead), 1.3).normalize();
            }
            side.crossVectors(up, ahead).normalize(); up.crossVectors(ahead, side).normalize();
            Q.setFromRotationMatrix(M.makeBasis(side, up, ahead));
            if (run.fresh) { run.turn.copy(Q); run.fresh = false; } else run.turn.slerp(Q, 1 - Math.exp(-12 * dt));
            // The signs are in the way sometimes. They see it coming, here and half a second on, and go round.
            run.off ??= new T.Vector3(); best.set(0, 0, 0);
            let hit = null;
            for (const on of reduce ? [0] : [0, .35, .7]) {
                put(run.a + on * run.v * size / Math.max(.01, long), chest).addScaledVector(up, .75 * size); push.copy(chest);
                const one = clear(chest, .95 * size); if (!one) continue;
                if (push.subVectors(chest, push).lengthSq() > best.lengthSq()) best.copy(push); hit ??= one;
            }
            if (reduce) run.off.copy(best); else run.off.lerp(best, 1 - Math.exp(-dt * 6));
            here.add(run.off);
            if (hit && !run.by && run.off.length() > .12 * size) { run.by = true; near(hit, chest.copy(here).addScaledVector(up, .75 * size)); } else if (!hit) run.by = false;
            // How fast, and when to stand still for a moment: only where the right way up is the right way up.
            run.still = Math.max(0, run.still - dt);
            if (way.rests && !run.still && (run.rest -= dt) < 0 && up.y > .93 && !run.h) { run.still = 1.3 + Math.random() * 1.8; run.rest = way.rests * (.7 + Math.random() * .7); }
            const want = reduce ? 0 : run.still > 0 ? 0 : way.speed * (1 + .22 * Math.sin(time * .7 + run.seed)) * (1 + (run.rush ?? 0));
            run.rush = ease(run.rush ?? 0, 0, .7, dt);
            run.v = ease(run.v, want, want ? 3 : 7, dt);
            run.a = (run.a + run.v * size * dt / Math.max(.01, long)) % TAU;
            // Off the ground.
            if (way.hops && !run.h && run.v > 1.5 && (run.hop -= dt) < 0) { run.vh = 4.3; run.hop = way.hops * (.6 + Math.random()); steps.put(slot.position, run.turn, .62 * size, 1.1); }
            if (run.vh || run.h) { run.h += run.vh * dt; run.vh -= 11.5 * dt; if (run.h <= 0) { run.h = run.vh = 0; steps.put(slot.position, run.turn, .95 * size, 1.5); } }
            slot.position.copy(here).addScaledVector(up, run.h * size);
            slot.quaternion.copy(run.turn);
            // However late he was, in the air or on a bend: where he really is now is not in it.
            push.copy(chest.set(0, .75 * size, 0).applyQuaternion(run.turn).add(slot.position)); if (clear(chest, .6 * size)) { slot.position.add(chest.sub(push)); here.add(chest); }
            slot.scale.setScalar(size * Math.max(.001, grow));
            // His body: a walk with more in it, leaning the way he goes.
            const pace = Math.min(1, run.v / 2.6), lean = run.v / 3.2;
            bot.root.position.set(0, 0, 0); bot.root.quaternion.identity();
            bot.begin();
            bot.stand(time, run.seed, 1 - pace);
            if (run.h > 0) {
                const fall = run.vh < 0 ? 1 : .45;
                bot.turn('LeftUpLeg', -1.15); bot.turn('LeftLeg', 1.1 * fall); bot.turn('RightUpLeg', .35); bot.turn('RightLeg', .95);
                bot.turn('LeftArm', .5, 0, .9); bot.turn('RightArm', -.9, 0, -.9); bot.turn('Spine', .12);
            } else {
                run.phase += run.v * dt / 1.32;
                bot.walk(run.phase, pace * 1.38);
                bot.turn('LeftForeArm', -.75 * pace); bot.turn('RightForeArm', -.75 * pace);
                bot.turn('Spine', .20 * lean); bot.turn('Head', -.16 * lean);
                bot.root.position.y = Math.abs(Math.cos(run.phase * TAU)) * .07 * pace;
                // A foot is down each time a leg is as far forward as it goes.
                const count = Math.floor(run.phase * 2 + .5);
                if (count !== run.foot) { run.foot = count; if (pace > .15 && grow > .5) steps.put(foot.copy(here).addScaledVector(side, (count % 2 ? 1 : -1) * .13 * tall * size).addScaledVector(ahead, .2 * tall * size), run.turn, .52 * size, .75 + .35 * pace); }
                if (run.still > 0 && grow > .5 && (run.beat = (run.beat ?? 0) - dt) < 0) { run.beat = .55; steps.put(here, run.turn, .62 * size, .6); }
            }
            bot.look(run.still > 0 ? Math.sin(time * 1.9 + run.seed) * .7 : 0, run.still > 0 ? -.08 : 0);
        },
        /** Somebody asked for it. */
        jump(run) { run.still = 0; run.rush = 1.2; if (!run.h) run.vh = 5.4; return true; },
    };
}
