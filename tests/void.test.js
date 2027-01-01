// @vitest-environment jsdom
/* The front page since 5.0.0: a world with three ways to reach him in it, and nothing else to read. */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { distance, makeGround, outline } from '../js/void/pi.js';

const read = (file) => readFileSync(file, 'utf8');
const html = read('void/index.html'), page = new DOMParser().parseFromString(html, 'text/html'), scene = read('js/void/scene.js');

describe('what the page says', () => {
    it('links to three ways to reach him, and of his work only to Nin Online and his studio', () => {
        const links = [...page.querySelectorAll('a')].map((a) => [a.textContent || a.getAttribute('aria-label'), a.getAttribute('href')]);
        expect(links).toEqual([['Nin Online', 'https://www.ninonline.com'], ['TdotsSolutionsz', 'https://tdotssolutionsz.com'], ['Email', 'mailto:dev@jamesdare.com'], ['WhatsApp', 'https://wa.me/@JamesOD6'], ['GitHub', 'https://github.com/DareDev256']]);
    });

    it('looks for no job and never shows a surname', () => {
        const who = JSON.parse(page.querySelector('script[type="application/ld+json"]').textContent);
        expect(who.seeks).toBeUndefined();
        expect(who.name).toBe('James');
        expect(page.querySelector('title').textContent + page.body.textContent).not.toMatch(/Olusoga|\bDare\b|hire|résumé|portfolio/i);
    });

    it('can be read and used without a script, with a picture where the void would be', () => {
        for (const file of [page.querySelector('#still').getAttribute('src'), page.querySelector('source').getAttribute('srcset'), page.querySelector('link[rel=icon]').getAttribute('href'), new URL(page.querySelector('meta[property="og:image"]').content).pathname]) expect(existsSync(`public${file}`), file).toBe(true);
        expect(page.querySelector('#void').getAttribute('aria-hidden')).toBe('true');
    });
});

describe('the ground of the pi', () => {
    const points = outline(), ground = makeGround(points, 52);

    it('goes once round, on the edge all the way, and out is out', () => {
        expect(points.length).toBeGreaterThan(300);
        for (const [x, y, a, b] of points) {
            expect(Math.abs(distance(x, y))).toBeLessThan(5e-4);
            expect(distance(x + a * .001, y + b * .001)).toBeGreaterThan(.0003);
        }
        const [first] = points, last = points.at(-1);
        expect(Math.hypot(first[0] - last[0], first[1] - last[1])).toBeLessThan(.002);
    });

    it('has up on top, and down underneath', () => {
        const top = ground.at(ground.find(.01 * 52, .06 * 52)), under = ground.at(ground.find(0, .02 * 52));
        expect(Math.abs(Math.sin(top.turn / 2))).toBeLessThan(.15);
        expect(Math.abs(Math.cos(under.turn / 2))).toBeLessThan(.2);
        expect(ground.at(ground.whole + 1).x).toBeCloseTo(ground.at(1).x, 6);
    });
});

describe('how it opens', () => {
    const index = read('js/void/index.js'), css = read('css/void.css');

    it('is never a frozen picture: something turns from the first moment, and the picture is only for who cannot have the rest', () => {
        expect(page.querySelector('#seed img').getAttribute('src')).toBe('/assets/void/pi.svg');
        expect(css).toMatch(/#seed img \{[^}]*animation: seed-turn[^}]*infinite/);
        expect(css).toMatch(/#still \{[^}]*display: none/);
        expect(css).toMatch(/@media \(scripting: none\) \{ #still \{ display: block; \}[^}]*\}[^}]*\.who, \.reach, \.tdots \{ opacity: 1; \}/);
        expect(index.match(/dataset\.void = 'still'/g).length).toBe(2);
    });

    it('is opened by him: he walks into one portal and out of the other', async () => {
        const { OPENING, ORDER } = await import('../js/gate/powers/moves.js');
        expect(OPENING.sign).toBeLessThan(OPENING.burst);
        expect(OPENING.burst).toBeLessThan(OPENING.ends);
        OPENING.marks.reduce((end, [when, long]) => { expect(when).toBeGreaterThanOrEqual(end - 1e-9); return when + long; }, 0);
        expect(OPENING.marks.at(-1)[0] + OPENING.marks.at(-1)[1]).toBeLessThanOrEqual(OPENING.ends);
        expect(ORDER).not.toContain('opening');
    });

    it('can be skipped, and is over by itself', () => {
        expect(index).toMatch(/if \(space\.stage\(\)\) \{ space\.skip\(\); return; \}/);
        expect(scene).toMatch(/if \(t >= DONE\) shut\(\);/);
    });
});

describe('his system', () => {
    it('opens windows, three at once if it must, and one look is enough for all of them', async () => {
        const { makeSystem } = await import('../js/void/system.js'), { STILL } = await import('../js/void/still.js');
        const { looks: deal } = STILL, holder = document.createElement('div'), system = makeSystem(holder);
        expect(deal.hits).toEqual([[deal.touch, 0, 'touch']]);
        // He has lowered his head by then, and has not started to look up.
        expect(deal.marks.some(([when, long], i) => when + long <= deal.touch && deal.marks[i + 1]?.[0] > deal.touch)).toBe(true);
        for (let n = 0; n < system.says.length; n++) { system.next(); expect(system.open).toBeGreaterThan(0); system.touch(10, 10); expect(system.open).toBe(0); }
    });

    it('does what somebody answers for him, and asks only for moves he has', async () => {
        const { makeSystem } = await import('../js/void/system.js'), asked = [], holder = document.createElement('div'), system = makeSystem(holder, { ask: (name) => asked.push(name) });
        for (let n = 0; n < system.says.length; n++) { system.next(); [...holder.querySelectorAll('.window:not(.is-gone) button')].at(0)?.click(); system.clear(); }
        expect(asked.length).toBe(system.says.filter(({ asks }) => asks).length);
        // Following Rogue is the one answer that is a way and not a move.
        expect(asked).toContain('rogue');
        for (const name of asked.filter((one) => one !== 'rogue')) expect(scene.match(/export const MOVES = \{([^}]*)\}/)[1]).toContain(`${name}:`);
        expect(JSON.stringify(system.says)).not.toMatch(/—|streak|job|hire/i);
    });
});

describe('who is out there', () => {
    it('has only James and PiKnight on a pi, and everybody else in open space', () => {
        expect([...scene.matchAll(/settle\('(\w+)'/g)].map(([, who]) => who)).toEqual(['him', 'knight']);
        expect(scene).toMatch(/runners\.begin\(i\)/);
        expect(scene).not.toMatch(/settle\([^)]*on: own/);
    });

    it('never has two of them doing the same thing', async () => {
        const T = { Vector3: class {}, Matrix4: class {}, Quaternion: class {} }, { makeRunners } = await import('../js/void/runners.js');
        const all = [0, 1, 2].map((n) => makeRunners(T, {}).begin(n).way);
        expect(new Set(all).size).toBe(3);
        expect(new Set(all.map(({ speed }) => speed)).size).toBe(3);
        // The bots have no flips at all: those are his.
        expect(readFileSync('js/void/runners.js', 'utf8')).not.toMatch(/Flip|echo\./);
    });

    it('has his hood all the way up, and the first shadow bots', () => {
        expect(scene).toMatch(/him\.wear\(0, 0\)/);
        expect(scene).toContain("'/assets/void/shadowbot.glb'");
        expect(existsSync('public/assets/void/shadowbot.glb')).toBe(true);
        expect(readFileSync('public/assets/void/shadowbot.glb').equals(readFileSync('public/assets/gate/shadowbot-rig.glb'))).toBe(false);
    });

    it('knows moves that exist, and holds still for people who ask for less motion', async () => {
        const { MOVES: old } = await import('../js/gate/powers/moves.js'), { STILL } = await import('../js/void/still.js'), MOVES = { ...old, ...STILL };
        const names = [...scene.match(/export const MOVES = \{([^}]*)\}/)[1].matchAll(/(\w+):/g)].map(([, name]) => name);
        expect(names.length).toBe(6);
        for (const name of names) expect(MOVES[name], name).toBeDefined();
        expect(read('js/void/index.js')).toMatch(/prefers-reduced-motion/);
    });
});

describe('the other side', () => {
    it('shows work that is there: every film and picture exists, and every link goes somewhere', async () => {
        const { STOPS, SECRET } = await import('../js/void/stops.js');
        expect(STOPS[0].id).toBe('nin');
        for (const { film, links, title, says } of [...STOPS, SECRET]) {
            if (film) for (const kind of ['.webp', '.mp4']) expect(existsSync(`public${film.file}${kind}`), film.file + kind).toBe(true);
            expect(links.length).toBeGreaterThan(0);
            for (const [text, href] of links) { expect(text.length).toBeGreaterThan(3); expect(href).toMatch(/^(https:\/\/|\/monitor)/); }
            // A showcase: it offers nothing and asks for nothing.
            expect([title, ...says].join(' ')).not.toMatch(/—|hire|book|quote|services|Olusoga/i);
        }
        for (const name of ['gold-face', 'gold-disc']) expect(existsSync(`public/assets/studio/wall/${name}.webp`)).toBe(true);
    });

    it('goes round with Next, back with Before, and the back room is on no list', async () => {
        const { makeGuide } = await import('../js/void/guide.js'), { STOPS, SECRET } = await import('../js/void/stops.js'), been = [], box = page.querySelector('#there');
        document.body.append(document.importNode(box, true));
        const guide = makeGuide(document.getElementById('there'), { visit: (id) => been.push(id), leave: () => been.push('out') }), press = (name) => document.querySelector(`#there .${name}`).click();
        await guide.event('go', STOPS[0]);
        press('on'); press('before');
        expect(been).toEqual([STOPS[1].id, STOPS.at(-1).id]);
        expect(document.querySelector('#there h2').textContent).toBe('Nin Online');
        await guide.event('home');
        expect(document.body.dataset.there).toBeUndefined();
        expect(STOPS).not.toContain(SECRET);
        global.fetch = async () => { throw new Error('offline'); };
        await guide.event('go', SECRET);
        expect(document.querySelector('#there .on').hidden).toBe(true);
    });

    it('never shows his hands, his face or a throne', async () => {
        const { STILL } = await import('../js/void/still.js'), { MOVES, STAND } = await import('../js/gate/powers/moves.js'), all = ['scene', 'hall', 'index', 'still'].map((name) => read(`js/void/${name}.js`)).join('');
        expect(all).not.toMatch(/hands\((?!null)/);
        expect(all).not.toMatch(/throne|before\.webp/);
        for (const file of ['before', 'before-tall']) expect(existsSync(`public/assets/void/${file}.webp`), file).toBe(false);
        // Every move goes through his pockets before anybody sees it, and what was made for here does not even ask for an arm.
        expect(scene.match(/motion\.bake\(/g).length).toBe(1);
        expect(scene.match(/pocketed\(him, motion, name\)/g).length).toBe(2);
        for (const name of ['looks', 'rises', 'surges']) for (const [, , pose] of STILL[name].marks) expect([pose.hL, pose.hR]).toEqual([STAND.hL, STAND.hR]);
        for (const name of ['frontFlip', 'backFlip', 'doubleFlip', 'corkscrew']) expect(MOVES[name].hits.every(([, , what, limb = '']) => what !== 'hit' && !/Hand/.test(limb)), name).toBe(true);
    });

    it('keeps the pages that show him away, and his old models with them', async () => {
        const rules = read('cf/worker.mjs').match(/const AWAY = (\{.*\});/)[1], away = new Function(`return ${rules}`)(), first = read('cf/wrangler.jsonc');
        for (const path of ['/old', '/old/', '/studio/x', '/room', '/gate', '/os', '/os/about']) expect(away.pages.test(path), path).toBe(true);
        for (const path of ['/', '/monitor', '/passion', '/book', '/coldopen', '/fandom-flow/']) expect(away.pages.test(path), path).toBe(false);
        for (const file of ['/james-mock/james-j5.glb', '/james-mock/sandra.glb', '/assets/studio/monarch-anime.webp', '/assets/gate/throne.glb']) expect(away.files.test(file), file).toBe(true);
        for (const file of ['/james-mock/james-shadow.glb', '/assets/studio/wall/gold-face.webp']) expect(away.files.test(file), file).toBe(false);
        for (const path of ['/james-mock/*', '/old', '/room', '/os', '/studio', '/gate', '/assets/gate/throne*']) expect(first).toContain(`"${path}"`);
        expect(scene).toContain("'james-shadow'");
        expect(read('public/sitemap.xml')).not.toMatch(/\/(os|old|room)</);
    });

    it('is a place to look at, not a game', () => {
        for (const gone of ['play', 'rules', 'table']) expect(existsSync(`js/void/${gone}.js`), gone).toBe(false);
        expect(html).not.toMatch(/id="(play|game|pad)"/);
    });

    it('writes pi as it is', async () => {
        const { digits } = await import('../js/void/pi.js'), one = digits();
        expect(Array.from({ length: 50 }, () => one.next().value).join('')).toBe('14159265358979323846264338327950288419716939937510');
    });

    it('walks in no hurry and then is not there: three steps, a blur, and he stands where he belongs', async () => {
        const { OPENING, OPENING_TALL } = await import('../js/gate/powers/moves.js');
        for (const one of [OPENING, OPENING_TALL]) {
            const { rush, sign, burst, marks, start, far, way } = one, last = marks.at(-1)[2];
            expect([rush < sign, sign < burst, burst < one.ends]).toEqual([true, true, true]);
            // He is not through before he runs, and when it is over his hips are where he started from.
            expect(start + far).toBeLessThan(way[0]);
            expect(last.hip).toEqual([0, 0, 0]);
            // A foot on the ground stays there: it only moves while it is in the air.
            const steps = marks.filter(([when]) => when < rush - .05).map(([, , pose]) => pose);
            for (const foot of ['gL', 'gR']) for (let i = 1; i < steps.length; i++) {
                const [, a, , , up] = steps[i - 1][foot], [, b, , , high] = steps[i][foot];
                if (!up && !high) expect(Math.abs(a - b)).toBeLessThan(.02);
            }
            for (let i = 1; i < steps.length; i++) expect(steps[i].hip[2]).toBeGreaterThanOrEqual(steps[i - 1].hip[2] - 1e-9);
        }
    });

    it('is a character select when somebody touches him, with a picture and something to do for each, and no work in it', async () => {
        const { ROSTER } = await import('../js/void/select.js');
        expect(ROSTER.map(({ id }) => id)).toEqual(['james', 'knight', 'rogue', 'shadow', 'ninja']);
        for (const one of ROSTER) {
            expect(existsSync(`public/assets/void/who-${one.id}.webp`), one.id).toBe(true);
            // James has ten things to do, as pictures. The others have one each, in words.
            if (one.id !== 'james') expect(one.does.length).toBeGreaterThan(2);
            expect(one.rows).toHaveLength(3);
        }
        expect(JSON.stringify(ROSTER)).not.toMatch(/https?:|client|hire|portfolio|experience|years|[—–]/i);
        expect(page.querySelector('#pick').hasAttribute('inert')).toBe(true);
        expect(page.querySelector('#pick .out').textContent).toBe('Back to the void');
    });

    it('makes no copy of him from his face, his hair, his shirt or his hands', () => {
        expect(read('js/gate/outfit.js')).toMatch(/under: \[head, hair, hairline, tee, handL, handR\]/);
        // His echoes and his shadow on the ground leave all of it out. Those that rise behind him keep a black hood with two lights in it.
        expect(read('js/gate/powers/world.js').match(/!figure\.under\?\.includes\(o\)/g)).toHaveLength(2);
        const army = read('js/void/army.js');
        expect(army).toContain('part !== skin && under.includes(part)');
        expect(army).toContain('c*=1.-in_;');
    });

    it('lets James do ten things, each with a picture, and the kit has every one of them', async () => {
        const { SKILLS, called } = await import('../js/void/skills.js'), { MOVES } = await import('../js/gate/powers/moves.js'), { STILL } = await import('../js/void/still.js');
        expect(SKILLS).toEqual(['surges', 'dropIn', 'screenPunch', 'blackPull', 'everywhere', 'everyTimeline', 'futures', 'golden', 'swap', 'matter']);
        expect(new Set(SKILLS.map(called)).size).toBe(10);
        for (const name of SKILLS) expect((STILL[name] ?? MOVES[name]).ends, name).toBeGreaterThan(1);
        expect(existsSync('public/assets/void/skills.webp')).toBe(true);
        expect(page.querySelector('#pick .skills').getAttribute('aria-label')).toBe('What he can do');
    });

    it('keeps his hands away in all of them, and shows him on his timelines and nobody else', () => {
        const skills = read('js/void/skills.js');
        // Everything he learns here goes through the pockets, and the kit gets the moves that did.
        expect(skills).toMatch(/steps: pocketing\(him\(\), motion\(\), name\)/);
        expect(skills).toMatch(/given: \{ figure: him\(\), motion: motion\(\), reel: REEL \}/);
        expect(skills).toContain("file: 'reel.webp'");
        expect(existsSync('public/assets/void/reel.webp')).toBe(true);
        expect(read('js/gate/powers/powers.js')).toMatch(/given \? \[given\.reel\.file\] : \['films\.webp'/);
    });

    it('learns a move a little at a time and ends with the same move', async () => {
        const { pocketing, pocketed } = await import('../js/void/still.js');
        const world = () => {
            let puts = 0; const B = { LeftArm: { quaternion: 1 }, Head: { quaternion: 2 }, RightHand: { quaternion: 3 } };
            const made = { ends: 1, trails: [['RightHandMiddle1', 0, 1], ['LeftFoot', 0, 1]], frames: Array.from({ length: 9 }, () => ({ q: Array.from({ length: 3 }, () => ({ is: 0, copy(q) { this.is = q; } })) })) };
            return { made, puts: () => puts, figure: { B, man: { updateMatrixWorld() {} }, pocket() { puts++; } }, motion: { *steps() { yield; return made; }, show() {} } };
        };
        const one = world(), two = world(), work = pocketing(one.figure, one.motion, 'x'); let rests = 0;
        while (!work.next().done) rests++;
        pocketed(two.figure, two.motion, 'x');
        expect(rests).toBe(3);
        for (const { made, puts } of [one, two]) {
            expect(puts()).toBe(9);
            // Both arms come from his pockets, his head stays as it was, and nothing trails from a hand.
            expect(made.frames.every(({ q }) => q[0].is === 1 && q[1].is === 0 && q[2].is === 3)).toBe(true);
            expect(made.trails.map(([limb]) => limb)).toEqual(['LeftFoot']);
        }
    });

    it('is everywhere at once: all over the page, near and far, upside down too, faster and faster', async () => {
        const { spots, comes } = await import('../js/void/storm.js');
        for (const wide of [true, false]) {
            const all = spots(wide);
            expect(all.length).toBeGreaterThanOrEqual(26);
            // Every quarter of the page has him more than twice.
            for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) expect(all.filter((s) => s.x * x > 0 && s.y * y > 0).length).toBeGreaterThan(2);
            expect(all.some(({ roll }) => Math.abs(roll) > 2.5)).toBe(true);
            expect(Math.max(...all.map(({ h }) => h)) / Math.min(...all.map(({ h }) => h))).toBeGreaterThan(4);
            const waits = all.slice(1).map((_, i) => comes(i + 1, all.length) - comes(i, all.length));
            expect(waits[0]).toBeGreaterThan(waits.at(-1) * 2);
        }
        // In the hood of each of them is only dark.
        expect(read('js/void/storm.js')).toContain('{ dark: true }');
        expect(read('js/gate/powers/world.js')).toContain('if(pit>0.)gl_FragColor.rgb=vec3(0.);');
    });

    it('does not flip by himself: every second thing he does alone is everywhere at once', () => {
        const scene = read('js/void/scene.js'), ALONE = scene.match(/const ALONE = \[(.*?)\]/)[1].match(/\w+/g), MOVES = Object.fromEntries([...scene.match(/const MOVES = \{(.*?)\}/)[1].matchAll(/(\w+): (-?\d)/g)].map(([, name, way]) => [name, +way]));
        expect(ALONE.length).toBeGreaterThan(2);
        expect(scene).toContain('perform(name = ALONE[');
        expect(ALONE.filter((_, i) => i % 2 === 0).every((name) => name === 'everywhere')).toBe(true);
        expect(ALONE.some((name) => /flip|corkscrew/i.test(name))).toBe(false);
        for (const name of ALONE) if (name !== 'everywhere') expect(MOVES[name], name).toBe(0);
    });

    it('goes for a walk when nobody touches anything: plaque, pi, hood, and then it is dark', async () => {
        const { along, shots, TIMES, WAIT, LEAVES } = await import('../js/void/film.js'), { DARK } = await import('../js/void/storm.js');
        expect(WAIT).toBe(20);
        expect(LEAVES).toBeLessThan(1.5);
        expect(DARK).toBeGreaterThan(.4);
        const times = Object.values(TIMES), dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
        for (const [wide, far, gold, head] of [[true, 20, [-6, 2.4, -5], [-.6, 3, 0]], [false, 27, [.4, -4.6, -5], [-.6, 3, 0]]]) {
            const { eye, look } = shots({ wide, far, gold, head });
            expect(eye.length).toBe(times.length); expect(look.length).toBe(times.length);
            // It starts where the eye rests, passes the plaque, goes under the pi and ends at the hood, never inside it.
            expect(along(times, eye, 0)).toEqual([0, 0, far]);
            expect(along(times, look, TIMES.plaque)[1]).toBeCloseTo(gold[1]);
            expect(along(times, eye, TIMES.under)[1]).toBeLessThan(-3);
            expect(dist(along(times, eye, TIMES.end), head)).toBeLessThan(2.1);
            let old = eye[0];
            for (let t = 0; t <= TIMES.end; t += 1 / 60) {
                const at = along(times, eye, t);
                expect(dist(at, old)).toBeLessThan(.16); expect(dist(at, head)).toBeGreaterThan(1.4); expect(at[2]).toBeGreaterThan(-4);
                old = at;
            }
        }
        // The first touch only gives the page back, and the ninja keeps out of the picture.
        expect(read('js/void/index.js')).toMatch(/space\.touch\(\).*stopPropagation/);
        expect(read('js/void/scene.js')).toContain('if (film.on) { if (hop.at !== AWAY) leap(AWAY)');
        expect(read('js/void/scene.js')).toContain('const waits = () => !reduce');
    });

    it('has a Rogue who peeks, eats, steals and lets go again', async () => {
        const { makeTricks, TURNS, GULP, CARRY, WAITS } = await import('../js/void/rogue.js');
        const things = () => [{ x: -.6, y: .26, z: -5, half: .12 }, { x: .33, y: -.7, z: -6, half: .1 }];
        const run = ({ eye = null, food = () => null, grip = () => [.8, -.9], free = true } = {}) => {
            const said = [], tricks = makeTricks({ things, food, grip, on: (what) => said.push(what), chance: () => 0 }); let me = [0, 0];
            return { said, tricks, go(time, look = eye) { let want = null; for (let t = 0; t < time; t += 1 / 60) { want = tricks.update(1 / 60, { eye: typeof look === 'function' ? look(me) : look, me, free }); if (want) me = [me[0] + (want.x - me[0]) * .12, me[1] + (want.y - me[1]) * .12]; } return want; } };
        };
        // He hides, comes out at the edge on the side somebody is on, and goes back to the other side when they get close.
        let one = run({ eye: [.5, .2] }); const peeks = one.go(4.6);
        expect(one.tricks.name).toBe('peek'); expect(peeks.x).toBeGreaterThan(-.6); expect(peeks.z).toBeLessThan(-5); expect(peeks.looks).toBe(true);
        expect(one.go(1.6, (me) => me).x).toBeLessThan(-.6 + .12);
        for (let i = 0; i < 40 && one.tricks.name; i++) one.go(.25, (me) => me); expect(one.said).toEqual(['bolt']); expect(one.tricks.name).toBe('');
        // It is there long enough to read, then it is his. When somebody was quicker he gets nothing.
        one = run({ food: () => ({ x: -.3, y: .4 }) }); one.tricks.eat(); one.go(GULP - .1); expect(one.said).toEqual([]); one.go(.2); expect(one.said).toEqual(['gulp']); expect(one.tricks.full).toBe(1);
        one = run(); one.tricks.eat(); one.go(.1); expect(one.tricks.name).toBe(''); expect(one.said).toEqual([]);
        // What he takes he lets fall, also when something larger breaks it off.
        one = run(); one.tricks.start('steal'); one.go(2); expect(one.tricks.holds).toBe(true); one.go(CARRY); expect(one.said).toEqual(['take', 'bolt', 'drop']);
        one = run(); one.tricks.start('steal'); one.go(2); one.tricks.stop(); expect(one.said).toEqual(['take', 'drop']);
        one = run({ grip: () => null }); expect(one.tricks.start('steal')).toBe(false);
        one = run({ free: false }); one.go(WAITS * 3); expect(one.tricks.name).toBe('');
        expect(new Set(TURNS)).toEqual(new Set(['peek', 'ride', 'rob', 'steal', 'boo']));
    });

    it('gives the button back, and says what became of the window', async () => {
        const { makeLoot } = await import('../js/void/rogue.js'), { makeSystem } = await import('../js/void/system.js');
        const button = document.createElement('button'); button.getBoundingClientRect = () => ({ left: 1200, top: 820, width: 140, height: 42 });
        const loot = makeLoot(button); loot.take(); expect(loot.home()).toBe(null);
        for (let i = 0; i < 120; i++) { loot.update(1 / 60, [5000, 300], 1440); const [x] = button.style.transform.match(/-?[\d.]+/g).map(Number); expect(1270 + x + 70).toBeLessThanOrEqual(1440); }
        loot.drop(); for (let i = 0; i < 240; i++) loot.update(1 / 60, null, 1440);
        expect(loot.state).toBe('home'); expect(button.style.transform).toBe('');
        const holder = document.createElement('div'), system = makeSystem(holder); system.next(); expect(system.eat(10, 10)).toBe(true); expect(system.open).toBe(0); expect(system.eat(10, 10)).toBe(false);
        system.next(); expect(holder.querySelector('.window:not(.is-gone) p').textContent).toBe('Rogue ate the last one.');
    });

    it('still goes in when he is touched: the flames come together first', () => {
        const scene = read('js/void/scene.js');
        expect(scene).toContain("if (one === 'rogue') return scatter();");
        expect(scene).toMatch(/going = 0; visit\(PLACES\[0\]\.id\)/);
        expect(scene).toContain('if (reduce) return visit(PLACES[0].id);');
        // Nobody loses the button from under a hand, and not while the page films itself.
        expect(read('js/void/index.js')).toContain("follow.matches(':hover, :focus')");
        expect(scene).toContain('!held.on && !tricks.name && !flames.on');
    });

    it('has a Rogue the others have to live with: he rides the bots, scares the ninja, and pays for it', async () => {
        const { makeTricks, RIDE } = await import('../js/void/rogue.js');
        const run = (over) => { const said = [], tricks = makeTricks({ things: () => [], food: () => null, grip: () => null, on: (what) => said.push(what), chance: () => 0, ...over }); let me = [0, 0]; return { said, tricks, go(time) { let want = null; for (let t = 0; t < time; t += 1 / 60) { want = tricks.update(1 / 60, { me, free: false }); if (want) me = [me[0] + (want.x - me[0]) * .2, me[1] + (want.y - me[1]) * .2]; } return want; } }; };
        let one = run({ bot: () => ({ x: .4, y: -.2, z: -4 }) }); one.tricks.start('ride'); one.go(1); expect(one.said).toEqual(['ride']); expect(one.tricks.rides).toBe(0);
        one.go(RIDE); expect(one.said).toEqual(['ride', 'off', 'bolt']); expect(one.tricks.rides).toBe(null);
        let here = true; one = run({ ninja: () => (here ? { x: .5, y: .3, z: -5 } : null) });
        expect(one.tricks.start('boo')).toBe(true); const sneaks = one.go(1); expect(sneaks.z).toBeLessThan(-5); expect(one.tricks.cut()).toBe(false);
        one.go(1.5); expect(one.said).toEqual(['boo']); here = false; one.go(1.6); expect(one.said).toEqual(['boo']); here = true; one.go(.1); expect(one.said).toEqual(['boo', 'strike']);
        expect(one.tricks.cut()).toBe(true); expect(one.tricks.name).toBe(''); expect(run({}).tricks.start('boo')).toBe(false);
    });

    it('has ways for Rogue that do not repeat, and all of them stay near the page', async () => {
        const { makeWander, KINDS, GAP } = await import('../js/void/wander.js'), { distance } = await import('../js/void/pi.js');
        let n = 7; const dice = () => (n = n * 16807 % 2147483647) / 2147483647, one = makeWander({ chance: dice }), seen = []; let was = '';
        for (let i = 0; i < 60 * 400; i++) { const at = one.update(1 / 60); if (one.kind !== was) { expect(seen.slice(-2)).not.toContain(one.kind); seen.push(was = one.kind); } if (!at.pi) { expect(Math.abs(at.x)).toBeLessThan(.85); expect(Math.abs(at.y)).toBeLessThan(.85); expect(at.z).toBeLessThan(7.5); } }
        expect(new Set(seen)).toEqual(new Set(KINDS)); expect(KINDS.length).toBeGreaterThan(5);
        // The gap is a gap.
        expect(distance(...GAP)).toBeGreaterThan(.011);
    });

    it('is solid: whoever comes near the pi is put beside it, by its own shape', async () => {
        // Enough of a vector for it: the sign stands at the middle and is not turned.
        class V { constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); } set(x, y, z) { Object.assign(this, { x, y, z }); return this; } copy(o) { return this.set(o.x, o.y, o.z); } divideScalar(k) { return this.set(this.x / k, this.y / k, this.z / k); } multiplyScalar(k) { return this.divideScalar(1 / k); } applyMatrix4() { return this; } transformDirection() { return this; } setFromMatrixPosition() { return this.set(0, 0, 0); } addScaledVector(o, k) { return this.set(this.x + o.x * k, this.y + o.y * k, this.z + o.z * k); } distanceTo(o) { return Math.hypot(this.x - o.x, this.y - o.y, this.z - o.z); } }
        class M { copy() { return this; } invert() { return this; } getMaxScaleOnAxis() { return 1; } }
        const T = { Vector3: V, Matrix4: M }, { makeSolids } = await import('../js/void/solid.js'), { distance } = await import('../js/void/pi.js'), object = { matrixWorld: new M() };
        const taps = { value: [0, 1, 2].map(() => ({ at: new T.Vector3(), age: 9, hard: 0 })) }, one = { object, size: 52, deep: .0115, stone: { uniforms: { taps } } }, solids = makeSolids(T, [one]);
        let hits = 0; for (let i = 0; i < 400; i++) {
            const p = new T.Vector3((i * .618 % 1 - .5) * .11, (i * .414 % 1 - .5) * .1, (i * .732 % 1 - .5) * .03).multiplyScalar(52).applyMatrix4(object.matrixWorld), before = solids.from(one, p);
            if (solids.clear(p, .5)) { hits++; expect(before).toBeLessThan(.5); expect(solids.from(one, p)).toBeGreaterThan(.3); } else expect(before).toBeGreaterThan(.498);
            expect(solids.inside(p)).toBe(null);
        }
        expect(hits).toBeGreaterThan(100); expect(distance(0, .035)).toBeLessThan(0);
        expect(solids.clear(new T.Vector3(40, 0, 0), .5)).toBe(null);
        solids.touch(one, new T.Vector3(1, 1, 1)); expect(taps.value.filter(({ age }) => age === 0).length).toBe(1); solids.update(.5); expect(Math.min(...taps.value.map(({ age }) => age))).toBe(.5);
    });

    it('opens PiKnight’s desk: who is here, a map, pi as it is counted, and one window nobody gets to read', async () => {
        const { makeDesk, SHUTS, HUNGRY, ENOUGH } = await import('../js/void/desk.js'), holder = document.createElement('div'); let shut = 0, doing = 'Running';
        const desk = makeDesk(holder, { shuts: () => shut++ }), feed = { who: () => [['James', 'Hands in pockets'], ['Shadow 1', doing]], where: () => ({ dots: [], wide: 11, sign: 3 }) }, go = (time) => { for (let t = 0; t < time; t += 1 / 60) desk.update(1 / 60, feed); }, texts = () => [...holder.querySelectorAll('.pane:not(.is-gone)')].map((one) => one.textContent).join(' ');
        desk.update(1, feed); expect(desk.open).toBe(0);
        desk.show(); go(.5); expect(desk.open).toBe(4); expect(texts()).toContain('Why everyone is here'); go(SHUTS); expect(shut).toBe(1); expect(desk.open).toBe(3); expect(texts()).not.toContain('Why everyone is here');
        doing = 'Jumping'; go(.4); expect(texts()).toContain('Jumping');
        expect(desk.box()).toBe(null); go(HUNGRY); expect(desk.box()).not.toBe(null);
        expect('1415926535897932384626433832795028841971').toContain(desk.found.slice(0, 40)); expect(desk.found.length).toBeGreaterThan(40); expect(ENOUGH).toBe(3141);
        expect(desk.eat(1, 1)).toBe(true); expect(desk.open).toBe(2); holder.querySelector('.pane:not(.is-gone) .shut').click(); expect(desk.open).toBe(1); desk.clear(); expect(desk.open).toBe(0);
        // What it says is asked of the void, and it is open for him alone.
        expect(read('js/void/scene.js')).toContain("if (one.kind === 'knight') return reduce ? pick('knight') : service();");
        expect(read('js/void/scene.js')).not.toContain('Maintenance');
    });

    it('keeps a shadow bot out of the stone after his jump, not before it', () => {
        const code = read('js/void/runners.js'), jump = code.indexOf('run.h * size'), kept = code.indexOf('if (clear(chest, .6 * size))');
        expect(jump).toBeGreaterThan(0); expect(kept).toBeGreaterThan(jump); expect(code.slice(kept, kept + 120)).toContain('slot.position.add');
    });

    it('lets Rogue take PiKnight’s pi, run with it or swallow it, and always has it given back', async () => {
        const { makeTricks } = await import('../js/void/rogue.js'), said = []; let me = [0, 0];
        const tricks = makeTricks({ things: () => [], food: () => null, grip: () => null, chest: () => ({ x: .2, y: .3, z: 1 }), on: (what) => said.push(what), chance: () => .5 });
        const play = () => { said.length = 0; expect(tricks.start('rob')).toBe(true); for (let i = 0; i < 60 * 14 && tricks.name; i++) { const want = tricks.update(1 / 60, { me, free: false }); if (want) me = [me[0] + (want.x - me[0]) * .12, me[1] + (want.y - me[1]) * .12]; } expect(tricks.name).toBe(''); expect(tricks.robs).toBe(''); return said.join(' '); };
        expect(play()).toBe('rob runs pull caught'); expect(play()).toMatch(/^rob swallow (hic )+cough bolt$/); expect(play()).toBe('rob runs pull caught');
        // Broken off half way: he has not got it any more, so it goes home (scene.js, pinch).
        tricks.start('rob'); tricks.stop(); expect(tricks.robs).toBe('');
        expect(read('js/void/scene.js')).toContain("if (k.state !== 'home' && !tricks.robs)");
        expect(read('js/gate/knight.js')).toContain('gateFront * gateSign');
    });
    it('puts the light out once an hour, in the same second for everybody', async () => {
        const { moment, gloom, TIMES, GRACE } = await import('../js/void/dark.js'), all = Array.from({ length: 2000 }, (_, i) => moment(499000 + i));
        for (const at of all) { expect(at).toBeGreaterThanOrEqual(120); expect(at + GRACE).toBeLessThan(3600); }
        expect(new Set(all).size).toBeGreaterThan(1200); expect(moment(499001)).toBe(moment(499001));
        expect(gloom(-1)).toBe(0); expect(gloom(TIMES.known)).toBe(1); expect(gloom(TIMES.alone)).toBe(1); expect(gloom(TIMES.end)).toBe(0);
        // It fails once before it goes. More than that in a second is not good for everybody's eyes.
        let dips = 0, was = 0; for (let t = 0; t < TIMES.end; t += 1 / 120) { const now = gloom(t); if (now > .6 && was <= .6) dips++; was = now; } expect(dips).toBe(2);
        // Nobody is kept in the dark, and nobody who asked for less motion is put there.
        expect(read('js/void/index.js')).toContain('space.dark.stop()'); expect(read('js/void/scene.js')).toContain('if (reduce || !ready) return;');
    });
});
