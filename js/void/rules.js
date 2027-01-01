/* The game in the void, without a picture of it. The digits of pi come at him in order, each with a way of its own, and what he beats is
 * written down. Pi has no last digit, so neither has this. Distances are along the line round the sign, to the right; seconds otherwise. */

/** 1, 4, 1, 5, 9 and so on: what comes after the 3, as long as somebody asks (Gibbons' spigot). */
export function* digits() {
    let q = 1n, r = 0n, t = 1n, k = 1n, n = 3n, l = 3n, first = true;
    for (;;) {
        if (4n * q + r - t < n * t) {
            if (first) first = false; else yield Number(n);
            const next = 10n * (r - n * t);
            n = 10n * (3n * q + r) / t - 10n * n; q *= 10n; r = next;
        } else {
            const next = (2n * q + r) * l;
            n = (q * (7n * k) + 2n + r * l) / (t * l); q *= k; t *= l; l += 2n; k += 1n; r = next;
        }
    }
}

/** How each digit goes about it, and how many blows it takes. */
export const KINDS = [
    { does: 'rolls and never turns round', hp: 1 }, { does: 'stands back, then lunges', hp: 2 }, { does: 'hops', hp: 2 }, { does: 'just keeps coming', hp: 3 },
    { does: 'cannot be hit from the front', hp: 2 }, { does: 'hangs in the air', hp: 2 }, { does: 'winds up and spins', hp: 3 }, { does: 'throws', hp: 2 },
    { does: 'is two zeros', hp: 3 }, { does: 'falls out of the sky', hp: 2 },
];
/** What he learns, after how many digits, and what it costs him. */
export const POWERS = [
    { name: 'shadows', says: 'Call the shadows', at: 10, cost: 8 }, { name: 'ninja', says: 'Call the ninja', at: 30, cost: 8 },
    { name: 'cut', says: 'Cut the world', at: 60, cost: 16 }, { name: 'stop', says: 'Stop the moment', at: 100, cost: 12 },
];
/** Every fifty digits space has another idea of itself. */
export const REALMS = [
    { name: 'void' }, { name: 'light', says: 'Gravity is optional from here.' }, { name: 'white', says: 'This is the other side of the dark.' },
    { name: 'under', says: 'You were upside down the whole time.' }, { name: 'fast', says: 'Everything is late for something.' },
];
export const LIFE = 5, FULL = 20, RUN = 3.5, REACH = [1.05, 1.15, 1.45], BLOWS = ['jab', 'cross', 'kick'], LONG = [.26, .28, .42];
const TEN = 10, NINES = 761;

export function makeGame({ whole, from = 0, random = Math.random }) {
    const source = digits(), known = [], digit = (i) => { while (known.length <= i) known.push(source.next().value); return known[i]; };
    const him = { x: 0, h: 0, v: 0, way: 1, speed: 0, life: LIFE, power: 0, safe: 0, jumps: 0, strike: null, chain: 0, since: 9, dash: 0, tired: 0, dive: false, air: 0, flip: 0, hurt: 0 };
    const g = { him, foes: [], shots: [], allies: [], written: from, sent: from, over: 0, rest: 1.2, slow: 0, caught: false, time: 0, events: [], digit };
    const beaten = new Set();
    let serial = 0, soon = 0;
    const tell = (type, more = {}) => g.events.push({ type, ...more });
    /** The short way from a to b, to the right of a if it is more than nothing. */
    const gap = (a, b) => { const d = (((b - a) % whole) + whole) % whole; return d > whole / 2 ? d - whole : d; };
    const realm = () => REALMS[Math.floor(g.written / 50) % REALMS.length].name;
    const pace = () => (1 + Math.min(.6, g.written / 500)) * (realm() === 'fast' ? 1.25 : 1);

    function send(d, { nth = -1, x = him.x + (random() < .5 ? -1 : 1) * (4.2 + random() * 3), h = 0, way } = {}) {
        const foe = { id: ++serial, d, nth, x, h, v: 0, hp: KINDS[d].hp + (nth > 200 ? 1 : 0), t: 0, state: 'come', safe: 0, born: 0, size: nth < 0 ? .72 : 1 };
        foe.way = way ?? (Math.sign(gap(foe.x, him.x)) || 1);
        if (d === 9) { foe.x = him.x + him.speed * .5; foe.h = 8; foe.state = 'over'; }
        if (d === 5) foe.h = 1.75;
        g.foes.push(foe);
        tell('came', { foe });
        return foe;
    }
    function down(foe) {
        g.foes.splice(g.foes.indexOf(foe), 1);
        tell('down', { foe });
        if (foe.d === 8) for (const way of [-1, 1]) Object.assign(send(0, { x: foe.x + way * .3, h: .4, way }), { v: 4, safe: .35 });
        if (foe.nth < 0) return;
        beaten.add(foe.nth);
        const before = g.written;
        while (beaten.delete(g.written)) g.written++;
        if (before === g.written) return;
        tell('wrote', { count: g.written });
        for (const power of POWERS) if (before < power.at && g.written >= power.at) tell('learned', { power });
        if (Math.floor(before / 50) < Math.floor(g.written / 50)) tell('realm', { realm: REALMS[Math.floor(g.written / 50) % REALMS.length] });
        if (Math.floor(before / TEN) < Math.floor(g.written / TEN)) { him.life = Math.min(LIFE, him.life + 1); g.caught = false; g.rest = 2; tell('ten', { count: g.written }); }
    }
    /** A blow lands on somebody, from the left (1) or the right (-1). */
    function hit(foe, hard, side, how) {
        if (foe.safe > 0 || foe.state === 'over') return false;
        if (foe.d === 4 && foe.way === -side && (how === 'blow' || how === 'ally')) { foe.safe = .25; tell('block', { foe }); return false; }
        foe.hp -= hard; foe.safe = .16; foe.push = side * (foe.d === 3 ? 2.2 : 4.2);
        if (foe.state === 'wind' || foe.state === 'go') { foe.state = 'tired'; foe.t = 0; }
        him.power = Math.min(FULL, him.power + (how === 'blow' || how === 'slam' ? 1 : .34));
        tell('hit', { foe, hard, how });
        if (foe.hp <= 0) down(foe);
        return true;
    }
    function hurt(side) {
        if (him.safe > 0 || him.dash > 0 || g.over) return;
        him.life--; him.safe = 1.1; him.hurt = .35; him.v = Math.max(him.v, 3.2); him.speed = side * 4; him.strike = null; him.dive = false;
        tell('hurt');
        if (him.life > 0) return;
        // PiKnight does not let him fall, once in every ten.
        if (!g.caught) { g.caught = true; him.life = 2; him.safe = 2; for (const foe of [...g.foes]) if (Math.abs(gap(him.x, foe.x)) < 3) hit(foe, 2, Math.sign(gap(him.x, foe.x)) || 1, 'knight'); tell('caught'); return; }
        g.over = 2.6;
        tell('over', { count: g.written });
    }
    function again() {
        const back = Math.floor(g.written / TEN) * TEN;
        g.foes.forEach((foe) => tell('left', { foe })); g.foes = []; g.shots = []; g.allies = []; beaten.clear();
        Object.assign(him, { h: 0, v: 0, speed: 0, life: LIFE, safe: 1.5, strike: null, dash: 0, dive: false, hurt: 0 });
        Object.assign(g, { written: back, sent: back, over: 0, rest: 1.2, caught: false, slow: 0 });
        tell('again', { count: back });
    }
    function call(i) {
        const power = POWERS[i];
        if (!power || g.written < power.at || him.power < power.cost || g.over) return false;
        him.power -= power.cost;
        if (power.name === 'shadows') g.allies = [0, 1, 2].map((n) => ({ who: 'bot', n, x: him.x + (n - 1) * 1.5, way: 1, left: 9, wait: .3 + n * .15, blow: 0 }));
        if (power.name === 'ninja') g.allies = [...g.allies.filter(({ who }) => who !== 'ninja'), { who: 'ninja', n: 0, x: him.x, way: 1, left: 5.5, wait: .2, blow: 0 }];
        if (power.name === 'stop') g.slow = 5;
        if (power.name === 'cut') { him.safe = Math.max(him.safe, 1.4); g.cut = .55; }
        tell('power', { power });
        return true;
    }

    function move(dt, input) {
        const light = realm() === 'light', fall = light ? 9.5 : 17;
        for (const name of ['safe', 'tired', 'hurt']) him[name] = Math.max(0, him[name] - dt);
        him.since += dt;
        if (him.hurt <= 0 && input.way && !him.dash) { if (!him.strike) him.way = input.way; }
        const want = him.hurt > 0 ? him.speed : him.dash > 0 ? him.way * 11 : him.strike && him.h <= 0 ? him.way * .8 : input.way * RUN;
        him.speed += (want - him.speed) * (1 - Math.exp(-(him.dash > 0 ? 60 : him.h > 0 ? 7 : 14) * dt));
        if (input.jump && him.jumps < 2 && !him.dive) { him.v = him.jumps ? 6.4 : 7; him.h = Math.max(him.h, .01); him.flip = him.jumps; him.jumps++; him.air = 0; him.strike = null; tell('jump', { flip: him.flip }); }
        if (input.dash && him.tired <= 0) { him.dash = .22; him.tired = .7; him.strike = null; him.dive = false; him.v = Math.max(him.v, 0); him.lap = new Set(); tell('dash'); }
        if (input.strike && !him.strike && !him.dash) {
            if (him.h > .25) { if (!him.dive) { him.dive = true; him.v = -15; tell('dive'); } } else { him.chain = him.since < .5 ? (him.chain + 1) % 3 : 0; him.strike = { n: him.chain, t: 0, done: false }; tell('strike', { n: him.chain }); }
        } else if (input.strike && him.strike?.t > .1) him.queued = true;
        if (him.dash > 0) {
            him.dash = Math.max(0, him.dash - dt);
            for (const foe of [...g.foes]) if (!him.lap.has(foe.id) && Math.abs(gap(him.x, foe.x)) < .6 && Math.abs(foe.h - him.h) < 1.1) { him.lap.add(foe.id); hit(foe, 1, him.way, 'dash'); }
        }
        him.x += him.speed * dt;
        if (him.h > 0 || him.v > 0) {
            him.air += dt;
            if (!him.dash) him.v -= fall * dt;
            him.h += him.v * dt;
            if (him.h <= 0) {
                him.h = him.v = 0; him.jumps = 0;
                if (him.dive) { him.dive = false; him.landed = .3; tell('slam'); for (const foe of [...g.foes]) { const d = gap(him.x, foe.x); if (Math.abs(d) < 1.9 && foe.h < 1.2) { foe.v = 4.5; foe.h = Math.max(foe.h, .01); hit(foe, 2, Math.sign(d) || 1, 'slam'); } } } else tell('land');
            }
        }
        if (him.strike) {
            const s = him.strike; s.t += dt;
            if (!s.done && s.t > LONG[s.n] * .28) {
                s.done = true;
                for (const foe of [...g.foes]) { const d = gap(him.x, foe.x) * him.way; if (d > -.35 && d < REACH[s.n] + .3 * foe.size && Math.abs(foe.h - him.h) < (s.n === 2 ? 1.9 : 1.1)) hit(foe, s.n === 2 ? 2 : 1, him.way, 'blow'); }
                // What is thrown at him goes back.
                for (const shot of g.shots) { const d = gap(him.x, shot.x) * him.way; if (!shot.his && d > -.3 && d < REACH[s.n] + .4) { shot.his = true; shot.way = him.way; shot.left = 2; tell('back', { shot }); } }
            }
            if (s.t >= LONG[s.n]) { him.strike = null; him.since = 0; if (him.queued) { him.queued = false; input.strike = true; him.chain = (him.chain + 1) % 3; him.strike = { n: him.chain, t: 0, done: false }; tell('strike', { n: him.chain }); } }
        }
    }

    function come(foe, dt) {
        const to = gap(foe.x, him.x), far = Math.abs(to), side = Math.sign(to) || 1, fast = pace();
        foe.t += dt; foe.born += dt; foe.safe = Math.max(0, foe.safe - dt);
        if (foe.push) { foe.x += foe.push * dt; foe.push *= Math.exp(-7 * dt); if (Math.abs(foe.push) < .2) foe.push = 0; }
        const go = (speed) => { if (!foe.push) foe.x += foe.way * speed * fast * dt; }, next = (state) => { foe.state = state; foe.t = 0; };
        const grounded = foe.h <= 0;
        if (foe.d !== 5 && foe.state !== 'over' && (foe.h > 0 || foe.v > 0)) { foe.v -= 15 * dt; foe.h += foe.v * dt; if (foe.h <= 0) { foe.h = foe.v = 0; if (foe.state === 'fall') { next('come'); tell('thud', { foe }); } } }
        if (foe.born < .5 && foe.state !== 'over') return;
        switch (foe.d) {
        case 0: go(2.5); break;
        case 1: if (foe.state === 'come') { foe.way = side; go(1.2); if (far < 2.5) next('wind'); } else if (foe.state === 'wind') { if (foe.t > .6 / fast) next('go'); } else if (foe.state === 'go') { go(7.5); if (foe.t > .34) next('tired'); } else if (foe.t > 1) next('come'); break;
        case 2: if (grounded) { foe.way = side; if (foe.t > .55 / fast) { foe.v = 6; foe.h = .01; foe.t = 0; } } else go(2.3); break;
        case 4: if (foe.way !== side) { if (foe.t > .8) { foe.way = side; foe.t = 0; } } else { foe.t = 0; go(1.25); } break;
        case 5: foe.way = side; if (foe.state === 'come') { foe.h += (1.75 - foe.h) * 3 * dt; go(far > .4 ? 1.5 : 0); if (far < .9 && foe.t > 1.6) next('wind'); } else if (foe.state === 'wind') { if (foe.t > .45) next('go'); } else if (foe.state === 'go') { foe.h = Math.max(.1, foe.h - 6 * dt); if (foe.t > .5) next('tired'); } else if (foe.t > .8) next('come'); break;
        case 6: if (foe.state === 'come') { foe.way = side; go(1.1); if (far < 4 && foe.t > 1) next('wind'); } else if (foe.state === 'wind') { if (foe.t > .65) next('go'); } else if (foe.state === 'go') { go(5.2); if (foe.t > 1.1) next('tired'); } else if (foe.t > 1.3) next('come'); break;
        case 7: foe.way = side; if (far > 3.6) go(1.6); if (foe.state === 'wind') { if (foe.t > .5) { g.shots.push({ id: ++serial, x: foe.x + side * .5, h: .55, way: side, left: 3, his: false }); tell('threw', { foe }); next('come'); } } else if (foe.t > 1.7 / fast && far < 6) next('wind'); break;
        case 9: if (foe.state === 'over') { if (foe.t > .75) { foe.state = 'fall'; foe.h = 6; foe.v = -9; } } else { foe.way = side; go(1.8); } break;
        default: foe.way = side; go(foe.d === 8 ? 1.05 : 1.45);
        }
        if (foe.state !== 'over' && foe.state !== 'tired' && foe.safe <= 0 && Math.abs(gap(foe.x, him.x)) < .30 + .22 * foe.size && him.h < foe.h + .85 * foe.size && him.h > foe.h - 1.05 && !him.dive) hurt(side);
    }
    function help(ally, dt) {
        ally.wait -= dt; ally.blow = Math.max(0, ally.blow - dt); ally.left -= dt;
        const foe = g.foes.filter(({ state, h }) => state !== 'over' && h < 2.2).sort((a, b) => Math.abs(gap(ally.x, a.x)) - Math.abs(gap(ally.x, b.x)))[0], to = gap(ally.x, foe ? foe.x : him.x + (ally.n - 1) * 1.1), far = Math.abs(to);
        ally.speed = 0;
        if (far > (foe ? .75 : .3)) { ally.way = Math.sign(to); ally.speed = Math.min(ally.who === 'ninja' ? 9 : 3.6, far * 5) * ally.way; ally.x += ally.speed * dt; } else if (foe && ally.wait <= 0) { ally.wait = ally.who === 'ninja' ? .24 : .55; ally.blow = .3; ally.n2 = (ally.n2 ?? 0) + 1; ally.way = Math.sign(to) || 1; hit(foe, 1, ally.way, 'ally'); }
    }

    /** One step. `input` is { way: -1, 0 or 1, jump, strike, dash, power }: the last four only on the step they were pressed. What happened is in `events`. */
    function step(dt, input = {}) {
        input = { way: 0, ...input };
        g.events = []; g.time += dt;
        if (g.over) { g.over -= dt; if (g.over <= 0) again(); return g.events; }
        if (input.power !== undefined) call(input.power);
        move(dt, input);
        if (g.cut) { g.cut -= dt; if (g.cut <= 0) { g.cut = 0; for (const foe of [...g.foes]) { foe.safe = 0; if (foe.state === 'over') foe.state = 'fall'; hit(foe, 99, Math.sign(gap(him.x, foe.x)) || 1, 'cut'); } g.shots = []; } }
        g.slow = Math.max(0, g.slow - dt);
        const theirs = g.slow > 0 ? dt * .12 : dt;
        for (const foe of [...g.foes]) if (g.foes.includes(foe) && !g.over) come(foe, theirs);
        for (const ally of g.allies) help(ally, dt);
        g.allies = g.allies.filter(({ left }) => left > 0);
        for (const shot of g.shots) {
            shot.x += shot.way * (shot.his ? 9 : 4.6 * pace()) * (shot.his ? dt : theirs); shot.left -= shot.his ? dt : theirs;
            if (shot.his) { const foe = g.foes.find((one) => Math.abs(gap(shot.x, one.x)) < .5 && one.h < 1.6); if (foe) { hit(foe, 2, shot.way, 'shot'); shot.left = 0; } } else if (Math.abs(gap(shot.x, him.x)) < .32 && him.h < .85) { hurt(shot.way); shot.left = 0; }
        }
        g.shots = g.shots.filter(({ left }) => left > 0);
        // The next ones. Nobody new comes while he has his breath back, and the next ten wait for the last of these.
        if (g.rest > 0) { g.rest -= dt; return g.events; }
        const most = Math.min(7, 2 + Math.floor(g.written / 15)), here = g.foes.length, ten = (Math.floor(g.written / TEN) + 1) * TEN;
        soon -= theirs;
        // Six nines in a row, and they come as one.
        if (g.sent === NINES && !here) { for (let i = 0; i < 6; i++) { send(9, { nth: g.sent++ }).x = him.x + (i - 2.5) * 1.1; } tell('nines'); } else if (here < most && g.sent < ten && g.sent !== NINES && soon <= 0) { send(digit(g.sent), { nth: g.sent }); g.sent++; soon = Math.max(.35, 1.3 - g.written / 150); }
        return g.events;
    }
    return Object.assign(g, { step, gap, call, realm, send });
}
