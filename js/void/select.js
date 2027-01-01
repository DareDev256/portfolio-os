/* Touch him and it is a character select. One of them stands on a ring of pi with the name written round it, and turns when somebody turns
 * him; the rest are down the side. Nothing here leads to anything he has made. The page's half of it is pick.js. */
import { digits } from './pi.js';
import { makeArmy } from './army.js';
import { called } from './skills.js';

const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt)), smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const ROSTER = [
    { id: 'james', name: 'James', is: 'The one in the hood', says: 'Has walked out of better worlds than this one.', rows: [['Power', 'Unreadable'], ['Hands', 'In his pockets'], ['Weakness', 'Mornings']], does: '', long: 6.2, close: [1.30, 2.5] },
    { id: 'knight', name: 'PiKnight', is: 'Runs the system', says: 'Everything in here is held up by him. He has never said so.', rows: [['Power', '3.14159'], ['Speaks', 'Never'], ['Weakness', 'Round numbers']], does: 'Open it up', long: 5.0, close: [1.15, 3.1] },
    { id: 'rogue', name: 'Rogue', is: 'Spirit', says: 'Knows every way out. They all lead further in.', rows: [['Power', 'On fire'], ['Legs', 'Two, for some reason'], ['Weakness', 'Waiting']], does: 'Wake him up', long: 3.0, close: [1.02, 3.0] },
    { id: 'shadow', name: 'Shadow', is: 'One of three', says: 'Used to copy James. Has hobbies now.', rows: [['Power', 'Rechargeable'], ['Hobby', 'Running'], ['Weakness', 'Stairs']], does: 'Run', long: 4.0, close: [1.02, 2.8] },
    { id: 'ninja', name: 'The Ninja', is: 'From another world', says: 'Wants to fight. Has been told no.', rows: [['Power', 'Low cloud'], ['Stands still', 'Badly'], ['Weakness', 'Doors']], does: 'Show a form', long: 3.6, close: [1.05, 2.8] },
];

/** What is written on the ground, drawn once for each of them. */
function ground(T, size = 1024) {
    const canvas = document.createElement('canvas'), ink = canvas.getContext('2d'), map = new T.CanvasTexture(canvas), c = size / 2;
    canvas.width = canvas.height = size;
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const ring = (r, w, color) => { ink.beginPath(); ink.arc(c, c, r * c, 0, 7); ink.lineWidth = w; ink.strokeStyle = color; ink.stroke(); };
    /** Written once round, to be read by whoever stands in front of it: the letters stand towards the middle. */
    const round = (text, r, font, color, far) => {
        ink.font = font; ink.fillStyle = color; ink.textAlign = 'center'; ink.textBaseline = 'middle';
        for (let i = 0, a = 0; i < text.length && a < Math.PI * 2 - far * .5; i++) { const w = (ink.measureText(text[i]).width + far * c * r * .1) / (c * r); ink.save(); ink.translate(c, c); ink.rotate(-a - w / 2); ink.fillText(text[i], 0, r * c); ink.restore(); a += w; }
    };
    return { map, clear() { ink.clearRect(0, 0, size, size); }, ring, round, done() { map.needsUpdate = true; }, ink, c };
}

export function makeSelect(T, { people, lens, aura, rogue, reduce, tell = () => {} }) {
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 80), stand = new T.Group(), white = new T.DirectionalLight('#fff1f6', 2.5), violet = new T.DirectionalLight('#a447ff', 3.4);
    white.position.set(-2, 4, 6); violet.position.set(-2, 3, -4);
    scene.add(white, violet, new T.HemisphereLight('#dbc9ef', '#4a1c6e', 1.9), stand);
    camera.layers.enableAll();
    for (const light of scene.children) if (light.isLight) light.layers.enableAll();
    const inner = ground(T), outer = ground(T, 2048), flat = (map, size, y) => { const one = new T.Mesh(new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); one.position.y = y; scene.add(one); return one; };
    const small = flat(inner.map, 3.3, .002), large = flat(outer.map, 9.4, .001);
    // Three lines and the digits never change. The name does.
    const source = digits(), pi = `3.${Array.from({ length: 400 }, () => source.next().value).join('').slice(1)}`;
    inner.ring(.985, 5, '#9a5cff'); inner.ring(.95, 1.5, '#7a3dff'); inner.ring(.60, 2, '#5a22d9');
    for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, far = i % 6 ? .93 : .90; inner.ink.beginPath(); inner.ink.moveTo(inner.c * (1 + Math.cos(a) * .95), inner.c * (1 + Math.sin(a) * .95)); inner.ink.lineTo(inner.c * (1 + Math.cos(a) * far), inner.c * (1 + Math.sin(a) * far)); inner.ink.strokeStyle = '#7a3dff'; inner.ink.lineWidth = 2; inner.ink.stroke(); }
    inner.round(pi, .80, '500 46px Onest, system-ui, sans-serif', '#8b4dff', .12); inner.done();
    function write(name) {
        outer.clear();
        outer.ring(.98, 2, '#3c1596'); outer.ring(.79, 2, '#4a1cb5'); outer.ring(.46, 2, '#4a1cb5');
        outer.round(`${name.toUpperCase()}   `.repeat(12), .625, '700 190px Onest, system-ui, sans-serif', '#37128c', .5);
        outer.round(pi, .885, '400 62px Onest, system-ui, sans-serif', '#32107e', .2);
        outer.done();
    }
    let skill = null; const was = new T.Vector3(), held_ = new T.Quaternion(), ring_ = (by) => { small.material.color.multiplyScalar(by); large.material.color.multiplyScalar(by); }, VIEW = { w: 1, h: 1 };
    let army = null, now = 0, next = 0, since = 9, on = false, leaving = false, past = 0, act = null, near = 0, wide = true, spin = 0, held = false, shown = 1, swapped = true;
    const look = new T.Vector3(), made = {};
    const who = () => ROSTER[now];
    /** Each of them where they stand here. Without motion they stand still. */
    const SHOW = {
        james() {
            if (skill) return;
            const him = people.him();
            him.man.removeFromParent(); him.man.position.set(0, 0, 0); him.man.quaternion.identity(); him.man.updateMatrixWorld(true);
            him.hands(null);
            const move = act && people.move('surges');
            if (move) people.show(move, Math.min(act.t, move.ends));
            else { him.pose('stand'); if (!reduce) { him.breathe(past); him.settle(past, Math.sin(past * .31) * .16, .02 + Math.sin(past * .23) * .05); } him.man.updateMatrixWorld(true); him.pocket(); }
            if (act && act.t > 1.10 && !act.did) { act.did = true; made.surge = 2.8; army?.call(3.2); lens.ring(0, 0, .12, 1.2, 2.2); }
            stand.add(him.man);
            him.energy.value = 1.5 + (made.surge ?? 0) * .5;
        },
        knight(dt) { const one = people.knight(); if (one.root.parent !== stand) stand.add(one.root); one.root.scale.setScalar((one.was ??= one.root.scale.x) * 2.0); one.update(dt, { time: past, wait: 1, reduce }); },
        rogue(dt) { rogue.update({ target: look.set(0, .86 + Math.sin(past * 1.4) * .05, 0), look: new T.Vector3(0, .9, 8), rate: 8, most: 14, excite: act ? .9 : .35, size: 1.05 * shown, visible: true, flaring: !!act, time: past, dt, reduce }); },
        shadow(dt) {
            const bot = people.bots()[0];
            if (!bot) return;
            if (bot.slot.parent !== stand) stand.add(bot.slot);
            bot.slot.position.set(0, 0, 0); bot.slot.rotation.set(0, 0, 0); bot.slot.scale.setScalar(1);
            bot.root.position.set(0, 0, 0); bot.root.quaternion.identity();
            const go = made.run = ease(made.run ?? 0, act ? 1 : 0, 5, dt);
            bot.begin(); bot.stand(past, 0, 1 - go);
            bot.phase = (bot.phase ?? 0) + dt * 1.9 * go;
            bot.walk(bot.phase, go * 1.35); bot.turn('LeftForeArm', -.8 * go); bot.turn('RightForeArm', -.8 * go); bot.turn('Spine', .18 * go); bot.look(0, 0);
            bot.root.position.y = Math.abs(Math.cos(bot.phase * Math.PI * 2)) * .07 * go;
            bot.blink(!reduce && past % 4.6 < .15 ? .1 : 1);
            bot.dress({ light: .34, camera });
        },
        ninja(dt) { people.ninja(stand, { x: 0, y: 0, size: 1.5, time: past, dt, quiet: true, form: act && !act.did ? (act.did = true) : false, yaw: -.05 }); },
    };
    const him_ = () => people.him();
    const put = (one, show) => { if (one === 'rogue') rogue.object.visible = show; };
    function gone() { stand.clear(); aura.object.removeFromParent(); put('rogue', false); people.back(); }
    function settle() {
        gone();
        now = next; swapped = true; act = null; made.surge = 0; made.run = 0;
        write(who().name);
        if (who().id === 'james') scene.add(aura.object);
        if (who().id === 'rogue') { scene.add(rogue.object); rogue.position.set(0, .8, 0); }
        lens.ring(0, 0, .07, .7, 1.4);
    }
    /** He is done with it, and stands on his ring again in a thread of light. */
    function over() {
        skill.kit.away(); skill = null; scene.background = null;
        camera.fov = 30; frame_(0);
        settle(); shown = 0;
    }
    /** On a page that is narrow the words are under them; while he does something there are no words. */
    const frame_ = (k) => { if (wide) camera.clearViewOffset(); else camera.setViewOffset(VIEW.w, VIEW.h, 0, VIEW.h * .15 * (1 - k), VIEW.w, VIEW.h); camera.updateProjectionMatrix(); };
    return {
        scene, camera,
        get on() { return on; }, get skill() { return skill?.kit ?? null; }, get at() { return who(); }, get busy() { return !!act; },
        /** His shadows need his shape, so they wait until he is here. */
        learn() { army = makeArmy(T, people.him(), [-2.3, -1.15, 0, 1.15, 2.3, -2.9, -1.7, -.57, .57, 1.7, 2.9].map((x, i) => [x, i < 5 ? -2.0 - Math.abs(x) * .25 : -3.9 - Math.abs(x) * .2, 1.08])); scene.add(army.object); },
        enter(id = 'james') { on = true; leaving = false; next = Math.max(0, ROSTER.findIndex((one) => one.id === id)); near = 1; since = 9; spin = 0; shown = 1; settle(); tell('pick', who()); },
        go(i) { i = (i + ROSTER.length) % ROSTER.length; if (!on || leaving || skill || i === next) return false; next = i; since = 0; swapped = false; spin = 0; army?.drop(); tell('pick', ROSTER[next]); if (reduce) { settle(); shown = 1; since = 9; } return true; },
        step(by) { return this.go(next + by); },
        /** The one thing they do here. */
        act(name = 'surges') {
            if (!on || act || skill || leaving || !swapped) return false;
            if (who().id === 'james' && name !== 'surges') {
                if (reduce) return false;
                if (name === 'everywhere') { if (!people.storm()) return false; tell('act', { ...who(), called: called(name) }); return true; }
                const { kit } = people.skills(), him = people.him();
                if (!kit) return false;
                him.man.removeFromParent(); him.man.position.set(0, 0, 0); him.man.quaternion.identity(); scene.add(him.man);
                if (!people.skills().begin(name, stand.rotation.y)) return false;
                skill = { kit, ground: new T.Color(0), k: 0 }; scene.background = skill.ground; army?.drop();
                tell('act', { ...who(), called: called(name) });
                return true;
            }
            act = { t: 0 };
            const { id } = who();
            if (id === 'knight') { people.knight().ask('salute', true); people.xray(3.6); }
            if (id === 'rogue') { rogue.twirl(); lens.ring(0, 0, .09, .9, 1.6); }
            tell('act', id === 'knight' ? { ...who(), rows: people.figures() } : id === 'james' ? { ...who(), called: called('surges') } : who());
            return true;
        },
        leave() { if (!on || leaving) return false; if (skill) over(); leaving = true; since = 0; return true; },
        exit() { if (skill) over(); on = false; army?.clear(); gone(); },
        grab() { held = true; }, drag(x) { if (held) spin += x; }, drop() { held = false; },
        /** One step on. True once it is over. */
        update(dt, time) {
            past = time; since += dt;
            if (leaving && since > .34) return true;
            if (!swapped && since > .17) settle();
            shown = leaving || !swapped ? Math.max(0, 1 - since / .16) : ease(shown, 1, 9, dt);
            if (act && (act.t += dt) > who().long) { act = null; tell('rest', who()); }
            if (skill) {
                skill.kit.update(Math.min(dt, 1 / 30));
                const { now: doing } = skill.kit;
                if (!doing) { over(); tell('rest', who()); } else { him_().energy.value = 1.5 + him_().energy.value; skill.k = smooth(doing.t / .45) * (1 - smooth((doing.t - doing.made.ends + .5) / .45)); skill.ground.copy(skill.kit.ground).multiplyScalar(skill.k); }
            }
            SHOW[who().id](dt);
            if (!held) spin = ease(spin, 0, act ? 3 : .9, dt);
            stand.rotation.y = (wide ? .16 : 0) + spin + (reduce ? 0 : Math.sin(past * .33) * .16);
            // They are swapped in a thread of light, the way the windows of his system open.
            stand.scale.set(Math.max(.001, shown), 2 - shown, Math.max(.001, shown));
            made.surge = (made.surge ?? 0) * Math.exp(-dt * .8);
            if (who().id === 'james') { const { u, object } = aura; object.position.set(0, 1.92, -.55); object.quaternion.identity(); u.time.value = past; u.surge.value = ease(u.surge.value, made.surge, 14, dt); u.power.value = ease(u.power.value, shown > .9 && !skill ? 1 : 0, 9, dt); }
            army?.update(dt);
            if (!reduce) { small.rotation.y = past * .06; large.rotation.y = -past * .045; }
            const lit = 1 + (made.surge ?? 0) * .7; small.material.color.setScalar(lit); large.material.color.setScalar(.75 + (made.surge ?? 0) * .6);
            // Close to the hood first and then all of them; close again while they do their one thing.
            const closeUp = act ? smooth(act.t / .7) * (1 - smooth((act.t - (who().id === 'james' ? 1.0 : who().long - .9)) / .9)) : 0;
            near = ease(near, 0, 3.1, dt);
            const k = Math.max(smooth(near), closeUp * (wide || who().id !== 'knight' ? .8 : .22)), [high, far] = who().close, back = wide ? 7.3 : 9.6, out = who().id === 'james' && act ? smooth((act.t - 1.1) / .6) * (1 - smooth((act.t - 5.2) / .9)) : 0;
            const away = back + out * (wide ? 1.3 : 1.6) + (far - back) * k, y = (wide ? .80 : .62) + (high - .80) * k + out * .1;
            camera.position.set(0, y + (wide ? .62 : .78) * (1 - k * .8), away);
            camera.lookAt(0, y, 0);
            camera.rotation.z += leaving ? 0 : Math.sin(past * .23) * .006;
            if (skill) {
                // From where the eye was to where the move wants it, and back.
                const { k } = skill; ring_(1 - k);
                was.copy(camera.position); held_.copy(camera.quaternion); frame_(k); skill.kit.film();
                camera.position.lerpVectors(was, camera.position, k); camera.quaternion.slerpQuaternions(held_, camera.quaternion.clone(), k); camera.fov = 30 + (camera.fov - 30) * k;
                camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
            }
            return false;
        },
        resize(aspect, width, height) {
            camera.aspect = aspect; wide = aspect > .9;
            VIEW.w = width; VIEW.h = height; frame_(skill?.k ?? 0);
        },
    };
}
