// The way Nin draws its people: square dots, one black line round everybody and a handful of flat colours. The figure stays a
// real 3D model with real cloth. It is drawn small, three points to a dot, every dot takes the nearest of the game's own
// colours, and the dots are laid over the room. In the game he is as dark by day as by night, so for this one picture the lamps
// stand still, whatever is playing on the wall.
//
// A dot is always a whole number of screen pixels, and whoever stands still stands on whole dots, so nothing crawls.

/** What is drawn in dots is on this layer, and the room's own picture leaves it out. */
export const SPRITE = 2;
/** The game draws a run in six pictures and fifteen of them go by in a second. */
export const RATE = 15;
/** The moment of the picture that is up now. */
export const held = (time, rate = RATE) => Math.floor(time * rate + 1e-4) / rate;
/** The colours of the hooded War Mantle, the fur, his skin and his eyes, read off the game's picture of him, and its smoke. */
export const COLOURS = ['#0d0a0a', '#161614', '#232422', '#2b2f33', '#34383d', '#3e4043', '#4b4b4d', '#606062', '#797979', '#26150d', '#482416', '#563220', '#6d4630', '#9a9fa8', '#c9ccd2', '#f2f2f1'];
/** Raw's: the same mantle, his skin, the wooden soles and red straps of his sandals, and the white round his leg and ankles. */
export const RAW = ['#0d0a0a', '#161614', '#232422', '#2b2f33', '#34383d', '#3e4043', '#26150d', '#482416', '#66351e', '#7a4529', '#5f4721', '#9c7538', '#b89944', '#752419', '#b93524', '#666666', '#797979', '#8a8a8a', '#9a9fa8', '#c9ccd2', '#e0e0e0', '#f2f2f1'];
const FINE = 3, MOST = 24;
/** The lamps he is drawn under: his picture was matched to the game's under these. */
const LAMPS = { white: .62, rim: 1.55, fill: .95, sky: '#dbc9ef', ground: '#35134f', tint: [.55, .80, .95], both: .85 };

/** How big the small picture is for a canvas, and how far it hangs over the canvas's top edge, all in device pixels. */
export function grid(width, height, cell) {
    const across = Math.ceil(width / cell), up = Math.ceil(height / cell);
    return { across, up, wide: across * cell, high: up * cell, over: height - up * cell };
}

const FULL = 'void main() { gl_Position = vec4(position.xy, 0., 1.); }';
// From the points to the dots: is anybody there, which of the colours is it, and does a line run through here? People are
// solid. Smoke is three quarters solid: it takes the colours and gets no line.
const DOTS = `
    uniform sampler2D uFine, uDepth;
    uniform float uNear, uFar, uStep;
    uniform vec3 uLine, uColours[${MOST}];
    uniform int uCount;
    float away(ivec2 p) { float z = texelFetch(uDepth, p, 0).x * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
    float there(ivec2 dot_) { float n = 0.; for (int i = 0; i < 9; i++) n += step(.9, texelFetch(uFine, dot_ * ${FINE} + ivec2(i % 3, i / 3), 0).a); return n; }
    void main() {
        ivec2 p = ivec2(gl_FragCoord.xy), side[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
        float round_ = 0., nearer = 1e4, here = away(p * ${FINE} + 1), n = 0., solid = 0.;
        for (int i = 0; i < 4; i++) { float b = there(p + side[i]); round_ = max(round_, b); if (b > 4.5) nearer = min(nearer, away((p + side[i]) * ${FINE} + 1)); }
        vec3 sum = vec3(0.);
        for (int i = 0; i < 9; i++) { vec4 c = texelFetch(uFine, p * ${FINE} + ivec2(i % 3, i / 3), 0); float w = step(.5, c.a); sum += c.rgb * w; n += w; solid += step(.9, c.a); }
        if (n < 4.5) { if (round_ < 4.5) discard; gl_FragColor = vec4(uLine, 1.); return; }
        vec3 c = sum / n, best = c; float least = 1e4;
        for (int i = 0; i < uCount; i++) { vec3 d = c - uColours[i]; float far = dot(d * d, vec3(2., 4., 3.)); if (far < least) { least = far; best = uColours[i]; } }
        // An arm in front of his chest, a leg in front of the other: the same line, on the one behind.
        gl_FragColor = vec4(solid > 4.5 && here - nearer > uStep ? uLine : best, 1.);
    }`;
const SHOW = `
    uniform sampler2D uPicture;
    uniform float uCell;
    void main() { gl_FragColor = texelFetch(uPicture, ivec2(floor(gl_FragCoord.xy / uCell)), 0); if (gl_FragColor.a < .5) discard; }`;

/** `world` is the room the figure is in, `lamps` its white, rim and fill lights, and `mood` the light its wall throws on everybody. */
export function makeSprite(T, renderer, world, lamps, mood, { line = '#050407', colours = COLOURS } = {}) {
    const plain = { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }, depth = new T.DepthTexture(8, 8);
    depth.minFilter = depth.magFilter = T.NearestFilter;
    const fine = new T.WebGLRenderTarget(8, 8, { ...plain, depthTexture: depth, colorSpace: T.SRGBColorSpace }), picture = new T.WebGLRenderTarget(8, 8, { ...plain, depthBuffer: false });
    // In the colours of the screen, as his shading is worked out in them. three only does that for this kind of target, and it
    // is also why he needs no shaders of his own here.
    fine.isXRRenderTarget = true;
    const size = new T.Vector2(), point = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3(), was = new T.Color(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const seen = (hex) => { const { r, g, b } = new T.Color(hex).getRGB({}, T.SRGBColorSpace); return new T.Vector3(r, g, b); };
    const uniforms = {
        uFine: { value: fine.texture }, uDepth: { value: depth }, uNear: { value: .1 }, uFar: { value: 10 }, uStep: { value: .06 }, uLine: { value: seen(line) },
        uColours: { value: Array.from({ length: MOST }, () => new T.Vector3()) }, uCount: { value: 0 }, uPicture: { value: picture.texture }, uCell: { value: 1 },
    };
    const full = (fragmentShader) => { const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false, vertexShader: FULL, fragmentShader })); mesh.frustumCulled = false; return mesh; };
    const dots = new T.Scene(), sheet = full(SHOW);
    { const mesh = full(DOTS); mesh.material.blending = T.NoBlending; dots.add(mesh); }
    // In front of everybody, and behind the smoke he leaves in the room.
    sheet.renderOrder = 5;
    sheet.visible = false;
    world.add(sheet);
    for (const light of Object.values(lamps)) light.layers.enable(SPRITE);
    const sky = new T.Color(LAMPS.sky), ground = new T.Color(LAMPS.ground);
    /** Sets the lamps for his picture, and returns what puts the room's own light back. */
    function light() {
        const { white, rim, fill } = lamps, old = [white.intensity, rim.intensity, fill.intensity, fill.color.clone(), fill.groundColor.clone(), mood.tint.value.toArray(), mood.both.value];
        Object.assign(white, { intensity: LAMPS.white });
        Object.assign(rim, { intensity: LAMPS.rim });
        Object.assign(fill, { intensity: LAMPS.fill });
        fill.color.copy(sky);
        fill.groundColor.copy(ground);
        mood.tint.value.set(...LAMPS.tint);
        mood.both.value = LAMPS.both;
        return () => {
            [white.intensity, rim.intensity, fill.intensity] = old;
            fill.color.copy(old[3]);
            fill.groundColor.copy(old[4]);
            mood.tint.value.fromArray(old[5]);
            mood.both.value = old[6];
        };
    }
    let cell = 0, plan = grid(8, 8, 3);
    /** The colours he may be drawn in. Another outfit brings its own. */
    function wear(list) { list.slice(0, MOST).forEach((hex, i) => uniforms.uColours.value[i].copy(seen(hex))); uniforms.uCount.value = Math.min(MOST, list.length); }
    wear(colours);

    return {
        sheet, dots, uniforms, fine, picture, wear,
        get cell() { return cell; },
        /** `tall` is how many CSS pixels high he stands: a dot is as large as it takes to draw him about 45 dots high, as the game does. */
        fit(tall) {
            renderer.getDrawingBufferSize(point);
            const next = Math.max(2, Math.round(tall / 45 * renderer.getPixelRatio()));
            if (next === cell && point.x === size.x && point.y === size.y) return;
            size.set(point.x, point.y);
            cell = next;
            plan = grid(size.x, size.y, cell);
            fine.setSize(plan.across * FINE, plan.up * FINE);
            picture.setSize(plan.across, plan.up);
            uniforms.uCell.value = cell;
        },
        /** Moves `object` less than half a dot, so the point `anchor` of it lies in the middle of one. Returns what puts it back. */
        settle(object, anchor, camera) {
            object.updateWorldMatrix(true, false);
            point.copy(anchor).applyMatrix4(object.matrixWorld);
            const far = camera.getWorldPosition(right).distanceTo(point), tall = 2 * Math.tan(camera.fov * Math.PI / 360) * far / camera.zoom / (size.y / cell);
            point.project(camera);
            const x = (point.x * .5 + .5) * size.x / cell, y = (point.y * .5 + .5) * size.y / cell, scale = object.parent.getWorldScale(up).x;
            right.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar((Math.floor(x) + .5 - x) * tall / scale);
            up.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar((Math.floor(y) + .5 - y) * tall / scale);
            right.add(up);
            object.position.add(right);
            const back = right.clone();
            return () => object.position.sub(back);
        },
        /** Draws the dots. Call it before the room itself is drawn. */
        draw(camera) {
            const { near, far, view } = camera, clear = renderer.getClearAlpha(), layers = camera.layers.mask, old = view?.enabled ? { ...view } : null;
            renderer.getClearColor(was);
            uniforms.uNear.value = near;
            uniforms.uFar.value = far;
            // The small picture lies exactly on the room's, wherever the room has been moved to on the page.
            const base = old ?? { fullWidth: size.x, fullHeight: size.y, offsetX: 0, offsetY: 0 }, k = base.fullHeight / size.y;
            camera.setViewOffset(base.fullWidth, base.fullHeight, base.offsetX, base.offsetY + plan.over * k, plan.wide * k, plan.high * k);
            camera.layers.set(SPRITE);
            renderer.setClearColor(0, 0);
            renderer.setRenderTarget(fine);
            renderer.clear();
            sheet.visible = false;
            const back = light();
            renderer.render(world, camera);
            back();
            renderer.setRenderTarget(picture);
            renderer.clear();
            renderer.render(dots, flat);
            renderer.setRenderTarget(null);
            renderer.setClearColor(was, clear);
            camera.layers.mask = layers;
            sheet.visible = true;
            if (old) { camera.view = old; camera.updateProjectionMatrix(); } else camera.clearViewOffset();
        },
    };
}
