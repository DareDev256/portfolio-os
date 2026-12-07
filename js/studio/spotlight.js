/* spotlight.js: the character screen renders the room soft and dim, then the character sharp on top of it. */
const HERO = 1; // render layer used only while this file draws
const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';

export function makeSpotlight(T, renderer, scene) {
    const opt = { type: T.HalfFloatType, depthBuffer: false };
    const sharp = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType });
    const ping = new T.WebGLRenderTarget(2, 2, opt), pong = new T.WebGLRenderTarget(2, 2, opt);
    const size = new T.Vector2();
    const pass = (uniforms, fragmentShader) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: VERT, fragmentShader });
    // 9-tap gaussian, run across then down, twice: smooth at any strength
    const blur = pass({ map: { value: null }, step: { value: new T.Vector2() } }, `uniform sampler2D map; uniform vec2 step; varying vec2 vUv;
        void main() {
            vec4 c = texture2D(map, vUv) * .227027;
            c += (texture2D(map, vUv + step * 1.3846) + texture2D(map, vUv - step * 1.3846)) * .316216;
            c += (texture2D(map, vUv + step * 3.2308) + texture2D(map, vUv - step * 3.2308)) * .070270;
            gl_FragColor = c;
        }`);
    const mix = pass({ map: { value: ping.texture }, k: { value: 0 } }, `uniform sampler2D map; uniform float k; varying vec2 vUv;
        void main() {
            vec3 col = texture2D(map, vUv).rgb * mix(vec3(1.), vec3(.42, .38, .62), k);
            col += k * vec3(.05, .012, .1) * smoothstep(.75, .1, distance(vUv, vec2(.45, .55)));
            gl_FragColor = vec4(col, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
        }`);
    const tri = new T.BufferGeometry();
    tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const quad = new T.Mesh(tri, mix);
    quad.frustumCulled = false;
    const back = new T.Scene().add(quad), flat = new T.Camera();
    const layer = (objs, n) => { for (const o of objs) o.traverse((c) => c.layers.set(n)); };

    return function render(camera, hero, k) {
        renderer.getDrawingBufferSize(size);
        const w = Math.ceil(size.x / 2), h = Math.ceil(size.y / 2), bw = Math.ceil(size.x / 4), bh = Math.ceil(size.y / 4);
        if (sharp.width !== w || sharp.height !== h) { sharp.setSize(w, h); ping.setSize(bw, bh); pong.setSize(bw, bh); }
        scene.traverse((o) => { if (o.isLight) o.layers.enable(HERO); });

        layer(hero, HERO);
        camera.layers.set(0);
        renderer.setRenderTarget(sharp);
        renderer.render(scene, camera);
        quad.material = blur;
        let from = sharp;
        for (const r of [1, 2]) {
            for (const [to, x, y] of [[pong, r * k / bw, 0], [ping, 0, r * k / bh]]) {
                blur.uniforms.map.value = from.texture;
                blur.uniforms.step.value.set(x, y);
                renderer.setRenderTarget(to);
                renderer.render(back, flat);
                from = to;
            }
        }
        quad.material = mix;
        mix.uniforms.k.value = k;
        renderer.setRenderTarget(null);
        renderer.render(back, flat);

        const bg = scene.background, auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
        scene.background = null;
        renderer.autoClear = false;
        renderer.shadowMap.autoUpdate = false;
        renderer.clearDepth();
        camera.layers.set(HERO);
        renderer.render(scene, camera);
        camera.layers.set(0);
        layer(hero, 0);
        scene.background = bg;
        renderer.autoClear = auto;
        renderer.shadowMap.autoUpdate = shadows;
    };
}
