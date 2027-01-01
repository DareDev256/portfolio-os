/* The other side. Rogue goes through the pale pi and on through one pi after the next, each turned a quarter further than the last, and
 * between them is what James has made. Nobody here moves forward: the whole line of pis comes towards the eye, so Rogue stays in reach. */
import { digits, makeBody, makeStone } from './pi.js';
import { makeGold } from './things.js';
import { makeSteps } from './runners.js';
import { SECRET, STOPS } from './stops.js';

const GAP = 36, EYE = 12, WIDE = 6.2, HIGH = WIDE * 9 / 16, QUARTER = Math.PI / 2, ARCH = 250, HOLE = [-.004, -.021];
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const pop = (x) => { x = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.0 * x ** 3 + 1.0 * x * x; };
const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt));
export const PLACES = [...STOPS, SECRET];

/** A pane with one bright line round it and a second one that runs past the corners, like the windows of his system. */
function makeFrame(T, w, h) {
    return new T.Mesh(new T.PlaneGeometry(w + 1.2, h + 1.2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { size: { value: new T.Vector2(w, h) } },
        vertexShader: 'varying vec2 at;void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 at;uniform vec2 size;void main(){
            vec2 d=abs(at)-size*.5;float out_=length(max(d,0.))+min(max(d.x,d.y),0.);
            float line=smoothstep(.022,.008,abs(out_-.035)),glow=exp(-max(0.,out_)*5.5)*step(0.,out_)*.30*smoothstep(.58,.2,out_);
            float two=smoothstep(.016,.006,abs(d.y-.15))*step(d.x,.13)+smoothstep(.016,.006,abs(d.x-.15))*step(d.y,.13);
            gl_FragColor=vec4(vec3(.46,.17,1.)*(line*1.3+glow+two*.55)+vec3(.35,.3,.3)*line,1.);
            #include <colorspace_fragment>
        }` }));
}

/** A film on a pane. The picture comes first, the film only once somebody is standing in front of it. */
function makeScreen(T, { file }, reduce) {
    const all = new T.Group(), skin = new T.MeshBasicMaterial({ color: '#07030f', toneMapped: false }), pane = new T.Mesh(new T.PlaneGeometry(WIDE, HIGH), skin);
    let video = null, asked = false;
    all.add(makeFrame(T, WIDE, HIGH), pane);
    pane.position.z = .02;
    const wear = (map) => { map.colorSpace = T.SRGBColorSpace; map.minFilter = T.LinearFilter; map.generateMipmaps = false; skin.map?.dispose(); skin.map = map; skin.color.set('#ffffff'); skin.needsUpdate = true; };
    return {
        object: all,
        ready(done) { if (asked) return; asked = true; new T.TextureLoader().load(`${file}.webp`, (map) => { if (!video?.worn) wear(map); done?.(); }); },
        play() {
            if (reduce) return;
            if (!video) {
                video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto', src: `${file}.mp4` });
                video.addEventListener('playing', () => { if (!video.worn) { video.worn = true; wear(new T.VideoTexture(video)); } });
            }
            video.play()?.catch?.(() => { /* The picture stays. */ });
        },
        pause() { video?.pause(); },
    };
}

/** The dark screen from close by. It is full of pi, and what it says is found in there. */
function makeBack(T) {
    const all = new T.Group(), canvas = document.createElement('canvas'), COLS = 30, ROWS = 12, CW = 36, CH = 58;
    canvas.width = COLS * CW; canvas.height = ROWS * CH;
    const ink = canvas.getContext('2d'), map = new T.CanvasTexture(canvas), high = WIDE * canvas.height / canvas.width, source = digits(), pi = Array.from({ length: COLS * ROWS }, () => String(source.next().value));
    map.colorSpace = T.SRGBColorSpace; map.minFilter = T.LinearFilter; map.generateMipmaps = false;
    const slab = new T.Mesh(new T.BoxGeometry(WIDE + .3, high + .3, .3), new T.MeshBasicMaterial({ color: '#040108' })), face = new T.Mesh(new T.PlaneGeometry(WIDE, high), new T.MeshBasicMaterial({ map, toneMapped: false }));
    slab.position.z = -.17; face.position.z = .01;
    all.add(makeFrame(T, WIDE + .3, high + .3), slab, face);
    // One light for everybody who starred the tool on GitHub.
    const u = { time: { value: 0 }, shown: { value: 0 }, size: { value: Math.min(2, globalThis.devicePixelRatio || 1) } }, lights = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: 'attribute float nth;uniform float time,shown,size;varying float on;void main(){vec4 p=modelViewMatrix*vec4(position,1.);on=smoothstep(0.,1.,shown*1.4-nth)*(.55+.45*sin(time*1.7+nth*91.));gl_Position=projectionMatrix*p;gl_PointSize=min(34.,230./-p.z)*size;}',
        fragmentShader: 'varying float on;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4((vec3(.5,.2,1.)*exp(-d*4.)+vec3(1.,.9,1.)*smoothstep(.22,.08,d))*on,1.);}' }));
    lights.frustumCulled = false; lights.position.z = -1.6;
    all.add(lights);
    let says = [], since = 0, last = -1;
    return {
        object: all,
        tell({ stars, fcp, cut, when }) {
            says = [[1, '> who is there'], [3, 'termcut pro', cut], [4, when && `released ${when}`], [5, 'your agent cuts, you watch'], [7, 'final cut pro mcp', fcp], [8, stars && `${stars} stars on github`], [10, '> ']].filter(([, text]) => text)
                .map(([row, text, more]) => [row, more ? text + more.padStart(COLS - 4 - text.length) : text]);
            const n = Math.min(3000, stars || 0), spot = [], nth = [];
            for (let i = 0; i < n; i++) { const a = i * 2.39996, r = 3.1 + 2.5 * Math.sqrt((i + .5) / n); spot.push(Math.cos(a) * r * 1.18, Math.sin(a) * r * .84, Math.sin(i * 7.1) * .9); nth.push(i / n); }
            lights.geometry.setAttribute('position', new T.Float32BufferAttribute(spot, 3)); lights.geometry.setAttribute('nth', new T.Float32BufferAttribute(nth, 1));
        },
        restart() { since = 0; last = -1; },
        update(dt, time, still) {
            since += dt; u.time.value = time; u.shown.value = still ? 1.5 : since / 2.2;
            const tick = Math.floor(since * 15);
            if (tick === last) return;
            last = tick;
            ink.fillStyle = '#05010d'; ink.fillRect(0, 0, canvas.width, canvas.height);
            ink.font = '500 44px ui-monospace, Menlo, Consolas, monospace'; ink.textAlign = 'center'; ink.textBaseline = 'middle';
            const lines = new Map(says), done = still ? 99 : (since - .5) * 1.1;
            for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
                const text = lines.get(r), mark = text?.[c - 2] ?? '', found = done - r * .16 > ((r * 31 + c * 17) % 23) / 23, x = (c + .5) * CW, y = (r + .5) * CH;
                if (text !== undefined && found) {
                    if (mark.trim()) { ink.fillStyle = r === 3 || r === 7 || text[0] === '>' ? '#f6f0ff' : '#b58cff'; ink.fillText(mark, x, y); } else if (r === 10 && c === 4 && since % 1.1 < .6) { ink.fillStyle = '#f6f0ff'; ink.fillRect(x - CW / 2, y - 22, CW * .8, 42); }
                } else { const one = pi[(r * COLS + c + (found ? 0 : tick * 7)) % pi.length]; ink.fillStyle = text !== undefined && !found ? '#7a3dff' : '#1f0b4d'; ink.fillText(one, x, y); }
            }
            map.needsUpdate = true;
        },
    };
}

export function makeHall(T, { points, wall, rogue, lens, people, reduce, tell = () => {} }) {
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .1, 120), line = new T.Group(), white = new T.DirectionalLight('#fff1f6', 2.5), violet = new T.DirectionalLight('#a447ff', 3.4);
    white.position.set(-2, 4, 6); violet.position.set(-2, 3, -4);
    scene.add(white, violet, new T.HemisphereLight('#dbc9ef', '#4a1c6e', 1.9), line);
    for (const light of scene.children) if (light.isLight) light.layers.enable(1);
    camera.position.z = EYE;
    camera.layers.enable(1);
    // The pis he goes through. Dark faces, and light along the edges.
    const stone = makeStone(T, '#050112', '#5a22c9', [17, 52]), arch = makeBody(T, points, ARCH, .006), lamp = stone.uniforms.glows.value[0];
    arch.translate(-HOLE[0] * ARCH, -HOLE[1] * ARCH, 0);
    for (let i = -1; i <= PLACES.length; i++) for (const off of [8, 15, 22]) {
        const one = new T.Mesh(arch, stone);
        one.position.z = -(i * GAP + off);
        one.rotation.z = QUARTER * (i + smooth(off / GAP)) + Math.sin(i * 3 + off) * .22;
        line.add(one);
    }
    const seatStone = makeStone(T, '#290784', '#b06cff', [60, 90]), flat = new T.Quaternion();
    let steps = null, back = null, seat = null;
    const places = PLACES.map((stop, i) => {
        const holder = new T.Group(), stand = new T.Group(), swing = new T.Group(), one = { stop, holder, stand, swing, open: 0, screen: null };
        holder.position.z = -i * GAP; holder.rotation.z = i * QUARTER;
        holder.add(stand); stand.add(swing); line.add(holder);
        if (stop.film) { one.screen = makeScreen(T, stop.film, reduce); one.screen.object.position.y = .3; swing.add(one.screen.object); }
        if (stop.kind === 'gold') { const gold = makeGold(T); gold.scale.setScalar(3.1); gold.position.y = .1; swing.add(gold); }
        if (stop.kind === 'bots') steps = makeSteps(T, swing);
        if (stop.kind === 'back') { back = makeBack(T); back.object.position.y = .3; swing.add(back.object); }
        if (stop.kind === 'seat') {
            const pi = new T.Mesh(makeBody(T, points, 21, .0125), seatStone);
            seat = new T.Group(); seat.position.set(-1.75, -2.25, 1.9);
            pi.position.y = -.0434 * 21; seat.add(pi); stand.add(seat);
        }
        holder.visible = false;
        return one;
    });
    back.tell({});

    const spot = new T.Vector3(), look = new T.Vector3(), held = { on: false, yaw: 0, pitch: 0, x: 0, y: 0 };
    let on = false, travel = 0, from = 0, to = 0, t = 0, long = 1, moving = false, leaving = false, past = 0, wide = true, half = 5, last = 0;
    const turned = (x) => { const i = Math.floor(x); return QUARTER * (i + smooth((x - i - .12) / .76)); };
    function go(i, start = travel) { from = start; to = i; t = 0; travel = start; const far = Math.abs(to - from); long = far <= 1 ? 1.25 + .55 * far : 1.8 + .22 * (far - 1); moving = true; if (reduce) { travel = to; t = long; } }
    function seatHim() {
        const him = people.him();
        if (!him) return;
        him.man.removeFromParent(); him.man.position.set(0, 0, 0); him.man.quaternion.identity(); him.man.updateMatrixWorld(true);
        him.pose('seated'); him.hands(null);
        if (!reduce) { him.breathe(past); him.settle(past, Math.sin(past * .37) * .22, .04 + Math.sin(past * .23) * .05); }
        him.man.updateMatrixWorld(true); him.pocket();
        him.man.position.set(0, -.60, -.02); him.man.rotation.y = Math.PI - .42;
        seat.add(him.man);
    }
    function crowd(dt, here) {
        people.bots().forEach((bot, i) => {
            const { slot } = bot, a = past * .62 + i * 2.0944, pace = reduce ? 0 : 1;
            if (slot.parent !== here.swing) here.swing.add(slot);
            slot.position.set(Math.cos(a) * 3.5, -2.45, -Math.sin(a) * 1.9 + .2); slot.rotation.set(0, Math.atan2(-Math.sin(a) * 3.5, -Math.cos(a) * 1.9), 0); slot.scale.setScalar(.95);
            bot.root.position.set(0, 0, 0); bot.root.quaternion.identity();
            bot.begin(); bot.stand(past, i * 2, 1 - pace);
            bot.phase = (bot.phase ?? i * .31) + dt * 1.55 * pace;
            bot.walk(bot.phase, pace * 1.3); bot.turn('LeftForeArm', -.75 * pace); bot.turn('RightForeArm', -.75 * pace); bot.turn('Spine', .15 * pace); bot.look(0, 0);
            bot.root.position.y = Math.abs(Math.cos(bot.phase * Math.PI * 2)) * .06 * pace;
            const count = Math.floor(bot.phase * 2 + .5);
            if (count !== bot.count) { bot.count = count; steps.put(slot.position, flat, .5, 1); }
            bot.blink((past + i * 1.7) % 5.6 < .15 ? .1 : 1);
            bot.dress({ light: .34, camera });
        });
        steps.update(past);
    }
    return {
        scene, camera, places, people,
        get on() { return on; }, get at() { return to; }, get moving() { return moving; },
        /** In, on the way to a place. */
        enter(i) {
            on = true; leaving = false; last = -9; Object.assign(held, { on: false, yaw: 0, pitch: 0, x: 0, y: 0 });
            scene.add(wall, rogue.object);
            for (const one of places) one.open = 0;
            go(i, i - .92);
            rogue.position.set(0, -.4, 2);
            tell('go', PLACES[i]);
        },
        go(i) { if (!on || leaving || i === to) return false; go(i); tell('go', PLACES[i]); return true; },
        leave() { if (!on || leaving) return false; leaving = true; go(to - .62); long = .8; tell('leave'); return true; },
        /** Everybody is handed back. */
        exit() { on = false; for (const one of places) { one.screen?.pause(); one.holder.visible = false; } },
        facts(all) { back.tell(all); back.restart(); },
        grab() { held.on = true; }, drag(x, y) { held.x = x * .16; held.y = y * .16; }, drop() { held.on = false; },
        rogue(x, y) { spot.copy(rogue.position).project(camera); return Math.hypot((spot.x - x) * camera.aspect, spot.y - y) < .30; },
        /** One step on. True once there is nothing left here to see. */
        update(dt, time) {
            past = time;
            const u = moving ? smooth(Math.min(1, (t += dt) / long)) : 1, before = travel;
            travel = from + (to - from) * u;
            const speed = Math.abs(travel - before) * GAP / Math.max(dt, .001);
            if (moving && t >= long) { moving = false; if (leaving) return true; tell('here', PLACES[to]); }
            line.position.z = travel * GAP;
            line.rotation.z = -turned(travel);
            // Each pi he goes through gives a little as he passes.
            const gate = Math.floor((travel * GAP - 8 + EYE) / 7);
            if (gate !== last) { if (last > -9 && moving && speed > 9) lens.ring(0, 0, .05, .5, 1.5); last = gate; }
            held.yaw = held.on ? Math.max(-1.1, Math.min(1.1, held.yaw + held.x)) : ease(held.yaw, 0, 2.4, dt); held.pitch = held.on ? Math.max(-.6, Math.min(.6, held.pitch + held.y)) : ease(held.pitch, 0, 2.4, dt);
            held.x = held.y = 0;
            places.forEach((one, i) => {
                const near = Math.abs(travel - i), here = near < .10 && i === Math.round(to) && !leaving;
                if (near < .6 || (i === to && moving)) one.screen?.ready(reduce ? () => tell('draw') : undefined);
                if (here && !one.here) { one.screen?.play(); if (one.stop.kind === 'back') back.restart(); lens.ring(wide ? .3 : 0, .1, .06, .8, 1.2); }
                if (!here && one.here) one.screen?.pause();
                one.here = here;
                one.open = reduce ? +here : Math.min(1, Math.max(0, one.open + dt * (here ? 1.5 : -4)));
                one.holder.visible = one.open > .01;
                if (!one.holder.visible) return;
                // A thread of light first, and then all of it.
                const wideNow = pop(one.open / .42), tallNow = Math.max(.008, pop((one.open - .38) / .62));
                one.swing.scale.set(Math.max(.01, wideNow), tallNow, 1);
                one.swing.rotation.set(.02 + held.pitch + Math.sin(past * .5) * .02, (wide ? -.16 : 0) + held.yaw + Math.sin(past * .37) * (one.stop.kind === 'gold' ? .34 : .05), 0);
                if (one.stop.kind === 'seat') {
                    seat.scale.setScalar(Math.max(.01, pop((one.open - .3) / .5)));
                    seatHim();
                    people.ninja(one.swing, { x: 1.9, y: .3 + HIGH / 2 + .05, size: 1.35 * tallNow, time: past, dt });
                }
                if (one.stop.kind === 'bots') crowd(dt, one);
                if (one.stop.kind === 'back') back.update(dt, past, reduce);
            });
            // Rogue: over the edge of one pi, down into the next. Once there he waits beside what he brought us to.
            const hop = moving ? Math.abs(Math.sin(Math.PI * 3 * u)) : 0, free = moving ? Math.sin(Math.PI * Math.min(1, u * 1.02)) : 0, s = wide ? 1 : .62;
            const rest = wide ? [Math.min(half * .27 + 2.7, half * .87 - .95), -2.0, 1.6] : [half * .62, -.30, 1.6];
            spot.set(rest[0] * (1 - free) + Math.sin(u * 9) * .5 * free, (rest[1] + Math.sin(past * 1.4) * .10) * (1 - free) + (hop * 2.1 - 1.15) * free, rest[2] * (1 - free) + 1 * free);
            rogue.update({ target: spot, look: moving ? look.set(0, 0, -20) : look.set(half * .3, .4, 4), rate: 8, most: 16, excite: moving ? .8 : .35, size: (moving ? 1.5 : 1.2) * s, visible: true, flaring: moving, time: past, dt, reduce });
            lamp.set(rogue.position.x, rogue.position.y, rogue.position.z, 5 * s);
            seatStone.uniforms.glows.value[0].set(1, .4, .6, 1.6);
            return false;
        },
        get speed() { return moving ? Math.sin(Math.PI * Math.min(1, t / long)) : 0; },
        get roll() { return -turned(travel); },
        resize(aspect) {
            camera.aspect = aspect; wide = aspect > .9; camera.updateProjectionMatrix();
            half = Math.tan(16 * Math.PI / 180) * EYE * aspect;
            const size = wide ? Math.min(1, half * 1.22 / WIDE) : half * 1.86 / WIDE;
            for (const { stand } of places) { stand.scale.setScalar(size); stand.position.set(wide ? half * .27 : 0, wide ? .1 : 1.35, 0); }
        },
    };
}
