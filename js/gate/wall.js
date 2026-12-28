/* The LED wall. His work plays on it, its colour lands on the people in front of it, and the floor mirrors it.
 * The front room and the Work room each hang one; both show the same picture, so opening a piece never cuts away.
 * Cost: one curved plane, one floor plane and one small copy for the reflection. Nothing in the room is drawn twice. */
import { LIGHT } from './wall-light.js';

const FILES = '/assets/gate/work/wall-';
const REEL_FILES = '/assets/system/reel/film-';
/** `still` is the second the picture shows when nothing may move. `focus` is the point that always stays in view when the wall
 *  is wider or taller than the clip, from its lower left corner, and `tall` is that point for the four by three cut where one
 *  needs its own: the star of the Nin logo reaches the upper edge there. `hold` is where a clip goes back to: the logo is
 *  drawn once and then stays. `wide` marks a file that has one shape for every wall. */
export const CLIPS = {
    films: { file: 'films', still: 0, focus: [.5, .60] },
    stier: { file: 'stier', still: 0, focus: [.5, .90] },
    edson: { file: 'edson', still: 0, focus: [.5, .50], work: [.14, .14, .86] },
    cars: { file: 'cars', still: 1.6, focus: [.5, .50] },
    sites: { file: 'sites', still: 0, focus: [.5, .50] },
    'g-fcp': { file: 'fcp', still: 5.6, focus: [.5, .54], work: [.165, .2, .8] },
    'g-wiki': { file: 'nin', still: 1.6, focus: [.5, .60], tall: [.5, 1], low: [2.29, 5.04], hold: 1.4 },
    manyroads: { file: 'roads', still: 2, focus: [.5, .50] },
    'g-bib': { file: 'bib', still: 1, focus: [.5, .50] },
    onelesson: { file: 'onelesson', still: 5.6, focus: [.5, .50] },
    paystub: { file: 'paystub', still: 0, focus: [.5, .50] },
    stagecheck: { file: 'stagecheck', still: 0, focus: [.5, .50] },
    filters: { file: 'filters', still: 15.8, focus: [.5, .50] },
    // The Snapchat filters one by one, for the list on their card. `solo` marks a film that is no piece of its own.
    'video-glow': { file: 'glow', still: 8, focus: [.5, .50], solo: true },
    'video-squatad': { file: 'squatad', still: 19, focus: [.5, .50], solo: true },
    'video-countdown': { file: 'countdown', still: 5, focus: [.5, .50], solo: true },
    'video-saidai': { file: 'saidai', still: 6.4, focus: [.5, .50], solo: true },
    'video-holla': { file: 'holla', still: 2.5, focus: [.5, .50], solo: true },
    // The music videos one by one, for the list on their card. These are the Monitor's files, each with one shape for every wall.
    'video-fire': { file: 'fire', still: 0, focus: [.5, .50], wide: true },
    'video-check': { file: 'check', still: 0, focus: [.5, .50], wide: true },
    'video-dope': { file: 'dope', still: 0, focus: [.5, .50], wide: true },
    'video-nocap': { file: 'nocap', still: 0, focus: [.5, .50], wide: true },
    'video-drill': { file: 'drill', still: 0, focus: [.5, .50], wide: true },
    'video-masicka': { file: 'masicka', still: 0, focus: [.5, .50], wide: true },
};
/** A phone held upright has a wall of four by three, and every film has a cut of that shape ("-s"). On a shorter window the
 *  wall is wide again and shows the wide film. gate/index.html asks for its first film by the same line. */
export const TALL = 10 / 19;
export const tallPhone = (width, height) => width / height <= TALL;
/** How long one film takes to give way to the next, in seconds, and after which share of that it is torn open. */
export const TURN = 1.05, RIP = .30;
const PLACE = ['x', 'y', 'z', 'w', 'h', 'r', 'foot'];
/** The point of a film that stays in view on a cut of this shape. */
export const focusOf = (id, shape, second = 0) => {
    const { tall, focus, low } = CLIPS[id];
    if (shape >= 1.5 || !tall) return focus;
    // Between these two cuts of the film the names of the players stand at its foot, and they are never cropped away.
    return low && second >= low[0] - .02 && second < low[1] - .02 ? [tall[0], 0] : tall;
};
/** The same wall on its way from one place to another, 0 to 1. */
export const between = (from, to, t) => Object.fromEntries(PLACE.map((key) => [key, from[key] + (to[key] - from[key]) * t]));
const readings = Object.fromEntries(Object.entries(LIGHT).map(([id, line]) => [id, Uint8Array.from(line.match(/../g), (pair) => parseInt(pair, 16))]));

/** What a clip throws into the room at a second of its own time: red, green, blue and how bright, each 0 to 1. */
export function lightAt(id, seconds) {
    const line = readings[id];
    if (!line) return [.4, .1, .7, .3];
    const at = (Math.floor(seconds * 10) % (line.length / 4)) * 4;
    return [line[at] / 255, line[at + 1] / 255, line[at + 2] / 255, line[at + 3] / 255];
}

/** Where a ray meets the wall, as a fraction of its width and height. Null when it misses. */
export function wallHit(origin, direction, { x, y, z, w, h, r, foot }) {
    const ox = origin.x - x, oz = origin.z - (z + r);
    const a = direction.x ** 2 + direction.z ** 2, b = ox * direction.x + oz * direction.z, c = ox ** 2 + oz ** 2 - r ** 2;
    const root = b * b - a * c;
    if (root < 0 || !a) return null;
    const t = (-b + Math.sqrt(root)) / a;
    if (t <= 0) return null;
    const px = ox + direction.x * t, pz = oz + direction.z * t;
    if (pz > 0) return null;
    const u = Math.atan2(px, -pz) * r / w + .5, v = (origin.y + direction.y * t - y - foot) / h;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [u, v] : null;
}

const FILMS = `
    uniform sampler2D mapA, mapB;
    uniform vec3 cropA, cropB, workA, workB;
    uniform vec2 size, from;
    uniform float turn, show, idle, near, slant, cut;
    // Which part of a picture fills the wall: crop is what stays in view, and the picture's own shape. At Work nobody stands
    // in front of it, so a picture that leaves room for him comes closer on the way there.
    vec2 cover(vec2 at, vec3 crop, vec3 work) {
        float wide = size.x / size.y / crop.z;
        vec2 whole = crop.xy + (at - crop.xy) * (wide > 1. ? vec2(1., 1. / wide) : vec2(wide, 1.));
        return mix(whole, work.xy + whole * work.z, near);
    }
    vec2 panels() { return vec2(max(4., floor(size.x / size.y * 4. / 2. + .5) * 2.), 4.); }
    float dice(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
    // Straight lines between thrown points. A torn edge has corners, a wave has none.
    float jag(float y, float seed) { float i = floor(y), f = y - i; return mix(dice(i + seed), dice(i + 1. + seed), f); }`;
const RIFT = `
    // The change from one film to the next is a rift. It runs through the picture from the point it was opened at, strains for a
    // moment, and then the old picture is pulled apart like cloth with the new one behind it. All lengths are in wall heights.
    vec3 picture(vec2 at) {
        if (turn >= 1.) return texture2D(mapB, cover(at, cropB, workB)).rgb;
        float wide = size.x / size.y, run = 1. - pow(1. - clamp(turn / .17, 0., 1.), 2.), held = smoothstep(.01, .15, turn), flung = clamp((turn - ${RIP.toFixed(2)}) / .66, 0., 1.);
        flung = pow(flung, 1.7) * (1.35 - .35 * flung);
        vec2 e = vec2(cos(slant), sin(slant)), n = vec2(-e.y, e.x), p = (at - from) * vec2(wide, 1.);
        float again = floor(turn * 13.), shake = (dice(again + cut) - .5) * .020 * held * (1. - flung);
        float s = dot(p, e), half_ = dot(p, n) - (jag(s * 2.3 + 60., cut) - .5) * .20 - (jag(s * 7.1 + 90., cut + 5.) - .5) * .050 - shake;
        float up = sign(half_), side = up * 8.5 + 9.;
        // Pointed at both ends while it strains. Then it opens past every corner.
        float taper = pow(max(0., 1. - abs(s) / max(run * (wide + .7), .001)), .55), gape = .046 * held * taper + (abs(e.y) * wide * .80 + 1.12) * flung * mix(taper, 1., min(1., flung * 1.6));
        float teeth = gape * .55 * (jag(s * 3.3 + 80., cut + side) - .5) + min(gape, .11) * .62 * (jag(s * 15. + 70., cut + side + again) - .5);
        float d = abs(half_) - gape - teeth, fine = .0022;
        if (taper <= 0.) d = max(d, fine);
        // The new film, seen from a little further off until it is all there. It lies in the shadow of the sheet in front of it.
        vec3 color = texture2D(mapB, cover(.5 + (at - .5) * mix(.84, 1., smoothstep(.29, 1., turn)), cropB, workB)).rgb;
        float glow = 1. - flung;
        color *= mix(1., .45 + .55 * smoothstep(0., .10, -d), glow);
        color = mix(color, vec3(.80, .56, 1.), max((1. - smoothstep(.14, .46, turn)) * .80, .90 * exp(d / .020)) * step(d, 0.));
        if (d > -fine) {
            // The old one: each half goes its own way and takes the cracks with it.
            float pull = gape * mix(1., .72, smoothstep(0., 1.1, d));
            vec2 q = p - n * up * pull, back = from + q / vec2(wide, 1.);
            float far = length(p), ring = exp(-pow((far - turn * 7.) / .16, 2.)) * exp(-turn * 6.);
            vec3 old = texture2D(mapA, cover(clamp(back - p / max(far, .001) * ring * .030, .002, .998), cropA, workA)).rgb;
            old *= mix(1., .62, held) * mix(1., .30 + .70 * smoothstep(0., .15, d), held);
            // Hair cracks run on from it into what is still whole.
            float hair = 1.;
            if (d < .62) for (int i = 0; i < 7; i++) {
                float k = float(i), where = (k / 6. - .44) * wide * .96 + (dice(cut + k + 20.) - .5) * .26, hand = mod(k, 2.) < 1. ? 1. : -1., lean = hand * (.70 + .75 * dice(cut + k + 30.));
                vec2 m = vec2(dot(q, e) - where, dot(q, n) - (jag(where * 2.3 + 60., cut) - .5) * .20 - (jag(where * 7.1 + 90., cut + 5.) - .5) * .050), way = vec2(cos(lean), sin(lean));
                float l = dot(m, way), whole = (.20 + .34 * dice(cut + k + 40.)) * smoothstep(0., .12, turn - abs(where) / (wide + .7) * .13);
                float w = m.y * way.x - m.x * way.y - (jag(l * 15. + 60., cut + k * 3.) - .5) * .085 * smoothstep(0., .07, l);
                if (l > -.01 && l < whole) hair = min(hair, abs(w) - .0052 * (1. - l / whole));
            }
            old = mix(old, vec3(.90, .76, 1.), (1. - smoothstep(0., .0022, hair)) * held * .92);
            // The sheet has a thickness: its torn edge is dark, with the light of the other side along it.
            old = mix(old, vec3(.024, .014, .036), (1. - smoothstep(.010, .010 + fine, d + .006 * jag(s * 23. + 50., cut + side))) * held);
            old += vec3(.46, .20, .92) * .50 * exp(-max(d, 0.) / .048) * held * glow;
            color = mix(color, old, smoothstep(-fine, fine, d));
        }
        return mix(color, vec3(.97, .92, 1.), (1. - smoothstep(.0016, .0052, abs(d))) * held * min(1., glow * 3. + .35));
    }`;
const FACE = `
    // Where no film plays it is on standby: a quiet violet wash that lifts black clothes off a black room.
    vec3 face(vec2 at) {
        vec2 off = (at - vec2(.36, .10)) * vec2(1.5, 1.05);
        vec3 wash = vec3(.27, .13, .46) * exp(-dot(off, off) * 1.7) + vec3(.030, .022, .048);
        return (show > .002 ? picture(at) * show : vec3(0.)) + wash * idle;
    }`;
/** The film as a shader reads it: `picture(at)` is what is on the wall at a fraction of its width and height. */
export const PICTURE = FILMS + RIFT + FACE;
/** The same for something small that looks at the wall several times over. There one film simply follows the other. */
export const GLIMPSE = `${FILMS}
    vec3 picture(vec2 at) { return (turn > .5 ? texture2D(mapB, cover(at, cropB, workB)) : texture2D(mapA, cover(at, cropA, workA))).rgb; }${FACE}`;

const AV1 = 'video/mp4; codecs="av01.0.05M.08"';
/** The picture itself: which piece is up, its film, and the change from one to the next.
 *  `page` is the film that already plays in the page while the room loads: { id, video }. The room takes over that very
 *  element, so the picture never stops or starts again. */
export function makeReel(T, { reduce = false, changed = () => {}, page = null } = {}) {
    const dark = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    dark.needsUpdate = true;
    const shared = {
        mapA: { value: dark }, mapB: { value: dark }, cropA: { value: new T.Vector3(.5, .5, 16 / 9) }, cropB: { value: new T.Vector3(.5, .5, 16 / 9) },
        workA: { value: new T.Vector3(0, 0, 1) }, workB: { value: new T.Vector3(0, 0, 1) }, near: { value: 0 },
        turn: { value: 1 }, from: { value: new T.Vector2(.5, .5) }, slant: { value: .3 }, cut: { value: 1 }, show: { value: 1 }, idle: { value: 0 },
    };
    const loader = new T.TextureLoader(), stills = new Map(), films = new Map();
    const light = { r: .42, g: .16, b: .72, l: .22 };
    let tall = false, resting = false, up = null, coming = null, queued = null, wanted = null, touch = null, ticket = 0, begun = -1, due = -1, turns = 0, nudged = 0, ending = null;

    const raw = (map) => { map.colorSpace = T.NoColorSpace; map.minFilter = map.magFilter = T.LinearFilter; map.generateMipmaps = false; return map; };
    const name = (id) => `${CLIPS[id].wide ? REEL_FILES : FILES}${CLIPS[id].file}`;
    function picture(id) {
        const url = `${name(id)}${tall && !CLIPS[id].wide ? '-s' : ''}.webp`;
        if (!stills.has(url)) stills.set(url, loader.loadAsync(url).then(raw).catch((error) => { stills.delete(url); throw error; }));
        return stills.get(url);
    }
    // Fetched whole and played from memory, so a host that will not answer a range request still plays on an iPhone.
    function film(id) {
        // AV1 is about a third smaller. A browser that is not sure of it gets the other file.
        ending ??= document.createElement('video').canPlayType(AV1) === 'probably' ? '-av1.mp4' : '.mp4';
        const url = `${name(id)}${tall ? '-s' : ''}${CLIPS[id].wide ? '.mp4' : ending}`;
        if (!films.has(url)) films.set(url, fetch(url).then((res) => { if (!res.ok) throw new Error(`${res.status} for ${url}`); return res.blob(); })
            .then((blob) => URL.createObjectURL(blob)).catch((error) => { films.delete(url); throw error; }));
        return films.get(url);
    }
    const moving = () => !reduce && !navigator.connection?.saveData;
    const loaded = (video) => video.readyState > 1 ? null : new Promise((done, fail) => { video.addEventListener('loadeddata', done, { once: true }); video.addEventListener('error', fail, { once: true }); });
    async function play(id) {
        if (page?.id === id) {
            const { video } = page;
            try {
                await video.play();
                await loaded(video);
                return { id, video, map: raw(new T.VideoTexture(video)) };
            } catch { page = null; }
        }
        const src = await film(id), video = document.createElement('video'), { hold } = CLIPS[id], one = { id, video, map: null, over: false };
        video.muted = video.defaultMuted = video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.loop = !hold;
        video.preload = 'auto';
        if (hold) video.addEventListener('ended', () => { if (one.over) return; video.currentTime = hold; video.play().catch(() => {}); });
        video.src = src;
        await video.play();
        await loaded(video);
        // Which picture of the film is up, to the frame: the crop of some changes on a cut.
        if (CLIPS[one.id]?.low && video.requestVideoFrameCallback) {
            const mark = (_, { mediaTime }) => { one.frame = mediaTime; if (video.src) video.requestVideoFrameCallback(mark); };
            video.requestVideoFrameCallback(mark);
        }
        return Object.assign(one, { map: raw(new T.VideoTexture(video)) });
    }
    /** Its turn is over: it plays to its end and waits there on its last picture. Nobody sees it start again behind the tear. */
    function finish(one) {
        if (!one?.video) return;
        one.over = true;
        one.video.loop = false;
    }
    function drop(one) {
        if (!one?.video) return;
        one.video.pause();
        one.map.dispose();
        // The page's own film is kept for the next time its piece is up, and starts from its first scene then.
        if (one.video === page?.video) { one.video.currentTime = 0; one.video.loop = true; return; }
        one.video.removeAttribute('src');
        one.video.load();
    }
    const crop = ({ id, map, video, frame }, spot = shared.cropB, work = shared.workB) => {
        const { width, height } = video ? { width: video.videoWidth, height: video.videoHeight } : map.image, shape = width / height || 16 / 9;
        spot.value.set(...focusOf(id, shape, frame ?? video?.currentTime ?? CLIPS[id].still), shape);
        // Only the wide cut leaves room for him.
        work.value.set(...(shape > 1.5 && CLIPS[id].work || [0, 0, 1]));
    };
    function bring(next, mine) {
        if (mine !== ticket) { drop(next); return; }
        // A turn that has begun is finished first. The newest piece goes after it.
        if (coming && begun >= 0) { drop(queued); queued = next; return; }
        drop(coming);
        coming = next;
        // Where nothing moves by itself, the page has to be told that there is something new to draw.
        changed();
    }
    /** Put a piece up. `at` is the point on the wall the change starts from, `patience` how long its film may take (ms) before
     *  its still steps in: long for a turn nobody asked for, short for a piece somebody picked. */
    function show(id, at, patience = 2500) {
        if (!CLIPS[id] || id === wanted) return;
        // The page shows the first film by itself, so nothing has to stand in for it.
        const first = !wanted && page?.id !== id, mine = ++ticket;
        wanted = id;
        touch = at ?? null;
        const flat = () => picture(id).then((map) => ({ id, map, video: null }));
        if (!moving()) { flat().then((one) => bring(one, mine)).catch(() => {}); return; }
        // A first picture that nobody shows yet is a still at once.
        let shown = false;
        if (patience < 1000) picture(id).catch(() => {});
        const settle = (one) => { shown = true; bring(one, mine); };
        // Its still is up already: the film picks up from that very picture.
        const follow = async (one) => {
            clearTimeout(wait);
            if (shown) await new Promise((done) => { one.video.addEventListener('seeked', done, { once: true }); one.video.currentTime = CLIPS[id].still; setTimeout(done, 400); });
            settle(one);
        };
        const wait = setTimeout(() => { if (!shown) flat().then((one) => { if (!shown) settle(one); else drop(one); }).catch(() => {}); }, first ? 0 : patience);
        play(id).then(follow, () => { clearTimeout(wait); if (!shown) flat().then(settle).catch(() => {}); });
    }
    const swap = () => {
        drop(up);
        up = coming;
        coming = null;
        if (queued?.id === wanted) coming = queued; else drop(queued);
        queued = null;
        shared.mapA.value = shared.mapB.value;
        shared.cropA.value.copy(shared.cropB.value);
        shared.workA.value.copy(shared.workB.value);
    };
    const seen = () => coming && begun >= 0 ? coming : up;
    return {
        shared, light,
        /** Who opens the wall. `lead(touched)` is asked once when the next film is here and says how many seconds his hand needs
         *  to get there; `aim()` then says where on the wall that is and how the rift lies. Nobody there: it opens by itself. */
        hand: null,
        get id() { return wanted; },
        /** How far the change has come, 0 to 1. One when the wall is at rest. */
        get opening() { return shared.turn.value; },
        /** What is really on the wall: a piece counts from the moment the rift begins. */
        get showing() { return seen()?.id ?? null; },
        get lit() { return !!up || begun >= 0; },
        /** Seconds from asking for the next film until the wall tears: the time his hand needs, when he has one free. */
        get takes() { return moving() ? .08 + (this.hand?.takes ?? 0) : 0; },
        /** How far in that film is, and null while its still stands in for it. */
        get at() { return seen()?.video?.currentTime ?? null; },
        get second() { return this.at ?? 0; },
        /** Whose words belong on the wall, and how far in that film is: the old one's, until the rift is half open. */
        get told() {
            const one = coming && begun >= 0 && shared.turn.value >= .5 ? coming : up;
            return one && { id: one.id, second: one.video?.currentTime ?? 0 };
        },
        show,
        /** Have a film in memory before somebody asks for it. */
        fetch(id) { return CLIPS[id] && moving() ? film(id).then(() => {}, () => {}) : Promise.resolve(); },
        /** Which cut this window needs. Turned on its side, a phone gets the other one. */
        size(isTall) {
            if (tall === isTall) return;
            tall = isTall;
            if (!wanted) return;
            const id = wanted;
            page = wanted = null;
            show(id);
        },
        /** Nobody is looking at a wall: the films stop where they are. A slow machine is no reason to stop them. */
        rest(on) {
            if (resting === on) return;
            resting = on;
            for (const one of [up, coming, queued]) if (one?.video) { if (on) one.video.pause(); else one.video.play().catch(() => {}); }
        },
        update(time, dt) {
            // Nothing was up yet, or it is the same piece, or nothing may move: it is simply there.
            const plain = coming && (!up || up.id === coming.id || reduce);
            if (coming && begun < 0 && due < 0) {
                due = time + (plain ? 0 : this.hand?.lead(!!touch) ?? 0);
                if (!plain) finish(up);
            }
            if (coming && begun < 0 && time >= due) {
                const { from = [.08, .5], slant = turns % 2 ? -.25 : .27 } = plain ? {} : this.hand?.aim() ?? {};
                begun = plain ? -Infinity : time;
                due = -1;
                shared.mapB.value = coming.map;
                crop(coming);
                shared.from.value.set(...(touch ?? from));
                shared.slant.value = slant;
                shared.cut.value = 3 + (turns++ * 7.31) % 97;
                touch = null;
            }
            if (coming && begun !== -1) {
                shared.turn.value = Math.min(1, (time - begun) / TURN);
                if (shared.turn.value >= 1) { swap(); begun = -1; }
            }
            if (up && CLIPS[up.id].low) { crop(up, shared.cropA, shared.workA); if (!coming || begun === -1) crop(up); }
            if (coming && begun !== -1 && CLIPS[coming.id].low) crop(coming);
            const now = coming ?? up;
            // A browser may stop a film on its own, say after a while in the background.
            if (now?.video?.paused && !resting && time - nudged > 1) { nudged = time; now.video.play().catch(() => {}); }
            if (now) {
                const [r, g, b, l] = lightAt(now.id + (tall ? '-s' : ''), now.video ? now.video.currentTime : CLIPS[now.id].still), k = reduce ? 1 : 1 - Math.exp(-dt * 8);
                light.r += (r - light.r) * k; light.g += (g - light.g) * k; light.b += (b - light.b) * k; light.l += (l - light.l) * k;
            }
        },
    };
}

/** One wall in the room. `set` gives it a place; the picture comes from the reel. `soft` is how far it is out of focus, 0 to 1,
 *  and `copy` the small copy of the picture the floor mirrors: a blur read from that costs almost nothing. */
export function makeWall(T, reel, { copy, soft }) {
    // `lit` is how much of the picture's light falls on the floor under it, where that floor is all the ground they stand on.
    const size = { value: new T.Vector2(5, 2.8) }, bend = { value: 7.5 }, foot = { value: .1 }, lit = { value: 0 };
    const material = new T.ShaderMaterial({
        uniforms: { ...reel.shared, size, bend, foot, copy, soft, lit },
        vertexShader: `
            uniform vec2 size; uniform float bend, foot; varying vec2 spot;
            void main() {
                float a = position.x * size.x / bend, up = position.y * (size.y + foot);
                spot = vec2(position.x + .5, (up - foot) / size.y);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * bend, up, bend - cos(a) * bend, 1.);
            }`,
        fragmentShader: `${PICTURE}
            uniform sampler2D copy; uniform float soft, lit, foot;
            varying vec2 spot;
            // The way a camera holds the person in front of a screen: every point becomes a disc, and the bright ones win. All the
            // way out nothing of the picture is left but its light: a stage cloth lit from the floor, darker the higher it goes.
            vec3 away(vec2 at) {
                vec3 sum = vec3(0.);
                float all = 0., cloth = smoothstep(.40, .80, soft);
                for (int i = 0; i < 28; i++) {
                    float far = sqrt((float(i) + .5) / 28.) * (soft * .042 + cloth * .20), round_ = float(i) * 2.39996;
                    vec3 one = textureLod(copy, clamp(at + vec2(cos(round_), sin(round_) * size.x / size.y) * far, .003, .997), .6 + 1.2 * soft + 2.2 * cloth).rgb;
                    float w = 1. + 3. * dot(one, one);
                    sum += one * w;
                    all += w;
                }
                float low = 1. - smoothstep(-.05, 1.05, at.y), side = 1. - .42 * smoothstep(.10, .62, abs(at.x - .5));
                return sum / all * mix(1., (.10 + .74 * low * low) * side, cloth);
            }
            void main() {
                if (spot.y < 0.) {
                    vec3 ground = vec3(.020, .016, .027);
                    if (lit > 0.) {
                        float down = -spot.y * size.y / max(foot, .01), wide = 1. - .55 * smoothstep(.2, .62, abs(spot.x - .5));
                        vec3 light = vec3(0.);
                        for (int i = -2; i <= 2; i++) light += textureLod(copy, vec2(clamp(spot.x + float(i) * .05, .01, .99), clamp(.06 + down * .6, .01, .99)), 4.2).rgb * .2;
                        ground += light * lit * wide * mix(.04, .30, smoothstep(.1, 1., down));
                    }
                    gl_FragColor = vec4(ground, 1.);
                    return;
                }
                vec2 grid = spot * panels(), edge = min(fract(grid), 1. - fract(grid)) / fwidth(grid);
                float seam = 1. - smoothstep(.2, 1.3, min(edge.x, edge.y));
                // The panels show when the wall is resting. Over a film there is no line.
                vec3 color = face(spot);
                if (soft > .002) color = mix(color, away(spot), smoothstep(0., .35, soft));
                gl_FragColor = vec4(color * (1. - .34 * seam * min(1., idle)), 1.);
            }`,
    });
    const plane = new T.PlaneGeometry(1, 1, 48, 1);
    plane.translate(0, .5, 0);
    const mesh = new T.Mesh(plane, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = -6;
    const at = { x: 0, y: 0, z: 0, w: 5, h: 2.8, r: 7.5, foot: .1 };
    return {
        mesh, at, lit,
        set(place) {
            Object.assign(at, place);
            size.value.set(at.w, at.h); bend.value = at.r; foot.value = at.foot;
            mesh.position.set(at.x, at.y, at.z);
        },
        hit(ray) { return mesh.visible ? wallHit(ray.origin, ray.direction, at) : null; },
        /** Where a point of the picture is in the room. */
        point(u, v, to) {
            const a = (u - .5) * at.w / at.r;
            return to.set(at.x + Math.sin(a) * at.r, at.y + at.foot + v * at.h, at.z + at.r - Math.cos(a) * at.r);
        },
    };
}

const PEOPLE = 16;
/** The stage floor. It follows each line of sight down, back up and onto the wall, so it mirrors the picture without
 *  drawing the room a second time. The people on it are told to it as upright shapes. */
export function makeFloor(T, reel) {
    const target = new T.WebGLRenderTarget(256, 144, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    const size = { value: new T.Vector2(5, 2.8) };
    const flat = new T.Scene(), lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
        depthTest: false, depthWrite: false, uniforms: { ...reel.shared, size },
        vertexShader: 'varying vec2 spot; void main() { spot = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `${PICTURE} varying vec2 spot; void main() { gl_FragColor = vec4(face(spot), 1.); }`,
    }));
    sheet.frustumCulled = false;
    flat.add(sheet);
    const uniforms = {
        copy: { value: target.texture }, size, wall: { value: new T.Vector4() }, ground: { value: -1 }, power: { value: 0 }, wide: { value: 6 }, gray: { value: 0 },
        depth: { value: new T.Vector2(-2.6, 2.6) }, reach: { value: 1 },
        people: { value: Array.from({ length: PEOPLE }, () => new T.Vector4(0, 0, 0, 0)) }, tones: { value: Array.from({ length: PEOPLE }, () => new T.Vector4()) }, from: { value: new Float32Array(PEOPLE) },
    };
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms,
        vertexShader: 'varying vec3 here; void main() { vec4 w = modelMatrix * vec4(position, 1.); here = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `
            uniform sampler2D copy; uniform vec4 wall, people[${PEOPLE}], tones[${PEOPLE}]; uniform vec2 size, depth; uniform float from[${PEOPLE}]; uniform float ground, power, wide, gray, reach;
            varying vec3 here;
            float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
            void main() {
                vec3 way = normalize(here - cameraPosition);
                way.y = -way.y;
                vec2 off = here.xz - vec2(wall.x, wall.y + wall.z);
                float a = dot(way.xz, way.xz), b = dot(off, way.xz), c = dot(off, off) - wall.z * wall.z;
                float far = (-b + sqrt(max(b * b - a * c, 0.))) / a;
                vec3 hit = here + way * far;
                float u = atan(hit.x - wall.x, wall.y + wall.z - hit.z) * wall.z / size.x + .5;
                float v = (hit.y - ground - wall.w) / size.y;
                // Further from the wall the mirror goes soft, mostly up and down, like a polished stage.
                float t = clamp((here.z - depth.x) / (depth.y - depth.x), 0., 1.), soft = .03 + .30 * t, shake = grain(gl_FragCoord.xy) - .5;
                vec3 color = vec3(0.);
                float all = 0.;
                for (int i = -4; i <= 4; i++) {
                    float k = (float(i) + shake) / 4., w = exp(-k * k * 2.2), y = v + k * soft;
                    float on = smoothstep(-.03, .03, y) * (1. - smoothstep(.97, 1.03, y));
                    color += textureLod(copy, vec2(clamp(u, .004, .996), clamp(y, .004, .996)), 1. + 2.6 * t).rgb * w * on;
                    all += w;
                }
                float blur = .012 + .05 * t;
                color *= smoothstep(-blur, blur, u) * (1. - smoothstep(1. - blur, 1. + blur, u)) / all;
                for (int i = 0; i < ${PEOPLE}; i++) {
                    vec4 who = people[i];
                    if (who.z <= 0. || here.z < who.y) continue;
                    float reach = (who.y - here.z) / min(way.z, -.001);
                    vec3 body = here + way * reach;
                    float edge = .014 + .09 * reach, tall = body.y - ground, haze = .02 + .20 * reach, side = abs(body.x - who.x) / who.z;
                    float in_ = (1. - smoothstep(who.z - edge, who.z + edge, abs(body.x - who.x))) * (1. - smoothstep(who.w - haze, who.w + haze, tall)) * smoothstep(from[i] - haze, from[i] + haze, tall + .001)
                        // Where it stands it begins round and soft, never with a straight edge.
                        * smoothstep(0., .8, (here.z - who.y) / who.z - .5 * side * side);
                    color = mix(color, tones[i].rgb, in_ * tones[i].a);
                }
                float fade = (1. - smoothstep(.30 * reach, reach, t)) * (1. - smoothstep(wide * .55, wide, abs(here.x - wall.x)));
                float strong = pow(max(power * fade, 0.), .4545);
                gl_FragColor = mix(vec4(color * strong, 1.), vec4(color, .62 * strong), gray);
            }`,
    }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = -7;
    mesh.frustumCulled = false;
    return {
        mesh, uniforms,
        /** Lay it in front of a wall. */
        under({ x, y, z, w, h, r, foot }, scale = 1, reach = 1) {
            uniforms.reach.value = reach;
            size.value.set(w, h);
            uniforms.wall.value.set(x, z, r, foot);
            uniforms.ground.value = y;
            uniforms.wide.value = Math.max(6 * scale, w * .9);
            uniforms.depth.value.set(z - .25 * scale, z + 4.95 * scale);
            mesh.position.set(x, y, z + 2.55 * scale);
            mesh.scale.set(18 * scale, 7.6 * scale, 1);
        },
        /** Who stands on it: [x, z, half width, height, red, green, blue, how solid, from which height]. */
        people(list) {
            for (let i = 0; i < PEOPLE; i++) {
                const one = list[i];
                uniforms.people.value[i].set(...(one ? one.slice(0, 4) : [0, 0, 0, 0]));
                if (one) uniforms.tones.value[i].set(...one.slice(4, 8));
                uniforms.from.value[i] = one?.[8] ?? -1;
            }
        },
        /** `anyway`: the wall is out of focus and needs the copy, mirror or not. */
        mirror(renderer, anyway = false) {
            if (!mesh.visible && !anyway) return;
            const was = renderer.getRenderTarget();
            renderer.setRenderTarget(target);
            renderer.render(flat, lens);
            renderer.setRenderTarget(was);
        },
    };
}
