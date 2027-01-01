/* What the game (rules.js) looks like: the digits of pi with eyes in them, him while somebody plays him, what flies and what breaks. */
import { makeGame, BLOWS, POWERS } from './rules.js';
import { makeBody, makeStone, distance } from './pi.js';

// The digits as strokes of a pen, feet on the ground, about one high. `o` is a stroke that closes. Then where the eyes are.
const DIGITS = [
    { o: [[0, .96], [-.27, .80], [-.33, .50], [-.27, .20], [0, .06], [.27, .20], [.33, .50], [.27, .80]], eyes: [0, .52, .15] },
    { lines: [[[-.20, .76], [.04, .95]], [[.04, .95], [.04, .08]], [[-.18, .08], [.26, .08]]], eyes: [.04, .66, .12] },
    { lines: [[[-.27, .74], [-.18, .92], [.04, .97], [.25, .84], [.25, .62], [.06, .40], [-.27, .09]], [[-.27, .09], [.30, .09]]], eyes: [.02, .70, .14] },
    { lines: [[[-.26, .84], [-.06, .97], [.18, .92], [.26, .74], [.14, .57], [-.05, .52]], [[-.05, .52], [.18, .47], [.29, .28], [.18, .11], [-.06, .05], [-.27, .18]]], eyes: [0, .74, .14] },
    { lines: [[[.10, .96], [-.32, .36]], [[-.32, .36], [.34, .36]], [[.15, .66], [.15, .07]]], eyes: [-.02, .44, .15] },
    { lines: [[[.26, .94], [-.20, .94]], [[-.20, .94], [-.24, .56]], [[-.24, .56], [.04, .62], [.27, .46], [.27, .22], [.06, .06], [-.25, .14]]], eyes: [.02, .36, .15] },
    { lines: [[[.20, .95], [-.10, .78], [-.28, .48], [-.29, .30]]], o: [[0, .58], [-.27, .44], [-.28, .20], [0, .06], [.27, .20], [.27, .44]], eyes: [0, .33, .14] },
    { lines: [[[-.30, .93], [.30, .93]], [[.30, .93], [.10, .52], [-.04, .07]]], eyes: [.04, .88, .15] },
    { o: [[0, .97], [-.22, .86], [-.20, .64], [0, .54], [.20, .64], [.22, .86]], o2: [[0, .54], [-.28, .40], [-.29, .18], [0, .05], [.29, .18], [.28, .40]], eyes: [0, .76, .11] },
    { lines: [[[-.20, .06], [.10, .24], [.28, .52], [.29, .70]]], o: [[0, .97], [-.27, .82], [-.27, .58], [0, .45], [.27, .58], [.27, .82]], eyes: [0, .70, .14] },
];
const FAT = .125, HIGH = 1.25;

function merge(T, list) {
    const position = [], normal = [], index = [];
    for (const shape of list) {
        const base = position.length / 3, { position: p, normal: n } = shape.attributes;
        for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); }
        for (const i of shape.index.array) index.push(base + i);
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(position, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); out.setIndex(index);
    return out;
}
function digitShape(T, { lines = [], o, o2 }) {
    const at = ([x, y]) => new T.Vector3(x, y, 0), parts = [];
    for (const line of lines) {
        const way = line.length > 2 ? new T.CatmullRomCurve3(line.map(at), false, 'centripetal') : new T.LineCurve3(at(line[0]), at(line[1]));
        parts.push(new T.TubeGeometry(way, line.length > 2 ? 26 : 1, FAT, 14));
        for (const end of [line[0], line.at(-1)]) { const cap = new T.SphereGeometry(FAT, 14, 10); cap.translate(end[0], end[1], 0); parts.push(cap); }
    }
    for (const ring of [o, o2]) if (ring) parts.push(new T.TubeGeometry(new T.CatmullRomCurve3(ring.map(at), true, 'centripetal'), 44, FAT, 14, true));
    return merge(T, parts);
}

export function makePlay(T, { world, ring, points, size, me, him, motion, trails, lens, camera, system, knight, bots, ninja, shake, save }) {
    const top = 0, holder = new T.Group(), spot = new T.Vector3();
    world.add(holder);
    // Where the string leaves the stone there is light to run on.
    const bridge = new T.ShaderMaterial({ uniforms: { time: { value: 0 }, show: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
        vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'varying vec2 at;uniform float time,show;void main(){float run=fract(at.x*3.-time*.5),line=smoothstep(.5,.0,abs(at.y-.5));gl_FragColor=vec4(vec3(.50,.20,1.)*(.30+.9*step(.62,run))*line,show);\n#include <colorspace_fragment>\n}' });
    {
        const place = [], uv = [], index = []; let long = 0;
        for (let i = 0; i <= 420; i++) {
            const at = ring.at(i / 420 * ring.whole), off = distance(at.x / size, at.y / size) > .0011, n = place.length / 3;
            if (!off) { long = 0; continue; }
            for (const z of [-.42, .42]) { place.push(at.x, at.y, z + .1); uv.push(i / 420 * ring.whole, z > 0 ? 1 : 0); }
            if (long++) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
        }
        const strip = new T.BufferGeometry(); strip.setAttribute('position', new T.Float32BufferAttribute(place, 3)); strip.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); strip.setIndex(index);
        holder.add(new T.Mesh(strip, bridge));
    }
    // --- the digits
    const shapes = [], skin = makeStone(T, '#c9bdea', '#ffffff', [60, 90]), lit = new T.MeshBasicMaterial({ color: '#ffffff' }), ink = new T.MeshBasicMaterial({ color: '#07020f' }), mean = new T.MeshBasicMaterial({ color: '#9a4dff' });
    const eye = new T.SphereGeometry(1, 12, 10), toe = new T.SphereGeometry(1, 12, 8), plate = new T.CylinderGeometry(.52, .52, .10, 6);
    plate.rotateZ(Math.PI / 2);
    const free = Array.from({ length: 10 }, () => []), live = new Map();
    function body(d) {
        const made = free[d].pop();
        if (made) return made;
        shapes[d] ??= digitShape(T, DIGITS[d]);
        const slot = new T.Group(), all = new T.Group(), sign = new T.Group(), skinned = new T.Mesh(shapes[d], skin), [x, y, wide] = DIGITS[d].eyes, feet = [], eyes = [];
        sign.add(skinned);
        for (const side of [-1, 1]) {
            const one = new T.Mesh(eye, ink), dot = new T.Mesh(eye, mean), foot = new T.Mesh(toe, ink);
            one.position.set(x + side * wide, y, FAT * .92); one.scale.set(.075, .105, .05); one.rotation.z = side * .30;
            dot.position.set(x + side * wide * .92, y - .015, FAT * .92 + .045); dot.scale.set(.032, .048, .02);
            foot.position.set(side * .15, .0, .04); foot.scale.set(.10, .065, .14);
            sign.add(one, dot); all.add(foot); feet.push(foot); eyes.push(one, dot);
        }
        let shield = null;
        if (d === 4) { shield = new T.Mesh(plate, new T.MeshBasicMaterial({ color: '#8b4dff' })); shield.position.set(.60, .46, .05); all.add(shield); }
        all.add(sign); slot.add(all); holder.add(slot);
        return { d, slot, all, sign, skinned, feet, eyes, shield, turn: 0, squash: 0 };
    }
    /** Somewhere on the line, `h` over it. */
    function put(slot, x, h, scale = 1, z = .25) {
        const at = ring.at(top - x);
        slot.position.set(at.x - Math.sin(at.turn) * h, at.y + Math.cos(at.turn) * h, z);
        slot.rotation.z = at.turn;
        slot.scale.setScalar(scale);
    }
    // --- what breaks, in small pieces of pi
    const COUNT = 220, chip = makeBody(T, points.filter((_, i) => i % 9 === 0), 2.1, .016), bits = new T.InstancedMesh(chip, new T.MeshBasicMaterial({ color: '#ffffff' }), COUNT), fly = Array.from({ length: COUNT }, () => ({ life: 0 })), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), S = new T.Vector3(), violet = new T.Color('#8b4dff'), pale = new T.Color('#e6dcff');
    bits.frustumCulled = false; for (let i = 0; i < COUNT; i++) { bits.setMatrixAt(i, M.makeScale(0, 0, 0)); bits.setColorAt(i, pale); }
    holder.add(bits);
    let next = 0;
    function burst(x, h, n, hard, way = 0) {
        const at = ring.at(top - x), c = Math.cos(at.turn), s = Math.sin(at.turn);
        for (let i = 0; i < n; i++) {
            const one = fly[next], a = Math.random() * 6.28, v = hard * (.4 + Math.random()), along = Math.cos(a) * v + way * hard * .8, up = Math.sin(a) * v + hard * .5;
            Object.assign(one, { life: .5 + Math.random() * .5, t: 0, x: at.x - s * h, y: at.y + c * h, z: .3, vx: c * along - s * up, vy: s * along + c * up, vz: (Math.random() - .3) * hard, down: [s, -c], size: .5 + Math.random() * .9, spin: Math.random() * 9 - 4.5 });
            bits.setColorAt(next, Math.random() < .5 ? violet : pale);
            next = (next + 1) % COUNT;
        }
        bits.instanceColor.needsUpdate = true;
    }
    // --- what is thrown: a cut in the air
    const arc = new T.TorusGeometry(.36, .055, 6, 18, 2.2), shots = Array.from({ length: 6 }, () => { const one = new T.Mesh(arc, new T.MeshBasicMaterial({ color: '#ffffff' })); one.visible = false; holder.add(one); return one; });
    const shade = new T.Mesh(new T.CircleGeometry(.5, 24), new T.MeshBasicMaterial({ color: '#b98cff', transparent: true, opacity: .8, depthTest: false })), shades = Array.from({ length: 6 }, () => { const one = shade.clone(); one.visible = false; holder.add(one); return one; });

    let game = null, heading = 0, stride = 0, clock = 0, hold = 0, split = 0, seen = null;
    const input = { way: 0 };
    const page = (x, h) => { const at = ring.at(top - x); return world.localToWorld(spot.set(at.x - Math.sin(at.turn) * h, at.y + Math.cos(at.turn) * h, .3)).project(camera); };
    const ripple = (x, h, hard, wide = .9) => { const p = page(x, h); lens.ring(p.x, p.y, hard, .7, wide); };
    const SCALE = .84;

    function tell(event) {
        const { type, foe } = event, h = game.him;
        if (foe && (type === 'down' || type === 'left')) { const made = live.get(foe.id); if (made) { live.delete(foe.id); made.slot.visible = false; free[made.d].push(made); } }
        if (type === 'hit') { burst(foe.x, foe.h + .6, event.how === 'slam' ? 7 : 5, 2.6, Math.sign(foe.push ?? 0)); const made = live.get(foe.id); if (made) { made.flash = .09; made.squash = 1; } if (event.how === 'blow' || event.how === 'slam') hold = Math.max(hold, .035 + event.hard * .018); }
        if (type === 'down') { burst(foe.x, foe.h + .6, 15, 4.4, Math.sign(foe.push ?? 0)); shake(.10); }
        if (type === 'block') { const made = live.get(foe.id); if (made) made.squash = .6; burst(foe.x - Math.sign(game.gap(h.x, foe.x)) * .6, .6, 3, 2); }
        if (type === 'slam') { shake(.34); ripple(h.x, .1, .10, 1.3); burst(h.x, .1, 14, 4); }
        if (type === 'thud') { shake(.12); burst(foe.x, .1, 5, 2.5); }
        if (type === 'land') burst(h.x, .05, 3, 1.2);
        if (type === 'dash') ripple(h.x, .7, .05, .6);
        if (type === 'hurt') { shake(.4); hold = .09; ripple(h.x, .7, .07, .7); }
        if (type === 'caught') { knight?.ask('guard', true); shake(.3); ripple(h.x, .7, .14, 2); system.say({ says: 'PiKnight caught you.', then: 'He does that once every ten.' }); }
        if (type === 'over') { shake(.6); hold = .2; ripple(h.x, .7, .18, 2.4); system.say({ says: 'Reality needs to restart.', then: `You keep the ${Math.floor(event.count / 10) * 10} you had.` }); }
        if (type === 'ten') { knight?.ask(event.count % 20 ? 'salute' : 'cheer', true); ripple(h.x, .7, .06, 1.8); }
        if (type === 'learned') system.say({ says: event.power.says, then: `New. Press ${POWERS.indexOf(event.power) + 1} when the bar is full enough.` });
        if (type === 'realm' && event.realm.says) system.say({ says: event.realm.says });
        if (type === 'nines') system.say({ says: 'Six nines in a row.', then: 'They really are there. Nobody knows why.' });
        if (type === 'power') { const { name } = event.power; if (name === 'cut') { split = .001; shake(.3); } else ripple(h.x, .7, .12, 2.2); if (name === 'shadows') bots.come(); if (name === 'ninja') ninja.come(); }
        if (type === 'wrote' || type === 'again') save(game.written);
        seen?.(event, game);
    }

    /** Him, as he is this moment in the game. */
    function wear(dt) {
        const h = game.him, clip = (name, t = .1) => motion.show(motion.bake(name), t, undefined, heading);
        heading += (h.way * Math.PI / 2 * .86 - heading) * (1 - Math.exp(-22 * dt));
        const man = him.man, made = h.strike && motion.bake(BLOWS[h.strike.n]);
        him.hands('both');
        let tip = 0, lift = 0;
        if (h.hurt > 0) clip('ouch');
        else if (h.dash > 0) clip('rush');
        else if (h.dive) clip('dive');
        else if (made) clip(BLOWS[h.strike.n], h.strike.t);
        else if (h.h > 0) { const turn = h.flip ? Math.min(1, h.air / .52) : 0; if (h.flip && turn < 1) { clip('tuck'); tip = turn * Math.PI * 2; lift = .78; } else clip('leap'); } else if (h.landed > 0) clip('landed');
        else if (Math.abs(h.speed) > .5) { stride += Math.abs(h.speed) / SCALE * dt / 2.5; clip('run', .1 + (stride % 1) * .4); } else clip('guard');
        h.landed = Math.max(0, (h.landed ?? 0) - dt);
        man.position.x = 0;
        // Over he goes, round his middle and not round his feet.
        if (tip) { const a = -h.way * tip; spot.copy(man.position); man.quaternion.premultiply(Q.setFromAxisAngle(S.set(0, 0, 1), a)); man.position.set(Math.sin(a) * lift, lift - Math.cos(a) * lift, 0).add(spot); }
        man.visible = !(h.safe > 0 && h.hurt <= 0 && Math.sin(clock * 34) < -.45);
        put(me.slot, h.x, h.h, SCALE, .30);
        me.slot.updateWorldMatrix(true, true);
        if (made) { const k = { position: me.slot.worldToLocal(new T.Vector3().copy(camera.position)) }; (made.trails ?? []).forEach(([limb, from, to], i) => { if (h.strike.t > from && h.strike.t < to + .06) trails[i].draw((s, out) => out.copy(motion.point(made, Math.max(from, Math.min(s, to)), limb, undefined, heading)).setX(out.x), h.strike.t, .09, .07, k); }); }
    }
    function foes(dt) {
        let n = 0;
        for (const foe of game.foes) {
            let made = live.get(foe.id);
            if (!made) { made = body(foe.d); made.slot.visible = true; made.turn = foe.way; made.squash = 0; made.spin = 0; live.set(foe.id, made); burst(foe.x, .2, 5, 2); }
            const in_ = Math.min(1, foe.born / .34), pop = foe.state === 'over' ? 1 : 1 + 2.2 * (in_ - 1) ** 3 + 1.2 * (in_ - 1) ** 2, { all, sign } = made;
            put(made.slot, foe.x, foe.h, Math.max(.001, HIGH * foe.size * pop));
            made.slot.visible = foe.state !== 'over';
            made.turn += (foe.way - made.turn) * (1 - Math.exp(-10 * dt));
            made.squash *= Math.exp(-9 * dt);
            made.flash = Math.max(0, (made.flash ?? 0) - dt);
            made.skinned.material = made.flash > 0 ? lit : skin;
            // They lean the way they go, hop from foot to foot, pull back before they strike.
            const t = foe.born * 7, moves = foe.h <= 0 && foe.state === 'come', wind = foe.state === 'wind' ? Math.min(1, foe.t / .4) : 0, tired = foe.state === 'tired', go = foe.state === 'go';
            const step = moves ? Math.abs(Math.sin(t)) : 0, low = made.squash * .28 + wind * .20 + (foe.h <= 0 && foe.d === 2 ? .22 * Math.sin(Math.min(1, foe.t / .55) * Math.PI) : 0);
            sign.position.y = step * .07;
            sign.scale.set(1 + low * .6, 1 - low, 1 + low * .6);
            all.rotation.set(0, made.turn * .42, 0);
            let roll = moves ? Math.sin(t) * .09 - foe.way * .10 : wind ? foe.way * .30 * wind + Math.sin(foe.t * 60) * .03 : go ? -foe.way * .55 : tired ? Math.sin(foe.t * 9) * .22 : 0;
            if (foe.d === 0 || (foe.d === 6 && go)) { made.spin -= foe.way * dt * (foe.d ? 15 : 5.5); roll = made.spin; }
            if (foe.d === 5) { roll = Math.sin(foe.born * 2.4) * .14; sign.position.y = Math.sin(foe.born * 3.1) * .08; }
            sign.rotation.z = roll; sign.position.x = Math.sin(roll) * .5 * 1; sign.position.y += .5 - Math.cos(roll) * .5;
            made.feet.forEach((foot, i) => { foot.visible = foe.d !== 0 && foe.d !== 5 && !(foe.d === 6 && go); foot.position.y = .03 + (moves ? Math.max(0, Math.sin(t + i * Math.PI)) * .13 : 0); });
            if (made.shield) { made.shield.position.x = .60 * Math.sign(foe.way) * (made.squash > .1 ? .86 : 1); made.shield.rotation.y = 0; }
            if (foe.d === 9 && (foe.state === 'over' || foe.state === 'fall') && n < shades.length) { const mark = shades[n++]; mark.visible = true; put(mark, foe.x, .03, 1, .62); mark.scale.set(.5 + Math.min(1, foe.t) * .5, .10, 1); }
        }
        for (; n < shades.length; n++) shades[n].visible = false;
        shots.forEach((one, i) => { const shot = game.shots[i]; one.visible = !!shot; if (!shot) return; put(one, shot.x, shot.h); one.rotation.z += shot.way > 0 ? -1.1 : Math.PI - 1.1; one.material.color.set(shot.his ? '#a862ff' : '#ffffff'); });
        for (let i = 0; i < COUNT; i++) {
            const one = fly[i];
            if (one.life <= 0) continue;
            one.t += dt;
            const left = 1 - one.t / one.life;
            if (left <= 0) { one.life = 0; bits.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
            one.vx += one.down[0] * 9 * dt; one.vy += one.down[1] * 9 * dt;
            one.x += one.vx * dt; one.y += one.vy * dt; one.z += one.vz * dt;
            bits.setMatrixAt(i, M.compose(spot.set(one.x, one.y, one.z), Q.setFromEuler(E.set(one.spin * one.t, one.spin * one.t * 1.3, one.spin * one.t)), S.setScalar(one.size * left)));
        }
        bits.instanceMatrix.needsUpdate = true;
    }

    return {
        input,
        get on() { return !!game; },
        get game() { return game; },
        get split() { return split; },
        /** `tells` hears everything that happens. */
        begin(from, tells) { game = makeGame({ whole: ring.whole, from }); seen = tells; heading = 0; stride = 0; me.act = me.walk = null; seen({ type: 'again', count: from }, game); },
        end() { for (const made of live.values()) { made.slot.visible = false; free[made.d].push(made); } live.clear(); game = null; split = lens.u.split.value = 0; him.man.visible = true; him.hands(null); him.man.position.set(0, 0, 0); him.man.quaternion.identity(); for (const one of [...shots, ...shades]) one.visible = false; seen?.({ type: 'left all' }); },
        /** One frame. He holds for a moment when a blow lands. */
        update(dt) {
            clock += dt;
            const { uniforms } = bridge;
            uniforms.time.value = clock; uniforms.show.value += ((game ? 1 : 0) - uniforms.show.value) * (1 - Math.exp(-4 * dt));
            if (!game) { foesIdle(dt); return; }
            hold -= dt;
            const now = hold > 0 ? dt * .06 : dt;
            const pressed = { ...input };
            for (const name of ['jump', 'strike', 'dash', 'power']) delete input[name];
            // Not more than a sixtieth at once, so nothing goes through anything.
            for (let left = now, first = true; left > 1e-5; left -= 1 / 60, first = false) for (const event of game.step(Math.min(left, 1 / 60), first ? pressed : { way: pressed.way })) tell(event);
            if (split > 0) { split = Math.min(1, split + dt / 1.1); const k = split < .5 ? 1 - (1 - split * 2) ** 3 : 1 - ((split - .5) * 2) ** 2; const p = page(game.him.x, .7); lens.u.along.value = p.x; lens.u.split.value = k * .085; if (split >= 1) split = lens.u.split.value = 0; }
            foes(now);
            wear(now);
        },
    };
    function foesIdle(dt) { for (const one of fly) if (one.life > 0) { game = { foes: [], shots: [] }; foes(dt); game = null; break; } }
}

