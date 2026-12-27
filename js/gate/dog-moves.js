// How Stormy moves, in numbers. Each paw has its own place on the floor and keeps it until it steps, so nothing slides.
// There is no three.js in here, so it can be tested without a graphics card. Lengths are her own: she stands .47 tall.
const TAU = Math.PI * 2;
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const smooth = (x, a = 0, b = 1) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const mix = (a, b, u) => a + (b - a) * u;
/** Up and down again between two moments, soft at both ends. */
const swell = (x, a, b) => x <= a || x >= b ? 0 : Math.sin(Math.PI * (x - a) / (b - a)) ** 2;
/** The same surprise every time: number n of a list nobody wrote down. */
const chance = (n) => { const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453; return s - Math.floor(s); };

export const PAWS = ['backL', 'frontL', 'backR', 'frontR'];
/* A walk puts down one paw after the other: back, front, and then the other side. A trot is two at a time, crosswise. */
const WALK = [0, .25, .5, .75], TROT = [0, .5, .5, 1];

/** How she goes at a speed: steps a second, the share of a step a paw is on the floor, how high it comes, who follows whom. */
export function gait(speed) {
    const trot = smooth(speed, .55, 1.05);
    return { trot, beat: clamp(1.15 + 1.05 * speed, 1.15, 3), down: mix(.68, .46, trot), high: mix(.028, .050, trot), order: WALK.map((at, i) => mix(at, TROT[i], trot)) };
}

/** Four paws on a floor. `homes` is where each one belongs under her: how far to her left, how far ahead. */
export function makePaws(homes) {
    const paws = homes.map(([x, z]) => ({ x, y: 0, z, fromX: x, fromZ: z, toX: x, toZ: z, home: [x, z], u: 1, time: .2, high: .03, air: false, late: 0, trail: 0, was: 0 }));
    let phase = 0, at = null, vx = 0, vz = 0, calm = 0;
    // From her own left and ahead to the room.
    const spot = (paw, x, z, yaw, dx = 0, dz = 0) => {
        const a = paw.home[0] + dx, b = paw.home[1] + dz, c = Math.cos(yaw), s = Math.sin(yaw);
        return [x + a * c + b * s, z - a * s + b * c];
    };
    function lift(paw, time, high) {
        paw.fromX = paw.x; paw.fromZ = paw.z;
        paw.u = 0; paw.time = time; paw.high = high; paw.air = true;
    }
    return {
        paws,
        get speed() { return Math.hypot(vx, vz); },
        get phase() { return phase; },
        /** Put down where she is, all four at once: when she first comes in, or is somewhere else the next moment. */
        place(x, z, yaw, shift = []) {
            paws.forEach((paw, i) => {
                [paw.x, paw.z] = spot(paw, x, z, yaw, ...(shift[i] ?? []));
                paw.fromX = paw.toX = paw.x; paw.fromZ = paw.toZ = paw.z;
                paw.y = 0; paw.u = 1; paw.air = false; paw.late = 0;
            });
            at = { x, z, yaw }; vx = vz = 0;
        },
        /** One moment. `shift` moves the place a paw belongs, for sitting and lying down. */
        step(dt, { x, z, yaw, shift = [] }) {
            if (!at || Math.hypot(x - at.x, z - at.z) > .6) this.place(x, z, yaw, shift);
            if (dt <= 0) return;
            const ease = 1 - Math.exp(-14 * dt);
            vx += ((x - at.x) / dt - vx) * ease;
            vz += ((z - at.z) / dt - vz) * ease;
            at.x = x; at.z = z; at.yaw = yaw;
            const speed = Math.hypot(vx, vz), g = gait(speed), going = speed > .10;
            calm = going ? 0 : calm + dt;
            if (going) phase = (phase + g.beat * dt) % 1;
            let up = 0;
            for (const paw of paws) up += Number(paw.air);
            paws.forEach((paw, i) => {
                const stand = g.down / g.beat;
                if (going) {
                    const p = (phase + g.order[i]) % 1;
                    // Its turn in the air has come.
                    if (!paw.air && p >= g.down && paw.was < g.down) lift(paw, (1 - g.down) / g.beat, g.high);
                    paw.was = p;
                }
                if (!paw.air) {
                    const [hx, hz] = spot(paw, x, z, yaw, ...(shift[i] ?? [])), off = Math.hypot(hx - paw.x, hz - paw.z);
                    paw.late = !going && off > .012 ? paw.late + dt : 0;
                    // Standing, she puts a paw right when it is far from where it belongs: one after the other, or two crosswise when all four are.
                    const partner = paws[(i + 2) % 4 ^ 1], alone = up === 0 || (up === 1 && partner.air && off > .07);
                    if (!going && alone && (off > .050 || (off > .012 && paw.late > .30))) { lift(paw, clamp(.15 + off * .5, .16, .26), clamp(.012 + off * .20, .014, .034)); up++; }
                    // Left behind by more than a leg is long: it steps, whoever's turn it is.
                    else if (off > (going ? .155 : .19)) { lift(paw, .13, .035); up++; }
                }
                if (paw.air) {
                    paw.u = Math.min(1, paw.u + dt / paw.time);
                    const left = (1 - paw.u) * paw.time;
                    // It lands as far ahead as she will have gone in half the time it then stands.
                    const ahead = left + (going ? stand / 2 : 0);
                    [paw.toX, paw.toZ] = spot(paw, x + vx * ahead, z + vz * ahead, yaw, ...(shift[i] ?? []));
                    const e = smooth(paw.u);
                    paw.x = mix(paw.fromX, paw.toX, e);
                    paw.z = mix(paw.fromZ, paw.toZ, e);
                    paw.y = paw.high * Math.sin(Math.PI * paw.u ** .78);
                    if (paw.u >= 1) { paw.air = false; paw.y = 0; paw.x = paw.toX; paw.z = paw.toZ; paw.late = 0; }
                }
                // How far it is behind its place, seen along her: a paw left behind goes up on its toes.
                const [hx, hz] = spot(paw, x, z, yaw, ...(shift[i] ?? []));
                paw.trail = (hx - paw.x) * Math.sin(yaw) + (hz - paw.z) * Math.cos(yaw);
            });
        },
    };
}

/* How she holds herself. `chest` and `hip` are the heights of her shoulders and her hips against standing, `ahead` moves her
 * shoulders, `arch` rounds her back, `neck` and `head` are how they point against level, `front` and `back` are where those
 * paws go (out, ahead), `flat` lays her heels down and `fold` her forearms. */
const HOLD = { chest: 0, hip: 0, ahead: 0, arch: 0, neck: 0, head: 0, frontOut: 0, front: 0, backOut: 0, back: 0, flat: 0, fold: 0, lean: 0, tail: 0, lids: 0, ears: 0 };
export const POSES = {
    stand: { ...HOLD },
    // Her weight goes back on her rump and her front legs stay straight.
    sit: { ...HOLD, chest: .012, hip: -.194, ahead: -.050, arch: .16, neck: .16, head: -.05, front: -.078, backOut: .040, back: .150, flat: 1, tail: -.35 },
    // Elbows and belly down.
    lie: { ...HOLD, chest: -.128, hip: -.158, ahead: .006, arch: .05, neck: -.05, head: .02, frontOut: .008, front: .070, backOut: .046, back: .110, flat: 1, fold: 1, tail: -.30 },
    // The same with her chin down and her eyes shut.
    sleep: { ...HOLD, chest: -.131, hip: -.160, ahead: .010, arch: .04, neck: -.62, head: .06, frontOut: .022, front: .078, backOut: .050, back: .110, flat: 1, fold: 1, lean: .10, tail: -.34, lids: 1, ears: -.5 },
    // Front down, rump up: come and play.
    bow: { ...HOLD, chest: -.105, hip: .012, ahead: -.030, arch: -.12, neck: .34, head: -.10, frontOut: .018, front: .105, fold: .85, tail: .55, ears: .6 },
};
const KEYS = Object.keys(HOLD);

/** What she does once and then stops doing, and for how long. */
export const ACTS = { shake: 1.05, bark: .52, tilt: 2.1, sniff: 1.9, bow: 1.5, hop: .62, yawn: 1.7 };
/** Tapped, she does these one after the other. */
export const GREETING = ['bow', 'bark', 'bark', 'hop', 'shake'];

function springTo(channel, target, dt, rate, damp = 1) {
    // Half steps keep a stiff spring steady at any frame rate.
    const n = Math.max(1, Math.ceil(dt * rate * 1.6)), h = dt / n;
    for (let i = 0; i < n; i++) { channel.v += ((target - channel.x) * rate * rate - 2 * damp * rate * channel.v) * h; channel.x += channel.v * h; }
    return channel.x;
}
const channel = (x = 0) => ({ x, v: 0 });

/** Stormy: feet, body and what is on her mind. `homes` are her four paws standing. */
export function makeStormy(homes) {
    const feet = makePaws(homes), hold = Object.fromEntries(KEYS.map((key) => [key, channel(0)]));
    const look = { yaw: channel(), pitch: channel(), roll: channel() }, ears = [channel(), channel()], tongue = [channel(), channel()], tail = [channel(), channel(), channel()], jaw = channel(.3), bodyYaw = channel(), bodyRoll = channel(), sway = channel(), lag = channel(), wag = channel();
    let pose = 'stand', t = 0, still = 0, act = null, actAt = 0, queue = [], glance = 0, eye = [0, 0], glances = 0, pantOff = 0, blink = 2.4, blinks = 0, lastYaw = null, happy = 0;
    const out = {
        paws: PAWS.map(() => ({ x: 0, y: 0, z: 0, curl: 0, toes: 0, flat: 0, fold: 0, air: false })),
        chest: 0, hip: 0, ahead: 0, arch: 0, x: 0, yaw: [0, 0], roll: [0, 0], neck: [0, 0, 0], head: [0, 0, 0], jaw: 0, tongue: [0, 0, 0], ears: [0, 0], tail: [[0, 0], [0, 0], [0, 0]], breath: 0, lids: 0, eyes: [0, 0], still: 1,
    };
    const begin = (name) => { act = name; actAt = 0; };

    return {
        out, feet,
        get pose() { return pose; },
        get act() { return act; },
        get still() { return still; },
        /** Somebody tapped her. Lying or sitting she gets up first. */
        greet() {
            const up = pose === 'stand';
            queue = up ? GREETING.slice(1) : ['shake', ...GREETING.slice(0, 4)];
            pose = 'stand';
            if (up && !act) begin(GREETING[0]);
            happy = 5.5; still = 0;
        },
        /** Something moves while she sleeps: her eyes open and she looks. */
        stir() { if (pose === 'sleep') still = Math.min(still, 1.3); },
        /** One of her acts, now. */
        play(name) { if (ACTS[name]) { queue.length = 0; begin(name); } },
        /** `ask` puts her in a pose from outside: lying in her bed, or up again. */
        ask(name) { if (POSES[name] && name !== pose) { pose = name; still = name === 'stand' ? 0 : still; if (name === 'stand') queue = ['shake']; } },
        /** One moment. `x`, `z` and `yaw` say where she is, `see` is where to look: how far to her left and how far up. `rest` lets her sit. */
        update(dt, { x, z, yaw, see = null, rest = true, bed = false }) {
            t += dt;
            const speed = feet.speed, going = speed > .10;
            still = going ? 0 : still + dt;
            happy = Math.max(0, happy - dt);
            // Up when she has somewhere to go, down when nothing happens.
            if (going && pose !== 'stand') pose = 'stand';
            if (!going && !act && !queue.length && rest && !happy) {
                if (bed && still > 1.2) pose = still > 7 ? 'sleep' : 'lie';
                else if (pose === 'stand' && still > 7.5) pose = 'sit';
            }
            if (!act && queue.length && (pose !== 'stand' || still > .45)) begin(queue.shift());
            if (act) { actAt += dt; if (actAt >= ACTS[act]) { act = null; if (queue.length) begin(queue.shift()); } }
            if (going) { act = null; queue.length = 0; }
            const a = act ? actAt / ACTS[act] : 0, one = (name) => act === name ? 1 : 0;

            // Her stance, each number on its own spring: down slowly, up quickly.
            const want = act === 'bow' && a < .82 ? POSES.bow : POSES[pose], up = pose === 'stand' ? 9.5 : pose === 'sit' ? 7.5 : 5.2;
            for (const key of KEYS) springTo(hold[key], want[key], dt, act === 'bow' ? 13 : up, .86);
            const h = (key) => hold[key].x;

            // The paws. Sitting and lying down she puts them where they belong, one after the other.
            // The place asked for is where she is going, not where the spring is: a paw steps once and stays.
            const goal = POSES[act === 'bow' && a < .82 ? 'bow' : pose];
            const goals = [[goal.backOut, goal.back], [goal.frontOut, goal.front], [-goal.backOut, goal.back], [-goal.frontOut, goal.front]];
            feet.step(dt, { x, z, yaw, shift: going ? [] : goals });
            const g = gait(speed), p = feet.phase * TAU, moving = smooth(speed, .08, .35), c = Math.cos(yaw), s = Math.sin(yaw);
            out.still = 1 - moving;
            feet.paws.forEach((paw, i) => {
                const front = i % 2 === 1, o = out.paws[i], dx = paw.x - x, dz = paw.z - z;
                o.x = dx * c - dz * s; o.z = dx * s + dz * c; o.y = paw.y; o.air = paw.air;
                // In the air it folds under and opens again before it lands. On the floor, left behind, it rises on its toes.
                o.curl = paw.air ? swell(paw.u, 0, .82) * (front ? 1.25 : .55) * clamp(paw.high / .03, .35, 1.2) : 0;
                o.toes = paw.air ? .55 * (1 - smooth(paw.u, 0, .35)) * smooth(paw.trail, .02, .09) : .55 * smooth(paw.trail, .03, .12);
                o.flat = front ? 0 : clamp(h('flat')); o.fold = front ? clamp(h('fold')) : 0;
            });

            // Hop and bark leave the floor for a moment.
            const hop = one('hop') * (swell(a, .22, .60) * .055 + swell(a, .58, .86) * .026), crouch = one('hop') * (swell(a, 0, .26) * .030 + swell(a, .52, .66) * .014);
            const bark = one('bark') ? { ready: swell(a, 0, .34), snap: smooth(a, .26, .36) * (1 - smooth(a, .42, .78)) } : { ready: 0, snap: 0 };
            if (hop) for (const o of out.paws) { o.y += hop; o.curl += hop * 8; }
            if (bark.snap) for (const i of [1, 3]) { out.paws[i].y += bark.snap * .014; out.paws[i].z += bark.snap * .010; }

            // A trot sinks on every pair and floats between them. A walk nods.
            const twice = 2 * p - g.down * TAU, bob = -Math.cos(twice) * mix(.0035, .0085, g.trot) * moving;
            const shake = one('shake') ? Math.sin(TAU * 5.6 * actAt) * smooth(a, .02, .22) * (1 - smooth(a, .62, 1)) : 0, wave = (delay) => one('shake') ? Math.sin(TAU * 5.6 * (actAt - delay)) * smooth(a - delay, .02, .22) * (1 - smooth(a - delay, .62, 1)) : 0;
            const turning = lastYaw === null ? 0 : clamp((yaw - lastYaw) / Math.max(dt, .001), -4, 4);
            lastYaw = yaw;

            // Breathing: she pants while she is up, and closes her mouth now and then to listen.
            const asleep = clamp(h('lids'));
            if (t > pantOff + 1.5) pantOff = t + 5 + 5 * chance(Math.floor(t)) ;
            const listening = pantOff - t < 0 && t - pantOff < 1.5 || act === 'tilt' || act === 'sniff', pant = (listening ? 0 : 1) * (1 - asleep);
            const quick = Math.sin(TAU * 4.1 * t), slow = Math.sin(TAU * mix(.42, .26, asleep) * t);
            out.breath = mix(slow * mix(.012, .020, asleep), quick * .0065, pant);
            springTo(jaw, (.30 + .10 * moving) * pant + bark.snap * .42 - bark.ready * .25 * pant + one('yawn') * swell(a, .1, .85) * .85, dt, bark.snap ? 46 : 17, .9);
            out.jaw = Math.max(0, jaw.x + quick * .035 * pant);

            // Standing about, her weight goes from one side to the other.
            const drift = going || asleep > .3 ? 0 : (Math.sin(t * .61) * .6 + Math.sin(t * .37 + 1.7) * .4) * .0065;
            springTo(sway, drift, dt, 4);
            const wiggle = clamp(happy ? 1 : 0), wagging = pose === 'sleep' ? 0 : mix(.10 + .10 * smooth(Math.sin(t * .5), .2, .9), 1, wiggle) + .22 * moving + one('bow') * .4;
            springTo(wag, clamp(wagging), dt, 6);
            const beat = Math.sin(TAU * mix(1.7, 4.4, wag.x) * t);
            springTo(bodyYaw, turning * .045, dt, 9);
            springTo(bodyRoll, -turning * .02 * moving, dt, 8);

            out.x = sway.x + Math.sin(p) * .004 * moving + shake * .006;
            out.chest = h('chest') + bob + hop - crouch - bark.ready * .008 + bark.snap * .012;
            out.hip = h('hip') + (g.trot > .5 ? bob : -Math.cos(2 * p) * .0035 * moving) + hop * .9 - crouch * .8;
            out.ahead = h('ahead') - bark.ready * .012 + bark.snap * .022 + clamp(speed, 0, 1.6) * .006;
            out.arch = h('arch') + Math.sin(2 * p) * .018 * moving;
            // Hips and shoulders go against each other, so she walks with her whole back. Happy, her rump wags with her tail.
            const rump = beat * wag.x ** 2 * .085;
            out.yaw[0] = -Math.sin(p) * mix(.075, .035, g.trot) * moving - bodyYaw.x + rump;
            out.yaw[1] = Math.sin(p) * mix(.055, .025, g.trot) * moving + bodyYaw.x - rump * .35;
            out.roll[0] = Math.sin(p) * mix(.075, .030, g.trot) * moving + sway.x * 2.2 + bodyRoll.x + wave(.10) * .20 + h('lean') + rump * .5;
            out.roll[1] = Math.sin(p + Math.PI / 2) * mix(.040, .015, g.trot) * moving + sway.x * 1.2 + bodyRoll.x + wave(.05) * .22 + h('lean') * .6;

            // Where she looks. Between two looks her eyes go first and her head follows.
            if (t > glance) { glances++; glance = t + mix(1.3, 4.2, chance(glances * 3 + 1)); eye = chance(glances * 3) < .42 && see ? null : [mix(-.75, .75, chance(glances * 3 + 2)), mix(-.12, .16, chance(glances * 7 + 5))]; }
            const spot = going || asleep > .5 ? [0, 0] : happy && see ? [see.yaw, see.up] : eye ?? [see.yaw, see.up];
            const yawTo = clamp(spot[0], -1.0, 1.0), upTo = clamp(spot[1], -.35, .45), quickness = happy ? 9 : 5.5;
            springTo(look.yaw, yawTo, dt, quickness, .92);
            springTo(look.pitch, upTo, dt, quickness, .92);
            springTo(look.roll, one('tilt') * swell(clamp(a, 0, 1), .0, 1) ** .5 * (chance(glances) < .5 ? -.38 : .38), dt, 9, .8);
            out.eyes[0] = clamp((yawTo - look.yaw.x) * .9, -.42, .42) * (1 - asleep);
            out.eyes[1] = clamp((upTo - look.pitch.x) * .9, -.25, .25) * (1 - asleep);

            // Her head keeps level while her body goes up and down under it, a moment late.
            springTo(lag, bob * 6 + bark.snap * .20 - bark.ready * .16, dt, 15, .7);
            const nod = Math.cos(2 * p - .9) * mix(.050, .018, g.trot) * moving, down = one('sniff') * swell(a, .05, .95) ** .6;
            out.neck[0] = h('neck') + look.pitch.x * .45 - down * .95 + nod - lag.x * .5 + bark.snap * .16 - bark.ready * .10 - .10 * moving * g.trot;
            out.neck[1] = look.yaw.x * .52;
            out.neck[2] = wave(.02) * .22;
            out.head[0] = h('head') + look.pitch.x * .55 - down * .30 + lag.x + bark.snap * .22 - bark.ready * .14 + one('yawn') * swell(a, .1, .9) * .30;
            out.head[1] = look.yaw.x * .48 + shake * .16;
            out.head[2] = look.roll.x + shake * .52;

            // What hangs on her comes after her.
            const push = shake * 2.4 + bodyYaw.x * 2 + Math.sin(p) * .35 * moving, fall = bob * 55 + bark.snap * .5 + quick * .10 * pant;
            springTo(tongue[0], push * .16, dt, 13, .35);
            springTo(tongue[1], fall * .45, dt, 15, .38);
            out.tongue[0] = clamp(tongue[0].x, -.7, .7); out.tongue[1] = clamp(tongue[1].x, -.55, .55); out.tongue[2] = clamp(jaw.x * 3.2, 0, 1);
            const perk = h('ears') + (listening ? .30 : 0) + (happy ? .18 : 0) - .22 * smooth(speed, .8, 1.6);
            ears.forEach((ear, i) => {
                // Now and then one ear hears something of its own.
                const flick = swell((t * .23 + i * .37 + chance(Math.floor(t * .23 + i * .37) + i * 9) * .4) % 1, .46, .50) * .42;
                springTo(ear, perk + flick + bob * 7 * (i ? 1 : -1) + shake * (i ? 1 : -1) * .55, dt, 24, .42);
                out.ears[i] = clamp(ear.x, -.8, .8);
            });
            tail.forEach((part, i) => {
                springTo(part, beat * wag.x * [.42, .34, .30][i] - bodyYaw.x * .8 + wave(.16 + i * .03) * .35 + Math.sin(p - i * .5) * .12 * moving, dt, 26 - i * 5, .55);
                out.tail[i][0] = h('tail') * [.6, .25, .15][i] + (wiggle + .5 * moving) * [.34, .10, .04][i] * (pose === 'stand' ? 1 : .25);
                out.tail[i][1] = part.x;
            });

            // Blinks: a quick one every few seconds, two in a row sometimes.
            if (t > blink + .17) { blinks++; blink = t + (chance(blinks) < .22 ? .12 : mix(1.8, 5.2, chance(blinks + 40))); }
            out.lids = clamp(asleep + swell(t, blink, blink + .17) + one('yawn') * swell(a, .15, .9) + shake * shake * .8 + (pose === 'lie' ? .25 : 0));
            return out;
        },
    };
}
