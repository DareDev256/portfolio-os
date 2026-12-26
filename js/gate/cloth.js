// A small cloth for one mantle: a grid of points, threads that keep them apart, and a few round shapes it lies on.
// It works on positions only, so nothing his body does can blow it up: every step starts from where the points are.
// Numbers in, numbers out. There is no three.js in here, so it can be tested without a graphics card.

const DOWN = 0, ACROSS = 1, SLANT = 2, CLASP = 3, FIELDS = 5;

/** `cut(c, r)` is the pattern: where the point in column c, row r is when he stands still. Row 0 is at his neck and the
 *  first `pinned` rows are sewn to him. */
export function makeCloth({ cols, rows, pinned = 2, cut }) {
    const count = cols * rows, now = new Float32Array(count * 3), was = new Float32Array(count * 3), pattern = new Float32Array(count * 3), from = pinned * cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) pattern.set(cut(c, r), (r * cols + c) * 3);
    now.set(pattern);
    was.set(pattern);
    const list = [];
    const tie = (a, b, kind, give, length) => {
        if (a < from && b < from) return;
        const i = a * 3, j = b * 3;
        list.push(a, b, length ?? Math.hypot(pattern[i] - pattern[j], pattern[i + 1] - pattern[j + 1], pattern[i + 2] - pattern[j + 2]), give, kind);
    };
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (r + 1 < rows) tie(i, i + cols, DOWN, 1);
        if (c + 1 < cols) tie(i, i + 1, ACROSS, .9);
        if (r + 1 < rows && c + 1 < cols) { tie(i, i + cols + 1, SLANT, .32); tie(i + 1, i + cols, SLANT, .32); }
        if (r + 2 < rows) tie(i, i + cols * 2, DOWN, .22);
        if (c + 2 < cols) tie(i, i + 2, ACROSS, .10);
    }
    // The two front edges, for when he holds it shut: as far apart as they were cut.
    for (let r = pinned; r < rows; r++) { const i = r * cols * 3, j = i + (cols - 1) * 3; tie(r * cols, r * cols + cols - 1, CLASP, .22, Math.max(.018, Math.hypot(pattern[i] - pattern[j], pattern[i + 2] - pattern[j + 2]))); }
    const line = new Float32Array(list), give = new Float32Array(4), length = new Float32Array(4), push = new Float32Array(3);

    /** `round` holds eight numbers for each part of him the cloth lies on: one end, the other end, and how thick it is at both.
     *  Those from number `loose` on are his arms, and they can end up on the wrong side of it: while he draws it shut, a point
     *  that belongs on the far side of an arm slips past it instead of being held there. */
    function rest(round, floor, home, loose) {
        for (let i = from * 3; i < count * 3; i += 3) {
            for (let k = 0; k < round.length; k += 8) {
                const ax = round[k], ay = round[k + 1], az = round[k + 2], dx = round[k + 3] - ax, dy = round[k + 4] - ay, dz = round[k + 5] - az;
                const px = now[i] - ax, py = now[i + 1] - ay, pz = now[i + 2] - az, u = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1)));
                const ox = px - dx * u, oy = py - dy * u, oz = pz - dz * u, wide = round[k + 6] + (round[k + 7] - round[k + 6]) * u, away = ox * ox + oy * oy + oz * oz;
                if (away >= wide * wide || away < 1e-10) continue;
                if (home && k >= loose * 8 && ox * (home[i] - ax - dx * u) + oy * (home[i + 1] - ay - dy * u) + oz * (home[i + 2] - az - dz * u) < 0) continue;
                const out = wide / Math.sqrt(away) - 1;
                now[i] += ox * out;
                now[i + 1] += oy * out;
                now[i + 2] += oz * out;
                // Cloth on cloth: it does not slide off him like glass.
                was[i] += (now[i] - was[i]) * .22;
                was[i + 2] += (now[i + 2] - was[i + 2]) * .22;
            }
            if (now[i + 1] < floor) now[i + 1] = floor;
        }
    }

    return {
        cols, rows, now, pattern,
        /** Everything to one place at once, with nothing left of how it was moving. */
        put(place) {
            for (let i = 0; i < count * 3; i += 3) {
                const p = place(pattern[i], pattern[i + 1], pattern[i + 2]);
                now.set(p, i);
                was.set(p, i);
            }
        },
        /** One moment. The sewn points are `u` of the way from `pinsWas` to `pins`. `gather` draws it in from side to side, `long`
         *  lets it out behind him, `shut` holds the two front edges to each other, and `air(x, y, z, i, push)` writes what the air does there.
         *  `home` is where every point hangs when he stands still and `keep` how much of the way there it goes in this moment. It is a
         *  hand on the cloth and no push: it brings nothing into motion. */
        step(h, { pins, pinsWas = pins, u = 1, round = [], floor = 0, gravity = 8.5, drag = 6, gather = 0, long = 1, shut = 0, air, home = null, keep = 0, loose = Infinity }) {
            const slow = Math.exp(-drag * h), hh = h * h;
            for (let i = 0; i < from * 3; i++) { was[i] = now[i]; now[i] = pinsWas[i] + (pins[i] - pinsWas[i]) * u; }
            push.fill(0);
            for (let i = from; i < count; i++) {
                const k = i * 3;
                air?.(now[k], now[k + 1], now[k + 2], i, push);
                for (let a = 0; a < 3; a++) {
                    const at = now[k + a];
                    now[k + a] = at + (at - was[k + a]) * slow + (push[a] - (a === 1 ? gravity : 0)) * hh;
                    was[k + a] = at;
                }
            }
            if (home && keep) for (let i = from * 3; i < count * 3; i++) { const way = (home[i] - now[i]) * keep; now[i] += way; was[i] += way; }
            length[DOWN] = long; length[ACROSS] = 1 - gather; length[SLANT] = Math.hypot(long, 1 - gather) / Math.SQRT2; length[CLASP] = 1;
            give[DOWN] = give[ACROSS] = give[SLANT] = 1; give[CLASP] = shut;
            for (let turn = 0; turn < 4; turn++) {
                for (let t = 0; t < line.length; t += FIELDS) {
                    const kind = line[t + 4], hold = line[t + 3] * give[kind];
                    if (!hold) continue;
                    const a = line[t], b = line[t + 1], i = a * 3, j = b * 3, heldA = a < from, heldB = b < from;
                    const dx = now[j] - now[i], dy = now[j + 1] - now[i + 1], dz = now[j + 2] - now[i + 2], far = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, want = line[t + 2] * length[kind];
                    // It hardly gives when it is pulled and folds easily when it is pushed together.
                    const pull = (far - want) / far * hold * (far < want && kind !== DOWN ? .45 : 1), share = heldA || heldB ? 1 : .5;
                    if (!heldA) { now[i] += dx * pull * share; now[i + 1] += dy * pull * share; now[i + 2] += dz * pull * share; }
                    if (!heldB) { now[j] -= dx * pull * share; now[j + 1] -= dy * pull * share; now[j + 2] -= dz * pull * share; }
                }
                if (turn & 1) rest(round, floor, keep ? home : null, loose);
            }
        },
        /** How far the most stretched thread down the cloth is from its own length: 1 is not stretched at all. */
        get stretch() {
            let worst = 0;
            for (let t = 0; t < line.length; t += FIELDS) if (line[t + 4] === DOWN && line[t + 3] === 1) {
                const i = line[t] * 3, j = line[t + 1] * 3;
                worst = Math.max(worst, Math.hypot(now[j] - now[i], now[j + 1] - now[i + 1], now[j + 2] - now[i + 2]) / line[t + 2]);
            }
            return worst;
        },
    };
}

/** The same cloth with twice the points, so its folds are round. `out` gets the places, `normal` the way each one faces. */
export function smoothCloth({ cols, rows, now }, out, normal) {
    const W = cols * 2 - 1, H = rows * 2 - 1;
    // The point between two points, on the curve through their neighbours.
    const between = (a, b, c, d) => (9 * (b + c) - a - d) / 16;
    for (let r = 0; r < rows; r++) for (let x = 0; x < W; x++) {
        const c = x >> 1, row = r * cols, i = (r * 2 * W + x) * 3, q = (row + c) * 3;
        if (!(x & 1)) { out[i] = now[q]; out[i + 1] = now[q + 1]; out[i + 2] = now[q + 2]; continue; }
        const p = (row + Math.max(0, c - 1)) * 3, s = (row + c + 1) * 3, t = (row + Math.min(cols - 1, c + 2)) * 3;
        for (let a = 0; a < 3; a++) out[i + a] = between(now[p + a], now[q + a], now[s + a], now[t + a]);
    }
    for (let y = 1; y < H; y += 2) {
        const p = Math.max(0, y - 3) * W * 3, q = (y - 1) * W * 3, s = (y + 1) * W * 3, t = Math.min(H - 1, y + 3) * W * 3, o = y * W * 3;
        for (let i = 0; i < W * 3; i++) out[o + i] = between(out[p + i], out[q + i], out[s + i], out[t + i]);
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const l = (y * W + Math.max(0, x - 1)) * 3, r = (y * W + Math.min(W - 1, x + 1)) * 3, u = (Math.max(0, y - 1) * W + x) * 3, d = (Math.min(H - 1, y + 1) * W + x) * 3;
        const ax = out[r] - out[l], ay = out[r + 1] - out[l + 1], az = out[r + 2] - out[l + 2], bx = out[u] - out[d], by = out[u + 1] - out[d + 1], bz = out[u + 2] - out[d + 2];
        const nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax, far = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, k = (y * W + x) * 3;
        normal[k] = nx / far;
        normal[k + 1] = ny / far;
        normal[k + 2] = nz / far;
    }
    return { W, H };
}
