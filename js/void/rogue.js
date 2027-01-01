/* What Rogue does when he has had enough of flying round. He eats what the system says to James, hides behind things and looks at whoever is
 * looking, and walks off with the button that has his name on it. PiKnight's pi is not safe from him either. Touch him and he is many small flames, and then himself again.
 * This file says where he wants to be and what he is doing; scene.js flies him there. One thing at a time, and any of it can be broken off. */
export const TURNS = ['peek', 'ride', 'rob', 'steal', 'boo'], GULP = 2.3, FULL = 3.2, CARRY = 5.5, APART = 1.15, MOST = 18, WAITS = 6, RIDE = 4.6, GLOAT = 1.7, RUNS = 3.4, BELLY = 2.6;
const SHY = .30, DUCKS = 3, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

/** `eye` is the finger or the mouse on the page (-1 to 1), or null. `things` are what he can hide behind: { x, y, half } on the page. */
export function makeTricks({ things, food, grip, ninja = () => null, bot = () => null, chest = () => null, aspect = () => 1, on = () => {}, chance = Math.random }) {
    let now = null, wait = 2.5, nth = 0, hid = 0, full = 0;
    const end = (rest = WAITS) => { const was = now; now = null; wait = rest + chance() * 4; if (was?.held) on('drop'); };
    const begin = (name, more = {}) => { now = { name, t: 0, ...more }; return true; };
    let back = 0, robs = 0;
    const START = {
        ride: () => !!bot(back) && begin('ride', { who: back++ % 3, on: false }),
        boo: () => !!ninja() && begin('boo', { side: chance() < .5 ? -1 : 1, step: 'sneaks' }),
        rob: () => !!chest() && begin('rob', { step: 'sneaks', eats: robs++ % 2 === 1, hics: 0 }),
        peek: () => begin('peek', { behind: hid++ % things().length, side: 0, out: 0, ducks: 0, shown: 0 }),
        steal: () => !!grip() && begin('steal', { held: false }),
    };
    const DO = {
        /** To the edge of it, slowly; back behind it when somebody comes close, and out on the other side. */
        peek(k, dt, eye, me) {
            const thing = things()[k.behind], ar = aspect();
            if (!k.side) k.side = eye ? Math.sign(eye[0] - thing.x) || 1 : thing.x > 0 ? -1 : 1;
            k.out += k.t > 1.1 ? dt : 0;
            if (eye && k.out > .5 && Math.hypot((eye[0] - me[0]) * ar, eye[1] - me[1]) < SHY) { k.out = -.45; k.side *= -1; if (++k.ducks >= DUCKS) { on('bolt'); end(); return null; } }
            if (k.out > 0) k.shown += dt;
            if (k.shown > 4.6) { end(); return null; }
            const far = smooth(k.out / .8);
            return { x: thing.x + k.side * (thing.half * (.1 + .9 * far) + (thing.head ?? 0) * .62 * far), y: thing.y + .05 * Math.sin(k.t * 1.3) * far, z: thing.z - 1.7, rate: k.out > 0 ? 5 : 8, most: 15, looks: true, turns: k.out > 0 ? .15 : 1, excite: .7 };
        },
        /** He looks at it first. Then it is gone, and he is bigger. Somebody may have been quicker. */
        eat(k) {
            if (k.fed) { if (k.t > GULP + .7) { end(); return null; } return k.fed; }
            const at = food();
            if (!at) { end(3); return null; }
            if (k.t > GULP) { on('gulp'); full = FULL; return (k.fed = { x: at.x, y: at.y, z: 5, rate: 5, most: 15, excite: 1, turns: .1 }); }
            const near = smooth((k.t - GULP + .5) / .4) * .05;
            return { x: at.x + near, y: at.y + near, z: 5, rate: 5, most: 15, excite: .9, turns: .4 };
        },
        /** Onto the head of one of the shadow bots, who did not ask for it, and runs. */
        ride(k, dt, eye, me) {
            const at = bot(k.who);
            if (!at || (!k.on && k.t > 4)) { end(3); return null; }
            if (!k.on && Math.hypot((at.x - me[0]) * aspect(), at.y - me[1]) < .07) { k.on = true; k.t = 0; on('ride', k.who); }
            if (k.on && k.t > RIDE) { on('off', k.who); on('bolt'); end(); return null; }
            return { x: at.x, y: at.y + (k.on ? .012 * Math.abs(Math.sin(k.t * 9)) : .03), z: at.z, rate: k.on ? 13 : 6, most: k.on ? 40 : 18, excite: k.on ? .9 : .5, turns: .25, loose: true };
        },
        /** The pi off PiKnight's chest. Every other time he swallows it. PiKnight wants it back either way, and gets it. */
        rob(k, dt, eye, me) {
            const at = chest();
            if (!at) { end(3); return null; }
            const step = (name) => { k.step = name; k.t = 0; }, from = Math.hypot((at.x - me[0]) * aspect(), at.y - me[1]), side = at.x > .45 ? -1 : 1;
            if (k.step === 'sneaks') {
                if (k.t > 5) { end(3); return null; }
                const close = smooth((k.t - 1.5) / .5);
                if (k.t > 1.9 && from < .10) { step('gloats'); on('rob'); }
                return { x: at.x + side * .17 * (1 - close), y: at.y - .05 * (1 - close), z: at.z + .7, rate: 5, most: 14, excite: .15, turns: .2, loose: true };
            }
            // Just out of his reach, jumping.
            if (k.step === 'gloats') { if (k.t > GLOAT) { step(k.eats ? 'belly' : 'runs'); on(k.eats ? 'swallow' : 'runs'); } return { x: at.x + side * .20, y: at.y + .04 + .03 * Math.abs(Math.sin(k.t * 8)), z: at.z + .7, rate: 7, most: 16, excite: 1, turns: .1, loose: true }; }
            if (k.step === 'runs') { if (k.t > RUNS) { step('pulled'); on('pull'); } const a = k.t * 2.5 + .4; return { x: at.x - .22 + .42 * Math.cos(a), y: at.y - .10 + .36 * Math.sin(a), z: 3, rate: 6, most: 20, excite: 1, turns: .3, loose: true }; }
            if (k.step === 'pulled') {
                if (k.t > .55 && (from < .07 || k.t > 1.6)) { end(); on('caught'); return null; }
                return k.t < .45 ? { x: me[0], y: me[1] + .006 * Math.sin(k.t * 70), z: 3, rate: 9, most: 9, excite: 1, turns: .1, loose: true } : { x: at.x, y: at.y, z: at.z + .6, rate: 14, most: 44, excite: 1, turns: .1, loose: true };
            }
            // It does not agree with him.
            full = Math.max(full, .35);
            if (k.t > .9 + k.hics * .55) { k.hics++; on('hic'); }
            if (k.t > BELLY) { full = 0; end(); on('cough'); on('bolt'); return null; }
            return { x: at.x + side * .22, y: at.y + .03 + (k.hics && (k.t - .9) % .55 < .12 ? .05 : 0), z: at.z + .7, rate: 9, most: 16, excite: .4, turns: .1, loose: true };
        },
        /** Behind the ninja on quiet feet. Then not quiet. The ninja does not let that go. */
        boo(k, dt, eye, me) {
            const at = ninja();
            if (k.step === 'sneaks') {
                if (!at || k.t > 5) { end(3); return null; }
                k.at = at;
                if (k.t > 2 && Math.hypot((at.x + k.side * .05 - me[0]) * aspect(), at.y + .03 - me[1]) < .06) { k.step = 'boo'; k.t = 0; on('boo'); }
                return { x: at.x + k.side * (.05 + .10 * (1 - smooth((k.t - .9) / .9))), y: at.y + .03, z: at.z - 1.4, rate: 4, most: 12, excite: .1, turns: .2, loose: true };
            }
            if (k.step === 'boo' && k.t > 1.5 && at) { k.step = 'pays'; k.t = 0; on('strike'); }
            if (k.t > 4) { end(3); return null; }
            // He finds it very funny, until he sees what is coming.
            return { x: k.at.x, y: k.at.y + .03 + (k.step === 'boo' ? .016 * Math.abs(Math.sin(k.t * 11)) : 0), z: k.at.z + .6, rate: 9, most: 16, excite: 1, turns: .1, loose: true };
        },
        /** Only when nobody is about to press it. It hangs under him, and he lets it fall. */
        steal(k, dt, eye, me) {
            if (!k.held) {
                const at = grip();
                if (!at || k.t > 4) { end(3); return null; }
                k.at = at;
                if (Math.hypot((at[0] - me[0]) * aspect(), at[1] + .09 - me[1]) < .09) { k.held = true; k.t = 0; on('take'); }
                return { x: at[0], y: at[1] + .09, z: 3, rate: 6, most: 15, excite: .6 };
            }
            if (k.t > CARRY) { on('bolt'); end(); return null; }
            const u = smooth(k.t / 1.4);
            return { x: k.at[0] * (1 - u) + u * .52 * Math.cos(k.t * 1.25 + .3), y: (k.at[1] + .09) * (1 - u) + u * (.12 + .34 * Math.sin(k.t * 1.9)), z: 3, rate: 5, most: 12, excite: .7, turns: .3 };
        },
    };
    return {
        /** Where he wants to be, or null when he flies as he likes. */
        update(dt, { eye = null, me = [0, 0], free = true } = {}) {
            full = Math.max(0, full - dt);
            if (!now) { if (!free || (wait -= dt) > 0) return null; if (!START[TURNS[nth++ % TURNS.length]]()) { wait = 2; return null; } }
            now.t += dt;
            return DO[now.name](now, dt, eye, me);
        },
        eat: () => { if (now?.held) return false; return begin('eat'); },
        stop: () => { if (now) end(4); },
        /** The ninja has reached him. True when he was there to be reached. */
        cut: () => { if (now?.step !== 'pays') return false; end(); return true; },
        get name() { return now?.name ?? ''; },
        /** Whose head he is on, or null. */
        get rides() { return now?.name === 'ride' && now.on ? now.who : null; },
        get holds() { return !!now?.held; },
        /** What he is doing with what is not his: '' when he has not got it. */
        get robs() { return now?.name === 'rob' && now.step !== 'sneaks' ? now.step : ''; },
        /** How full he is, from 1 to 0. */
        get full() { return Math.min(1, full / .6); },
        start: (name) => { if (now) end(0); return name === 'eat' ? begin('eat') : START[name](); },
    };
}

/** Small flames with his eyes. They go apart, they look for each other, and then there is one of him. */
export function makeFlames(T) {
    const spots = Array.from({ length: MOST }, () => new T.Vector3()), life = new T.InstancedBufferAttribute(new Float32Array(MOST * 2), 2).setUsage(T.DynamicDrawUsage), shape = new T.PlaneGeometry(2, 2), time = { value: 0 }, mat = new T.Matrix4(), goal = new T.Vector3();
    shape.setAttribute('spark', life);
    const object = new T.InstancedMesh(shape, new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { time },
        vertexShader: `attribute vec2 spark; varying vec2 p; varying float n;
            void main() { p = position.xy; n = spark.x; vec4 at = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float a = spark.y; at.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * p * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * at; }`,
        fragmentShader: `uniform float time; varying vec2 p; varying float n;
            void main() {
                float up = clamp((p.y + .55) / 1.5, 0., 1.), t = time * 7. + n * 40.;
                float x = p.x + (sin(p.y * 4. - t) * .16 + sin(p.y * 7. - t * 1.7) * .07) * up;
                // A drop that ends in a point: round below, licking above.
                float wide = .52 * sqrt(max(0., 1. - pow((p.y + .30) / .55, 2.)));
                if (p.y > -.30) wide = .52 * pow(1. - clamp((p.y + .30) / 1.22, 0., 1.), 1.25);
                float d = abs(x) - wide, a = smoothstep(.05, -.03, d);
                float core = smoothstep(.0, -.26, d) * (1. - up);
                vec3 c = mix(vec3(.34, .08, .86), vec3(.62, .36, 1.), smoothstep(0., -.14, d)); c = mix(c, vec3(.20, .07, .42), core * .85);
                vec2 e = vec2(abs(p.x) - .19, p.y + .26); e = vec2(.95 * e.x + .31 * e.y, -.31 * e.x + .95 * e.y);
                float lid = max(length(e / vec2(.125, .085)) - 1., (e.y - .02) * 14.);
                c = mix(c, vec3(.97, .92, 1.), smoothstep(.18, -.05, lid));
                float halo = .34 * exp(-max(d, 0.) * 7.) * smoothstep(1., .55, length(p));
                gl_FragColor = vec4(mix(vec3(.45, .14, 1.), c, a), max(a, halo));
            }`,
    }), MOST);
    object.frustumCulled = false; object.visible = false; object.renderOrder = 3;
    let t = 9, many = 0, times = 0;
    return {
        object, spots,
        get on() { return t < APART; },
        get many() { return many; },
        /** Once is a few of them. Again while they are apart is more of them, further away. */
        burst(at) {
            const more = t < APART; times = more ? times + 1 : 1;
            const old = more ? many : 0; many = Math.min(MOST, 6 * times); t = 0;
            for (let i = old; i < many; i++) spots[i].copy(old ? spots[i % old] : at);
            object.visible = true;
            return times;
        },
        stop() { t = 9; object.visible = false; },
        /** True in the picture in which they are one again. */
        update(dt, at, size, clock) {
            if (!object.visible) return false;
            t += dt; time.value = clock;
            const far = size * (.95 + .42 * Math.min(3, times)) * (1 - smooth((t - .62) / .42));
            for (let i = 0; i < MOST; i++) {
                const turn = i * 2.39996 + clock * (1.1 + (i % 3) * .5) * (i % 2 ? 1 : -1) * .9, high = ((i * .618) % 1) * 1.7 - .8, flat = Math.sqrt(Math.max(.15, 1 - high * high * .8));
                goal.set(Math.cos(turn) * flat, high + .12 * Math.sin(clock * 6 + i), Math.sin(turn) * flat * .6).multiplyScalar(far * (.75 + (i % 4) * .14)).add(at);
                const was = spots[i].x; spots[i].lerp(goal, 1 - Math.exp(-dt * (t > .62 ? 15 : 8 + (i % 4) * 2)));
                const big = i < many ? size * (.27 + (i % 3) * .05) * smooth(t / .1 + .4) : 0;
                mat.makeScale(big, big, big).setPosition(spots[i]); object.setMatrixAt(i, mat);
                life.setXY(i, (i * .618) % 1, clamp((was - spots[i].x) / Math.max(dt, .001) * -.05, -.7, .7));
            }
            object.instanceMatrix.needsUpdate = life.needsUpdate = true;
            if (t < APART) return false;
            object.visible = false;
            return true;
        },
    };
}

/** The button he walks off with. It swings under him, falls, bounces where it belongs and can be pressed the whole time. */
export function makeLoot(button) {
    let x = 0, y = 0, vx = 0, vy = 0, lean = 0, state = 'home', rest = null;
    const put = () => { button.style.transform = state === 'home' ? '' : `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${lean.toFixed(3)}rad)`; };
    return {
        get state() { return state; },
        /** The middle of it where it belongs, in dots; null when it is not there to be taken. */
        home() { if (state !== 'home') return null; const { left, top, width, height } = button.getBoundingClientRect(); return [left + width / 2, top + height / 2, width, height]; },
        take() { rest = this.home(); if (rest) { state = 'held'; x = y = vx = vy = lean = 0; } },
        drop() { if (state === 'held') state = 'falls'; },
        reset() { state = 'home'; put(); },
        update(dt, at, width) {
            if (state === 'home') return;
            if (state === 'held' && at) {
                const half = rest[2] / 2 + 8, gx = clamp(at[0], half, width - half) - rest[0], gy = Math.min(0, at[1] - rest[1]), k = 1 - Math.exp(-dt * 16), ox = x, oy = y;
                x += (gx - x) * k; y += (gy - y) * k; vx = (x - ox) / Math.max(dt, .001); vy = (y - oy) / Math.max(dt, .001);
                lean += (clamp(vx * .0011, -.5, .5) - lean) * (1 - Math.exp(-dt * 7));
            } else {
                vy += 2600 * dt; y += vy * dt; if (y > 0) { y = 0; vy = Math.abs(vy) > 160 ? -vy * .42 : 0; }
                x *= Math.exp(-dt * 5); lean *= Math.exp(-dt * 9);
                if (!y && !vy && Math.abs(x) < .6) state = 'home';
            }
            put();
        },
    };
}
