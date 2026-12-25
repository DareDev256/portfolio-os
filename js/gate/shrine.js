// The Nin corner of the Work room. The gold plaque goes up in smoke, the game's star spins in, and Rogue
// stands in front of it in his real body: hat, glasses, ragged cloak, the closed fan on his back. He leaves the way a ninja
// leaves: a puff of smoke, and a log where he stood. Tap him and he swaps places with it.
//
// Everything is one unit tall and stands on y = 0; scene.js puts it where the plaque hangs.
const FALL = .30, LAND = .56, LOG_LIFE = .92, PUFFS = 26;

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const smooth = (value, from, to) => { const u = clamp01((value - from) / (to - from)); return u * u * (3 - 2 * u); };

/** What stands there at a moment, so the timing can be read and tested without a graphics card. The stone
 *  goes down with the star, before the next picture is hung: it never stands in front of someone else's poster. */
export function beat(phase, age) {
    if (phase === 'away') return { rogue: 0, star: 0, log: 0, stone: 0, plaque: 1, drop: 0 };
    if (phase === 'arrive') return {
        rogue: age < FALL ? 0 : 1, star: smooth(age, .06, .62), log: 0, stone: smooth(age, 0, .24), plaque: age < .07 ? 1 : 0,
        drop: age < FALL ? 1 : (1 - clamp01((age - FALL) / (LAND - FALL))) ** 2,
    };
    // Leaving, or swapping places: smoke first, then the log, then whatever comes next.
    const log = age < .05 ? 0 : 1 - smooth(age, LOG_LIFE - .16, LOG_LIFE);
    if (phase === 'swap') return { rogue: 0, star: 1, log: age < .05 ? 0 : 1, stone: 1, plaque: 0, drop: 0 };
    return { rogue: age < .05 ? 1 : 0, star: 1 - smooth(age, .30, LOG_LIFE - .1), log, stone: 1 - smooth(age, LOG_LIFE - .26, LOG_LIFE), plaque: age > LOG_LIFE ? 1 : 0, drop: 0 };
}

const canvasTexture = (T, w, h, paint) => {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    paint(canvas.getContext('2d'), w, h);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return map;
};

/* The star from the game's logo: four steel arms with a ridge down each one, a round bite between
 * them and a hollow hub. Flat facets, so each side catches the light by itself as it turns. */
function starGeometry(T) {
    const out = [], tone = [], hub = .27, high = .115, bite = .085, notch = .43;
    const at = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2;
        for (const side of [1, -1]) {
            const edge = a + side * Math.PI / 4, centre = at(notch, edge, 0);
            const arc = Array.from({ length: 6 }, (_, i) => {
                // From the arm's cutting edge, round the bite, to the hub side of it.
                const turn = edge - side * (.42 + i / 5 * 2.72);
                return [centre[0] + Math.cos(turn) * bite, centre[1] + Math.sin(turn) * bite, i / 5 * high * .42];
            });
            for (const face of [1, -1]) {
                const fan = [at(hub, a, high), at(1.02, a, 0), ...arc, at(hub, edge, high * .62)].map(([x, y, z]) => [x, y, z * face]);
                for (let i = 1; i < fan.length - 1; i++) {
                    const tri = [fan[0], fan[i], fan[i + 1]];
                    out.push(...(side * face > 0 ? tri : [tri[0], tri[2], tri[1]]).flat());
                    // One bright side and one grey side to every arm, as it is painted in the logo.
                    const shade = side > 0 ? 1 : .36;
                    for (let n = 0; n < 9; n++) tone.push(shade);
                }
            }
        }
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(out, 3));
    shape.setAttribute('color', new T.Float32BufferAttribute(tone, 3));
    shape.computeVertexNormals();
    return shape;
}

/* The painted ring behind the star: red at the sides, yellow at the top and bottom, thin brush lines. */
const ringPaint = (ctx, w, h) => {
    const run = ctx.createLinearGradient(0, 0, w, 0);
    for (const [stop, color] of [[0, '#ff4a12'], [.12, '#ff7a1c'], [.25, '#ffc93a'], [.40, '#ff8a20'], [.5, '#ff4a12'], [.63, '#ff8d22'], [.75, '#ffc93a'], [.88, '#ff7a1c'], [1, '#ff4a12']]) run.addColorStop(stop, color);
    ctx.fillStyle = run;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#7a2c0a66';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) ctx.lineTo(x, h * (.14 + i * .17) + Math.sin(x * .019 + i * 2.1) * h * .05);
        ctx.stroke();
    }
};

const barkPaint = (ctx, w, h) => {
    ctx.fillStyle = '#7a4a26';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
        const x = (i * 37 + i * i * 5) % w, top = (i * 53) % h, tall = 24 + (i * 29) % 90;
        ctx.fillStyle = i % 3 ? '#4d2b14' : '#a06a3a';
        ctx.fillRect(x, top, 2 + i % 3, tall);
    }
};
const woodPaint = (ctx, w, h) => {
    ctx.fillStyle = '#e2b67a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#a8713b';
    ctx.lineWidth = 3;
    for (let r = 8; r < w * .5; r += 11) { ctx.beginPath(); ctx.arc(w / 2 + r * .05, h / 2, r, 0, Math.PI * 2); ctx.stroke(); }
};

const SMOKE_VERTEX = `
    attribute vec3 puff;
    varying vec2 vP; varying vec3 vPuff;
    void main() {
        vP = position.xy; vPuff = puff;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        mv.xy += position.xy * puff.z * length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * mv;
    }`;
const SMOKE_FRAGMENT = `
    uniform float uGray;
    varying vec2 vP; varying vec3 vPuff;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
        float n = noise(vP * 2.3 + vPuff.y * 31.) * .62 + noise(vP * 5.1 + vPuff.y * 17.) * .38;
        // Drawn smoke: a hard edge that eats itself away as it ages, light on top, violet underneath.
        float body = 1. - length(vP) - (1. - n) * .36;
        float cut = smoothstep(.0, .05, body - vPuff.x * vPuff.x * .82);
        if (cut < .01) discard;
        float lit = smoothstep(-.30, .42, vP.y - vP.x * .5 + (n - .5) * .9);
        vec3 col = mix(vec3(.47, .38, .66), vec3(.95, .92, 1.), lit);
        gl_FragColor = vec4(mix(col, col * .92, uGray), cut);
    }`;

/** The low stone everything on this wall stands on, with one thin line of the logo's orange let into its edge. */
export function makeStone(T, models, parent) {
    const base = new T.Group();
    parent.add(base);
    const stone = new T.Mesh(new T.CylinderGeometry(.33, .37, .10, 40), new T.MeshStandardMaterial({ color: '#3a3346' }));
    stone.position.y = .05;
    base.add(stone);
    models.style(stone, { width: .008, rim: .42, emission: .10 });
    const lip = new T.Mesh(new T.RingGeometry(.292, .306, 48), new T.MeshBasicMaterial({ color: '#ff8a20' }));
    lip.rotation.x = -Math.PI / 2;
    lip.position.y = .1015;
    base.add(lip);
    return { base, setTheme(gray) { lip.material.color.set(gray ? '#c65a10' : '#ff8a20'); } };
}

export async function makeShrine(T, models, { reduce = false } = {}) {
    const root = new T.Group();
    root.visible = false;
    const steel = new T.MeshStandardMaterial({ color: '#f3f3f6', metalness: .12, roughness: .40, flatShading: true, vertexColors: true });
    const mesh = (geometry, material, parent = root) => { const made = new T.Mesh(geometry, material); parent.add(made); return made; };
    const stone = makeStone(T, models, root);

    // The star leans the way it leans in the logo: one arm out over the ring, the opposite one behind it.
    const star = new T.Group(), blade = new T.Group();
    star.position.set(0, .66, -.20);
    root.add(star);
    const ring = mesh(new T.TorusGeometry(.40, .048, 10, 72), new T.MeshStandardMaterial({ map: canvasTexture(T, 1024, 64, ringPaint) }), star);
    ring.scale.z = .42;
    models.style(ring, { width: .012, rim: 0, emission: .62 });
    // Two brush flicks where the painter lifted the brush.
    for (const [turn, x, y] of [[2.62, -.20, .47], [-.52, .16, -.47]]) {
        const flick = mesh(new T.ConeGeometry(.030, .24, 4), new T.MeshBasicMaterial({ color: '#ffc93a' }), star);
        flick.position.set(x, y, 0);
        flick.rotation.z = turn - Math.PI / 2;
        flick.scale.z = .4;
    }
    star.add(blade);
    blade.scale.setScalar(.50);
    blade.rotation.set(-.34, .42, 0);
    const wheel = new T.Group();
    blade.add(wheel);
    const shape = starGeometry(T);
    mesh(shape, steel, wheel);
    // The logo's black outline: the same star, a little larger, just behind.
    const edge = mesh(shape, new T.MeshBasicMaterial({ color: '#0a080e' }), wheel);
    edge.scale.set(1.075, 1.075, .5);
    edge.position.z = -.075;
    const hub = mesh(new T.TorusGeometry(.245, .05, 8, 32), new T.MeshStandardMaterial({ color: '#c9cad1', metalness: .12, roughness: .4 }), wheel);
    hub.scale.z = 2.2;

    const log = new T.Group(), trunk = new T.Group();
    log.visible = false;
    root.add(log);
    log.add(trunk);
    const bark = new T.MeshStandardMaterial({ map: canvasTexture(T, 256, 256, barkPaint) });
    const wood = mesh(new T.CylinderGeometry(.115, .125, .62, 14, 1, true), bark, trunk);
    models.style(wood, { width: .010, rim: .25, emission: .34 });
    const cut = canvasTexture(T, 128, 128, woodPaint);
    for (const side of [1, -1]) {
        const end = mesh(new T.CircleGeometry(side > 0 ? .116 : .126, 14), new T.MeshBasicMaterial({ map: cut }), trunk);
        end.position.y = side * .311;
        end.rotation.x = -side * Math.PI / 2;
    }
    const stub = mesh(new T.CylinderGeometry(.028, .036, .13, 8), new T.MeshBasicMaterial({ color: '#8a5830' }), trunk);
    stub.position.set(.14, .10, .02);
    stub.rotation.z = -1.0;

    // One burst of drawn smoke, used for every arrival and exit.
    const quad = new T.PlaneGeometry(2, 2), puffData = new Float32Array(PUFFS * 3);
    const puffs = new T.InstancedBufferAttribute(puffData, 3).setUsage(T.DynamicDrawUsage);
    quad.setAttribute('puff', puffs);
    const gray = { value: 0 };
    const smoke = new T.InstancedMesh(quad, new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uGray: gray }, vertexShader: SMOKE_VERTEX, fragmentShader: SMOKE_FRAGMENT,
    }), PUFFS);
    smoke.frustumCulled = false;
    smoke.renderOrder = 6;
    root.add(smoke);
    const bits = Array.from({ length: PUFFS }, () => ({ at: new T.Vector3(), go: new T.Vector3(), age: 1, span: 1, wide: 0, seed: 0 }));
    let next = 0;
    const place = new T.Matrix4();
    function burst(x, y, z, count = 13, size = 1) {
        for (let i = 0; i < count; i++) {
            const bit = bits[next++ % PUFFS], turn = i / count * Math.PI * 2 + Math.random() * .5, wide = .35 + Math.random() * .65;
            bit.at.set(x + Math.cos(turn) * .05, y + Math.sin(turn) * .05, z + .16 + Math.random() * .1);
            bit.go.set(Math.cos(turn) * wide * .95, Math.sin(turn) * wide * .75 + .22, .1).multiplyScalar(size);
            bit.age = -Math.random() * .07;
            bit.span = .50 + Math.random() * .34;
            bit.wide = (.15 + Math.random() * .13) * size;
            bit.seed = Math.random();
        }
    }

    // Rogue himself. The cloak is one mesh, so its hem moves in the shader: more the lower and wider it is.
    const rogue = new T.Group(), wind = { value: 0 }, gust = { value: 0 };
    rogue.visible = false;
    root.add(rogue);
    let body = null;
    const figure = models.optional('/assets/gate/rogue.glb').then((gl) => {
        if (!gl) return;
        body = gl.scene;
        const box = new T.Box3().setFromObject(body), size = box.getSize(new T.Vector3());
        body.scale.multiplyScalar(.76 / size.y);
        box.setFromObject(body);
        const mid = box.getCenter(new T.Vector3());
        body.position.sub(new T.Vector3(mid.x, box.min.y, mid.z));
        const parts = [];
        body.updateMatrixWorld(true);
        body.traverse((node) => { if (node.isMesh) parts.push(node); });
        for (const part of parts) {
            const scale = part.getWorldScale(new T.Vector3()).x;
            const { ink } = models.style(part, { width: .0055, rim: .42, emission: .46, scale });
            const bounds = part.geometry.boundingBox ?? (part.geometry.computeBoundingBox(), part.geometry.boundingBox);
            const low = bounds.min.y, tall = bounds.max.y - low;
            for (const material of [part.material, ink]) {
                const before = material.onBeforeCompile;
                material.onBeforeCompile = (shader, renderer) => {
                    before(shader, renderer);
                    shader.uniforms.uWind = wind;
                    shader.uniforms.uGust = gust;
                    shader.vertexShader = `uniform float uWind, uGust;\n${shader.vertexShader.replace('#include <project_vertex>', `
                        float up = (position.y - (${low.toFixed(5)})) / ${tall.toFixed(5)};
                        float loose = (1. - smoothstep(.16, .62, up)) * smoothstep(.05, .20, up);
                        float wave = sin(uWind * 2.1 + position.x * ${(7 / tall).toFixed(3)} + position.z * ${(9 / tall).toFixed(3)});
                        transformed.xz *= 1. + loose * (wave * .035 + uGust * .22);
                        transformed.y += loose * uGust * ${(tall * .06).toFixed(5)};
                        transformed.x += loose * sin(uWind * 1.3 + up * 5.) * ${(tall * .012).toFixed(5)};
                        #include <project_vertex>`)}`;
                };
                const key = material.customProgramCacheKey();
                material.customProgramCacheKey = () => `${key}-cloak`;
                material.needsUpdate = true;
            }
        }
        rogue.add(body);
    });

    const perch = new T.Vector3(-.19, .10, .12), away = new T.Vector3(), here = new T.Vector3(), left = new T.Vector3();
    let phase = 'away', since = 0, turned = 0, spin = 0, swapped = false, landed = false, thud = false, swapPending = false, now = 0;
    function enter(value) { phase = value; since = now; landed = thud = false; }

    return {
        root, ready: figure,
        /** True while the plaque should hang on the wall. */
        plaque: () => beat(phase, now - since).plaque === 1,
        get here() { return phase !== 'away' && phase !== 'leave'; },
        /** Somebody to tap. If his model did not load, the star stands alone and nothing offers a trick. */
        get tappable() { return !!body && !reduce && phase === 'arrive'; },
        /** His button stays up through a swap, so a keyboard keeps its place on it. */
        get offered() { return !!body && !reduce && (phase === 'arrive' || phase === 'swap'); },
        setTheme(useGray) { gray.value = Number(useGray); stone.setTheme(useGray); },
        /** Where he stands, and where he turns up after a swap, in the statue's own units. He keeps to one
         *  side so the star shows beside him, and the log never lands behind him. */
        setSpots(stand, swap) { perch.set(...stand); away.set(...swap); },
        arrive(time) {
            now = time;
            if (phase === 'arrive' || phase === 'swap') return;
            swapped = false;
            enter('arrive');
            spin = 1;
            if (reduce) { since = now - 9; landed = true; return; }
            burst(perch.x * .5, .50, .12, 13, 1.25);
        },
        leave(time) {
            now = time;
            if (phase === 'away' || phase === 'leave') return;
            left.copy(swapped ? away : perch);
            swapped = swapPending = false;
            enter('leave');
            if (reduce) { phase = 'away'; return; }
            burst(left.x, left.y + .42, left.z, 13, 1);
        },
        /** Off at once, for when nobody is looking at this wall. */
        clear() {
            if (phase === 'away') return;
            swapped = swapPending = false;
            phase = 'away';
            bits.forEach((bit) => { bit.age = 1; });
        },
        /** Tap: smoke, a log in his place, and he is somewhere else. Tap again and he is back. */
        swap(time) {
            now = time;
            if (phase !== 'arrive' || now - since < LAND || !body || reduce) return false;
            const from = swapped ? away : perch;
            burst(from.x, from.y + .42, from.z, 13, 1);
            swapPending = true;
            swapped = !swapped;
            enter('swap');
            return true;
        },
        update(time, dt) {
            now = time;
            const age = now - since;
            root.visible = phase !== 'away' || bits.some((bit) => bit.age < 1);
            if (!root.visible) return;
            if (phase === 'leave' && age > LOG_LIFE + .1) { burst(0, .5, .12, 9, 1.1); enter('away'); }
            if (phase === 'swap' && age > .42 && swapPending) {
                const to = swapped ? away : perch;
                swapPending = false;
                burst(to.x, to.y + .36, to.z, 11, .9);
            }
            const show = beat(phase, age);
            stone.base.visible = show.stone > .01;
            stone.base.scale.setScalar(Math.max(.001, show.stone));
            const back = phase === 'swap' && age > .46;
            rogue.visible = !!body && (show.rogue > 0 || back);
            here.copy(swapped ? away : perch);
            if (phase === 'leave') here.copy(left);
            rogue.position.copy(here);
            const drop = phase === 'swap' ? Math.max(0, 1 - (age - .46) / .16) ** 2 : show.drop;
            rogue.position.y += drop * .34;
            const touch = phase === 'swap' ? age - .62 : age - LAND;
            if (touch > 0 && !landed && (phase === 'arrive' || back)) { landed = true; gust.value = 1; }
            gust.value *= Math.exp(-dt * 5.5);
            // Knees give on landing, then he stands. After that he only breathes.
            const give = touch > 0 ? Math.exp(-touch * 9) * Math.cos(touch * 17) * .10 : -.05 * drop;
            const breath = reduce ? 0 : Math.sin(time * 1.7) * .006;
            rogue.scale.set(1 + give * .55, 1 - give + breath, 1 + give * .55);
            rogue.rotation.y = (swapped ? -.30 : .16) + (reduce ? 0 : Math.sin(time * .43) * .16);
            wind.value = reduce ? 0 : time;

            star.scale.setScalar(Math.max(.001, show.star));
            star.visible = show.star > .01;
            spin = Math.max(0, spin - dt * .75);
            turned += dt * (reduce ? 0 : .16 + spin ** 3 * 17);
            wheel.rotation.z = .98 + turned;

            // The log tumbles once and lands standing. When he swaps back it goes up in smoke with him.
            const logShown = show.log > .01 && !(phase === 'swap' && !swapped);
            log.visible = logShown || (phase === 'arrive' && swapped);
            const toss = clamp01((age - .05) / .36), hop = phase === 'arrive' ? 0 : Math.sin(Math.PI * toss) * .30;
            log.position.set(perch.x, .41 + hop, perch.z);
            trunk.rotation.set(0, .5, phase === 'arrive' ? .06 : (1 - toss) * -4.4 + .06);
            log.scale.setScalar(phase === 'leave' ? Math.max(.001, show.log) : 1);
            if (toss === 1 && !thud && logShown) { thud = true; burst(perch.x, .14, perch.z, 5, .55); }
            if (phase === 'swap' && age > .95) { phase = 'arrive'; since = now - 9; }

            bits.forEach((bit, i) => {
                if (bit.age < 1) bit.age += dt / bit.span;
                const u = clamp01(bit.age), ease = 1 - (1 - u) ** 3;
                place.makeTranslation(bit.at.x + bit.go.x * ease * .42, bit.at.y + bit.go.y * ease * .42 + u * .05, bit.at.z);
                smoke.setMatrixAt(i, place);
                puffData[i * 3] = u;
                puffData[i * 3 + 1] = bit.seed;
                puffData[i * 3 + 2] = bit.age <= 0 || bit.age >= 1 ? 0 : bit.wide * (.45 + .85 * ease);
            });
            smoke.instanceMatrix.needsUpdate = puffs.needsUpdate = true;
        },
    };
}
