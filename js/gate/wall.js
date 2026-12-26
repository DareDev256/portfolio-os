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
    stier: { file: 'stier', still: 0, focus: [.5, .50] },
    edson: { file: 'edson', still: 0, focus: [.5, .50], work: [.14, .14, .86] },
    sites: { file: 'sites', still: 0, focus: [.5, .50] },
    'g-fcp': { file: 'fcp', still: 7.5, focus: [.5, .54], work: [.165, .2, .8] },
    'g-wiki': { file: 'nin', still: 1.6, focus: [.5, .60], tall: [.5, 1], hold: 1.4 },
    manyroads: { file: 'roads', still: 2, focus: [.5, .50] },
    'g-bib': { file: 'bib', still: 1, focus: [.5, .50] },
    onelesson: { file: 'onelesson', still: 5.6, focus: [.5, .50] },
    paystub: { file: 'paystub', still: 0, focus: [.5, .50] },
    stagecheck: { file: 'stagecheck', still: 0, focus: [.5, .50] },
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
export const TURN = .92;
const PLACE = ['x', 'y', 'z', 'w', 'h', 'r', 'foot'];
/** The point of a film that stays in view on a cut of this shape. */
export const focusOf = (id, shape) => (shape < 1.5 && CLIPS[id].tall) || CLIPS[id].focus;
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

/** The film as a shader reads it: `picture(at)` is what is on the wall at a fraction of its width and height. */
export const PICTURE = `
    uniform sampler2D mapA, mapB;
    uniform vec3 cropA, cropB, workA, workB;
    uniform vec2 size, from;
    uniform float turn, show, idle, near;
    // Which part of a picture fills the wall: crop is what stays in view, and the picture's own shape. At Work nobody stands
    // in front of it, so a picture that leaves room for him comes closer on the way there.
    vec2 cover(vec2 at, vec3 crop, vec3 work) {
        float wide = size.x / size.y / crop.z;
        vec2 whole = crop.xy + (at - crop.xy) * (wide > 1. ? vec2(1., 1. / wide) : vec2(wide, 1.));
        return mix(whole, work.xy + whole * work.z, near);
    }
    vec2 panels() { return vec2(max(4., floor(size.x / size.y * 4. / 2. + .5) * 2.), 4.); }
    // Every panel turns on its own axis, the nearest to the touch first.
    vec3 picture(vec2 at) {
        if (turn >= 1.) return texture2D(mapB, cover(at, cropB, workB)).rgb;
        vec2 grid = panels(), cell = floor(at * grid), inside = fract(at * grid);
        vec2 way = ((cell + .5) / grid - from) * vec2(size.x / size.y, 1.);
        float wait = clamp(length(way) / 2.1, 0., 1.) * .66;
        float t = smoothstep(0., 1., clamp((turn - wait) / .34, 0., 1.));
        float face = cos(t * 3.14159);
        float across = (inside.x - .5) / max(abs(face), .02) + .5;
        if (across < 0. || across > 1.) return vec3(0.);
        vec2 spot = (cell + vec2(across, inside.y)) / grid;
        vec3 color = face > 0. ? texture2D(mapA, cover(spot, cropA, workA)).rgb : texture2D(mapB, cover(spot, cropB, workB)).rgb;
        return color * (.30 + .70 * abs(face));
    }
    // Where no film plays it is on standby: a quiet violet wash that lifts black clothes off a black room.
    vec3 face(vec2 at) {
        vec2 off = (at - vec2(.36, .10)) * vec2(1.5, 1.05);
        vec3 wash = vec3(.27, .13, .46) * exp(-dot(off, off) * 1.7) + vec3(.030, .022, .048);
        return (show > .002 ? picture(at) * show : vec3(0.)) + wash * idle;
    }`;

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
        turn: { value: 1 }, from: { value: new T.Vector2(.5, .5) }, show: { value: 1 }, idle: { value: 0 },
    };
    const loader = new T.TextureLoader(), stills = new Map(), films = new Map();
    const light = { r: .42, g: .16, b: .72, l: .22 };
    let tall = false, resting = false, up = null, coming = null, queued = null, wanted = null, touch = null, ticket = 0, begun = -1, nudged = 0, ending = null;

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
        const src = await film(id), video = document.createElement('video'), { hold } = CLIPS[id];
        video.muted = video.defaultMuted = video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.loop = !hold;
        video.preload = 'auto';
        if (hold) video.addEventListener('ended', () => { video.currentTime = hold; video.play().catch(() => {}); });
        video.src = src;
        await video.play();
        await loaded(video);
        return { id, video, map: raw(new T.VideoTexture(video)) };
    }
    function drop(one) {
        if (!one?.video) return;
        one.video.pause();
        one.map.dispose();
        // The page's own film is kept for the next time its piece is up.
        if (one.video === page?.video) return;
        one.video.removeAttribute('src');
        one.video.load();
    }
    const crop = ({ id, map, video }) => {
        const { width, height } = video ? { width: video.videoWidth, height: video.videoHeight } : map.image, shape = width / height || 16 / 9;
        shared.cropB.value.set(...focusOf(id, shape), shape);
        // Only the wide cut leaves room for him.
        shared.workB.value.set(...(shape > 1.5 && CLIPS[id].work || [0, 0, 1]));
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
        get id() { return wanted; },
        /** What is really on the wall: a piece counts from the moment its panels start to turn. */
        get showing() { return seen()?.id ?? null; },
        get lit() { return !!up || begun >= 0; },
        /** How far in that film is. */
        get second() { return seen()?.video?.currentTime ?? 0; },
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
            if (coming && begun < 0) {
                begun = time;
                shared.mapB.value = coming.map;
                crop(coming);
                shared.from.value.set(...(touch ?? [.08, .5]));
                touch = null;
                // Nothing was up yet, or it is the same piece, or nothing may move: it is simply there.
                if (!up || up.id === coming.id || reduce) begun = -Infinity;
            }
            if (coming) {
                shared.turn.value = Math.min(1, (time - begun) / TURN);
                if (shared.turn.value >= 1) { swap(); begun = -1; }
            }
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
    const size = { value: new T.Vector2(5, 2.8) }, bend = { value: 7.5 }, foot = { value: .1 };
    const material = new T.ShaderMaterial({
        uniforms: { ...reel.shared, size, bend, foot, copy, soft },
        vertexShader: `
            uniform vec2 size; uniform float bend, foot; varying vec2 spot;
            void main() {
                float a = position.x * size.x / bend, up = position.y * (size.y + foot);
                spot = vec2(position.x + .5, (up - foot) / size.y);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * bend, up, bend - cos(a) * bend, 1.);
            }`,
        fragmentShader: `${PICTURE}
            uniform sampler2D copy; uniform float soft;
            varying vec2 spot;
            // The way a camera holds the person in front of a screen: every point becomes a disc, and the bright ones win.
            vec3 away(vec2 at) {
                vec3 sum = vec3(0.);
                float all = 0.;
                for (int i = 0; i < 28; i++) {
                    float far = sqrt((float(i) + .5) / 28.) * soft * .042, round_ = float(i) * 2.39996;
                    vec3 one = textureLod(copy, clamp(at + vec2(cos(round_), sin(round_) * size.x / size.y) * far, .003, .997), .6 + 1.2 * soft).rgb;
                    float w = 1. + 3. * dot(one, one);
                    sum += one * w;
                    all += w;
                }
                return sum / all;
            }
            void main() {
                if (spot.y < 0.) { gl_FragColor = vec4(.020, .016, .027, 1.); return; }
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
        mesh, at,
        set(place) {
            Object.assign(at, place);
            size.value.set(at.w, at.h); bend.value = at.r; foot.value = at.foot;
            mesh.position.set(at.x, at.y, at.z);
        },
        hit(ray) { return mesh.visible ? wallHit(ray.origin, ray.direction, at) : null; },
    };
}

const PEOPLE = 14;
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
