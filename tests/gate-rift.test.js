/* The wall on the front page changes because he opens it: his hand in js/gate/gestures.js, the rift in js/gate/wall.js. */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACTS, CUT, HOME, KINDS, OWN, PULL, WIND, cut, lasts, own, reach } from '../js/gate/gestures.js';
import { MOVES } from '../js/gate/content.js';
import { GLIMPSE, PICTURE, RIP, TURN, makeReel } from '../js/gate/wall.js';
import { makeTurn } from '../js/gate/logic.js';

const read = (path) => readFileSync(path, 'utf8');
const far = (a, b) => Math.hypot(...a.map((value, i) => value - b[i]));
const every = [['up', WIND.slow], ['down', WIND.slow], ['up', WIND.quick], ['down', WIND.quick]];

describe('his hand', () => {
    it.each(every)('leaves the pocket and goes back into it without anybody seeing a seam (%s, %d s)', (kind, wind) => {
        const start = reach(0, kind, wind), end = reach(lasts(wind), kind, wind);
        expect(far(start.at, end.at)).toBeLessThan(1e-6);
        for (const one of [start, end]) {
            expect(one.strength).toBeLessThan(1e-6);
            expect(one.out).toBe(false);
            for (const key of ['turn', 'roll', 'nod', 'look', 'dip', 'lift']) expect(Math.abs(one[key])).toBeLessThan(1e-6);
        }
        expect(reach(wind + CUT, kind, wind)).toMatchObject({ strength: 1, out: true });
    });
    it.each(every)('never jumps (%s, %d s)', (kind, wind) => {
        const step = 1 / 120;
        for (let t = step; t <= lasts(wind); t += step) {
            const a = reach(t - step, kind, wind), b = reach(t, kind, wind), fast = t > wind && t < wind + CUT + step || t > wind + PULL && t < wind + PULL + .22, quick = wind < .3 && t < wind + step;
            expect(far(a.at, b.at), `hand at ${t.toFixed(3)}`).toBeLessThan(fast ? .19 : quick ? .13 : .035);
            expect(Math.abs(a.turn - b.turn), `back at ${t.toFixed(3)}`).toBeLessThan(fast ? .20 : quick ? .12 : .035);
            expect(Math.abs(a.strength - b.strength)).toBeLessThan(.13);
        }
    });
    it('winds up against the cut, cuts in a sixth of a second, and pulls as the picture gives way', () => {
        for (const kind of KINDS) {
            const coil = reach(WIND.slow - .01, kind), open = reach(WIND.slow + CUT, kind), fist = reach(WIND.slow + PULL + .22, kind);
            expect(coil.at[0]).toBeLessThan(0);
            expect(open.at[0]).toBeGreaterThan(.5);
            expect(Math.sign(coil.turn)).toBe(-Math.sign(open.turn));
            expect(open.curl).toBeLessThan(.2);
            expect(fist.curl).toBeGreaterThan(1);
        }
        expect(CUT).toBeLessThan(.2);
        // The rift starts while the hand goes by, and it is torn open within a tenth of a second of the pull.
        expect(Math.abs(CUT * .35 + TURN * RIP - PULL)).toBeLessThan(.1);
    });
    it('goes one way and then the other, along the line of the rift', () => {
        expect(KINDS).toEqual(['up', 'down']);
        for (const kind of KINDS) expect(Math.sign(cut(kind, 1)[1] - cut(kind, 0)[1])).toBe(Math.sign(ACTS[kind].slant));
    });
    it('is home before the wall can change again', () => {
        // Nothing stays on the wall for less than seven seconds.
        expect(lasts(WIND.slow)).toBeLessThan(2.4);
        expect(HOME).toBeGreaterThan(.4);
    });
    it('is his left hand only', () => {
        const models = read('js/gate/models.js'), act = models.slice(models.indexOf('figure.reach = '), models.indexOf("figure.pose('stand');\n        return figure;"));
        expect(act).toMatch(/pockets\(\[sides\[1\]\]\)/);
        expect(act).not.toMatch(/Right(Arm|ForeArm|Hand)/);
        expect(models).toMatch(/const sides = \[\['Left', 1\], \['Right', -1\]\]/);
    });
});

describe('the wall', () => {
    const wall = read('js/gate/wall.js'), scene = read('js/gate/scene.js');
    it('costs one look at one film while nothing changes', () => {
        expect(PICTURE).toMatch(/vec3 picture\(vec2 at\) \{\s*if \(turn >= 1\.\) return texture2D\(mapB, /);
        expect(PICTURE).toContain(`(turn - ${RIP.toFixed(2)})`);
        // The slits he walks out of look at the wall five times for every point. They get the short version.
        expect(GLIMPSE).not.toMatch(/for \(/);
        expect(read('js/gate/tear.js')).toMatch(/\$\{GLIMPSE\}/);
    });
    it('waits for his hand and for nobody else', () => {
        expect(wall).toMatch(/due = time \+ \(plain \? 0 : this\.hand\?\.lead\(!!touch\) \?\? 0\)/);
        // The same piece, the first one, or a visitor who asked for less motion: it is simply there.
        expect(wall).toMatch(/const plain = coming && \(!up \|\| up\.id === coming\.id \|\| reduce\);/);
        expect(scene).toMatch(/const handFree = \(\) => .*pose === 'stand'.*!free && !reduce && !walkPending && !move && !doing && !powers\?\.on && !hero\.speed && !wardrobe\.busy;/);
        expect(scene).toMatch(/return touched \? 0 : wind \+ CUT \* \.35;/);
    });
    it('is opened where his fingers are', () => {
        expect(scene).toMatch(/aim\(\) \{\s*if \(!act\.asked\) return null;/);
        expect(scene).toMatch(/current\.man\.localToWorld\(fingers\.set\(/);
        expect(scene).toMatch(/wall\.hit\(ray\.ray\)/);
    });
    it('is cut upwards on Contact, where PiKnight stands under his other cut', () => {
        expect(scene).toMatch(/kind: tab === 'contact' \? 'up' : KINDS\[act\.count\+\+ % KINDS\.length\]/);
    });
    it('throws nothing about on a slow machine', () => {
        expect(scene).toMatch(/place\.mesh\.visible && !budget\.low\) tear\.burst\(/);
        expect(scene).toMatch(/trail\?\.update\(!hand \|\| atDoor \|\| dressing \|\| budget\.low \? null : /);
    });
});

describe('the film the page opens with', () => {
    afterEach(() => vi.unstubAllGlobals());
    class Vector { constructor(...of) { this.set(...of); } set(...of) { this.of = of; } copy(other) { this.of = [...other.of]; } }
    const T = {
        Vector2: Vector, Vector3: Vector, DataTexture: class {},
        TextureLoader: class { loadAsync() { return Promise.resolve({ image: { width: 16, height: 9 } }); } },
        VideoTexture: class { constructor(video) { this.image = video; } dispose() {} },
    };
    const film = () => ({
        readyState: 4, currentTime: 0, paused: true, videoWidth: 1600, videoHeight: 900,
        loop: true, play() { this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; }, addEventListener() {},
    });
    const settled = () => new Promise((done) => setTimeout(done, 5));
    it('is named on the wall until most of the wall is the next one', async () => {
        vi.stubGlobal('navigator', { connection: { saveData: true } });
        const reel = makeReel(T, {});
        reel.show('stier');
        await settled();
        reel.update(0, .016);
        reel.update(.02, .016);
        reel.show('g-wiki');
        await settled();
        reel.update(1, .016);
        reel.update(1 + TURN * .4, .016);
        expect([reel.showing, reel.told.id]).toEqual(['g-wiki', 'stier']);
        reel.update(1 + TURN * .6, .016);
        expect(reel.told.id).toBe('g-wiki');
        expect(read('js/gate/index.js')).toMatch(/tab === 'home' && scene\.reel\.told/);
    });
    it('is kept for its next turn, and starts from its first scene then', async () => {
        const connection = { saveData: false }, video = film();
        vi.stubGlobal('navigator', { connection });
        const reel = makeReel(T, { page: { id: 'stier', video } });
        reel.show('stier');
        await settled();
        reel.update(0, .016);
        reel.update(.02, .016);
        expect(reel.showing).toBe('stier');
        expect(video.paused).toBe(false);
        video.currentTime = 20;
        connection.saveData = true;
        reel.show('g-wiki');
        await settled();
        // His hand is on its way: the old film plays to its end and waits there. It is not seen to begin again.
        reel.hand = { takes: .4, lead: () => .4, aim: () => null };
        reel.update(.6, .05);
        expect(reel.showing).toBe('stier');
        expect(video).toMatchObject({ paused: false, loop: false });
        for (let time = 1; time < 1 + TURN + .2; time += .05) reel.update(time, .05);
        expect(reel.showing).toBe('g-wiki');
        expect(video).toMatchObject({ paused: true, currentTime: 0, loop: true });
        connection.saveData = false;
        reel.show('stier');
        await settled();
        for (let time = 5; time < 5 + TURN + .2; time += .05) reel.update(time, .05);
        expect(reel.showing).toBe('stier');
        expect(video).toMatchObject({ paused: false, currentTime: 0 });
    });
});

describe('the turns on the wall', () => {
    it('end with the film, on the film’s own clock', () => {
        const turn = makeTurn();
        // The film began in the page. The room was up after two seconds of it, and its clock lost another second while it loaded.
        expect(turn.begin(10, 2, 8.3)).toBeCloseTo(6.3);
        expect(turn.left(14, 7)).toBeCloseTo(1.3);
        expect(turn.left(14.7, 7.7)).toBeCloseTo(.6);
    });
    it('are shorter the first time round', () => expect(makeTurn().begin(0, .5, 6.2, 7.6)).toBeCloseTo(5.7));
    it('go round once more when the film is nearly over', () => {
        const turn = makeTurn();
        expect(turn.begin(0, 7.5, 8.3)).toBeCloseTo(9.1);
        expect(turn.left(.7, 8.2)).toBe(Infinity);
        expect(turn.left(.9, .1)).toBeCloseTo(8.2);
    });
    it('go by the clock while a still stands in', () => {
        const turn = makeTurn();
        expect(turn.begin(20, null, 6)).toBe(6);
        expect(turn.left(25, null)).toBe(1);
    });
    it('are told everything they ask the room for', () => {
        const page = read('js/gate/index.js'), room = read('js/gate/scene.js').match(/\n {8}reel: \{([\s\S]*?)\n {8}\},/)[1];
        for (const [, name] of page.matchAll(/scene\??\.reel\.(\w+)/g)) expect(room, name).toMatch(new RegExp(`\\b${name}(\\(|: )`));
        expect(page).toMatch(/turn\.left\(time, scene\.reel\.at\) < scene\.reel\.takes/);
    });
});

describe('what else he does with it', () => {
    const SHOULDER = [.162, 1.189, -.05];
    it.each(Object.keys(OWN))('comes out of the pocket and goes back into it, without a jump, never longer than his arm (%s)', (name) => {
        const { ends } = OWN[name], step = 1 / 60;
        for (const t of [0, ends]) {
            expect(far(own(name, t).at, reach(0).at)).toBeLessThan(1e-6);
            expect(own(name, t)).toMatchObject({ out: false });
            expect(own(name, t).strength).toBeLessThan(1e-6);
        }
        for (let t = step; t <= ends; t += step) {
            const before = own(name, t - step), now = own(name, t);
            expect(far(before.at, now.at), `${t}`).toBeLessThan(.045);
            expect(Math.abs(before.nod - now.nod), `${t}`).toBeLessThan(.06);
            expect(far(now.at, SHOULDER), `${t}`).toBeLessThan(.465);
        }
    });

    it('opens the air over an open hand, and closes the fist when it is over', () => {
        const { spark, ends } = OWN.palm;
        expect(own('palm', spark - .12).curl).toBeGreaterThan(1.1);
        expect(own('palm', spark + .20).curl).toBeLessThan(.3);
        expect(own('palm', spark + 1.36).curl).toBeGreaterThan(1.1);
        expect(ends).toBeGreaterThan(spark + 1.5);
    });

    it('pulls the hood down with his head, not only with his hand', () => {
        expect(own('hood', 1.2).nod).toBeGreaterThan(.24);
        expect(own('hood', 1.2).at[1]).toBeLessThan(own('hood', .82).at[1]);
    });

    it('stands first on Moves, before the dances', () => {
        expect(MOVES.slice(0, 3).map(([id]) => id)).toEqual(['palm', 'cut', 'hood']);
        expect(MOVES.length).toBe(6);
        expect(read('js/gate/index.js')).toMatch(/if \(tab === 'moves'\) body\.replaceChildren\(reduce \? message\(/);
    });
});
