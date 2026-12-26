// The ninja in person, for whichever room he is in: one mantle, two outfits, the smoke he runs through, and the two ways he is
// drawn. While he runs across the page he is the game's own sprite, dot by dot. Standing on his stone he is in the round.
//
// ninja.js is how he moves, sprite.js is how he is drawn while he does, shrine.js is where he stands. Crossing the front
// room is here: up over the tabs, along their tops, and into the picture on the wall.
import { CYCLE, OUTFITS, RUN, TALL, course, makeNinja } from './ninja.js';
import { makeSmoke } from './smoke.js';
import { makeSprite } from './sprite.js';

/** `lamps` are the white, rim and fill lights of `world`, and `warm` builds what is new in it before it is seen. If his model
 *  does not load there is nobody, and nobody is missed. */
export async function makeRogue(T, models, renderer, world, lamps, { reduce = false, warm = null } = {}) {
    const ninja = makeNinja(T, models, { reduce }), dust = makeSmoke(T, { count: 40, dots: true }), sprite = reduce ? null : makeSprite(T, renderer, world, lamps, models.mood);
    const way = new T.Group(), here = new T.Vector3(), big = new T.Vector3(), spot = new T.Vector3();
    world.add(way);
    await ninja.ready;
    let path = null, began = 0, seen = false, foot = 0;
    const rogue = {
        ninja, dust, sprite, root: way,
        /** He is in one place at a time: this one, from now on. */
        enter(group, size) {
            if (group !== way) rogue.stop();
            if (ninja.root.parent !== group) { dust.clear(); group.add(ninja.root, dust.mesh); }
            ninja.root.scale.setScalar(size);
        },
        get crossing() { return !!path; },
        /** Asks for an outfit's file ahead of time and leaves it with the browser. Nothing else has to wait for it. */
        expect(name) { fetch(OUTFITS[name].model, { priority: 'low' }).catch(() => {}); },
        /** Fetches his other outfit and has it ready to put on. */
        async bring(name) { if (await ninja.bring(name)) await warm?.(ninja.root); },
        /** Puts an outfit on, if it is there. His picture as a sprite takes the colours of it. */
        wear(name) {
            if (!ninja.dress(name)) return false;
            sprite?.wear(OUTFITS[name].colours);
            return true;
        },
        /** Off he goes. `from` and `stops` are in his own units, see `course`. The room keeps `root` where the page's edges are. */
        cross(from, stops, time) {
            if (!ninja.here || reduce) return false;
            rogue.enter(way, 1);
            path = course(from, stops);
            began = time;
            seen = false;
            foot = 0;
            return true;
        },
        /** Builds the shaders that turn him into dots, so his first step does not wait for them. */
        async warm(camera) {
            if (!sprite) return;
            const flat = new T.OrthographicCamera(), builds = [];
            for (const [target, what, eye, room] of [[sprite.picture, sprite.dots, flat], [null, sprite.sheet, camera, world]]) {
                renderer.setRenderTarget(target);
                builds.push(renderer.compileAsync(what, eye, room));
            }
            await Promise.all(builds);
        },
        /** Smoke, and he is gone. */
        stop() {
            if (!path) return;
            path = null;
            ninja.root.visible = false;
            if (seen) dust.burst(here.x, here.y + .46, here.z, 14, 1.3);
        },
        update(time, dt) {
            if (path) {
                const run = path.at(time - began), side = Math.sin(run.heading) < 0 ? -1 : 1;
                here.set(run.x, run.y, run.z);
                ninja.dots = true;
                ninja.set({ x: run.x, y: run.y, z: run.z, yaw: run.heading - side * .24, pitch: run.pitch, run: run.run, leap: run.leap, crouch: run.crouch, tuck: run.tuck, phase: run.gone / (RUN * CYCLE), speed: RUN, glance: -side },
                    { fresh: !seen, time, dt, floor: run.floor + .02 });
                ninja.root.visible = true;
                if (!seen) { seen = true; dust.burst(here.x, here.y + .46, here.z, 14, 1.1); }
                const step = Math.floor(run.gone / (RUN * CYCLE) * 2);
                if (step > foot) { foot = step; if (run.run > .4 && run.hop === 0) dust.burst(here.x - side * .10, here.y + .02, here.z, 2, .42); }
                if (run.over) rogue.stop();
            }
            dust.update(dt);
        },
        /** Draws him in dots, if he is to be seen that way. Call it just before the room is drawn. `high` is the page's height. */
        draw(camera, high) {
            if (!sprite) return;
            const inDots = ninja.dots && ninja.root.visible, shown = (inDots || dust.busy) && !hiddenAbove(ninja.root.parent);
            if (!shown) { sprite.sheet.visible = false; return; }
            ninja.root.updateWorldMatrix(true, false);
            const tall = TALL * ninja.root.getWorldScale(big).y, away = camera.position.z - ninja.root.getWorldPosition(spot).z;
            sprite.fit(tall / (2 * away * Math.tan(camera.fov * Math.PI / 360)) * high);
            const back = inDots ? sprite.settle(ninja.root, ninja.at, camera) : null;
            sprite.draw(camera);
            back?.();
        },
    };
    rogue.enter(way, 1);
    return rogue;
}
const hiddenAbove = (node) => !!node && (!node.visible || hiddenAbove(node.parent));
