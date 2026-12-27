// Stormy's bed, and when she goes to it. Nobody moves for a while: she walks over, turns round once and lies down.
// He walks, or somebody calls her, and she is up again. Plain numbers in here; scene.js puts them in the room.
const PATIENCE = 13, PACE = .62, HURRY = 1.5;
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const smooth = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };

/** The way from her own place to the bed: straight along the floor first, then in over the open front. */
export function makeNap() {
    let u = 0, speed = 0, quiet = 0, wanted = false, sent = false, stay = 0, then = null;
    const place = { x: 0, z: 0, up: 0, heading: null, bed: false };
    return {
        place,
        /** On her way there, in it, or on her way back. */
        get away() { return u > 0; },
        get asleep() { return u === 1 && wanted; },
        /** Something moved. She does not set off, and if she has only just set off she comes back. */
        stir() { quiet = 0; if (u < .35 && !sent) wanted = false; },
        /** Straight to bed, because somebody pointed at it. */
        send() { wanted = sent = true; stay = 0; then = null; },
        /** Up and back to him. `after` happens once she is there; `later` leaves her a moment to shake herself first. */
        rise(after = null, later = 0) {
            quiet = 0; sent = false;
            if (!u) return void after?.();
            then = after; stay = later;
            if (!later) wanted = false;
        },
        /** One moment. `from` is where she belongs, `to` is her bed, and `k` is how large she is. */
        update(dt, { may, from, to, k = 1 }) {
            quiet = may ? quiet + dt : 0;
            if (!may) wanted = sent = false;
            else if (quiet > PATIENCE) wanted = true;
            if (stay > 0 && (stay -= dt) <= 0) wanted = false;
            // A bend, so she comes in where the front is open.
            const cx = to.x - .06 * k, cz = Math.max(from.z, to.z + .55 * k), a = 1 - u;
            const dx = 2 * a * (cx - from.x) + 2 * u * (to.x - cx), dz = 2 * a * (cz - from.z) + 2 * u * (to.z - cz), length = Math.max(.05, Math.hypot(dx, dz));
            const left = (wanted ? 1 - u : u) * length, top = Math.min((may ? PACE : HURRY) * k, Math.sqrt(left * 1.7 * k) + .03 * k);
            const aim = left > 0 ? (wanted ? top : -top) : 0;
            speed += (aim - speed) * (1 - Math.exp(-7 * dt));
            if (u || wanted) u = clamp(u + speed * dt / length);
            if ((u === 1 && wanted) || (u === 0 && !wanted)) speed = 0;
            const b = 1 - u;
            place.x = b * b * from.x + 2 * b * u * cx + u * u * to.x;
            place.z = b * b * from.z + 2 * b * u * cz + u * u * to.z;
            // The mattress is a step up.
            place.up = smooth((u - .66) / .22);
            place.bed = u === 1 && wanted && !stay;
            const moving = Math.abs(speed) > .08 * k;
            place.heading = !u ? null : moving ? Math.atan2(dx * Math.sign(speed), dz * Math.sign(speed)) : u > .5 ? to.yaw : null;
            if (!u && then) { const done = then; then = null; done(); }
            return place;
        },
    };
}
