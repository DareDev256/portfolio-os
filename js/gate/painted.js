/* painted.js: makes a painted texture out of a photographed one, once, on the graphics card. Every point takes the
 * calmest of the four patches round it (a Kuwahara filter), so fur turns into brush marks with clear edges, and light and
 * dark fall into a few steps, as they do on everybody else in the room. */
const MOST = 1024;

export function painted(T, renderer, map, { brush = 7, steps = 5 } = {}) {
    const { width, height } = map.image, share = Math.min(1, MOST / Math.max(width, height));
    const target = new T.WebGLRenderTarget(Math.round(width * share), Math.round(height * share), {
        depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, colorSpace: T.SRGBColorSpace,
        wrapS: map.wrapS, wrapT: map.wrapT, anisotropy: 4,
    });
    const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
        depthTest: false, depthWrite: false,
        uniforms: { map: { value: map }, reach: { value: new T.Vector2(brush / width / 4, brush / height / 4) }, steps: { value: steps } },
        vertexShader: 'varying vec2 spot; void main() { spot = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `
            uniform sampler2D map; uniform vec2 reach; uniform float steps; varying vec2 spot;
            void main() {
                vec3 best = vec3(0.);
                float calm = 1e9;
                for (int corner = 0; corner < 4; corner++) {
                    vec2 way = vec2(corner == 0 || corner == 2 ? 1. : -1., corner < 2 ? 1. : -1.) * reach;
                    vec3 sum = vec3(0.), squares = vec3(0.);
                    for (int i = 0; i < 5; i++) for (int j = 0; j < 5; j++) {
                        vec3 c = sqrt(texture2D(map, spot + vec2(float(i), float(j)) * way).rgb);
                        sum += c;
                        squares += c * c;
                    }
                    sum /= 25.;
                    vec3 spread = abs(squares / 25. - sum * sum);
                    if (spread.r + spread.g + spread.b < calm) { calm = spread.r + spread.g + spread.b; best = sum; }
                }
                float light = dot(best, vec3(.30, .59, .11)), at = light * steps;
                float step = (floor(at) + smoothstep(.32, .68, fract(at))) / steps;
                best = mix(vec3(light), best, 1.18) * mix(1., step / max(light, .001), .75);
                gl_FragColor = vec4(max(best, 0.) * max(best, 0.), 1.);
            }`,
    }));
    sheet.frustumCulled = false;
    const flat = new T.Scene(), before = renderer.getRenderTarget();
    flat.add(sheet);
    renderer.setRenderTarget(target);
    renderer.render(flat, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    renderer.setRenderTarget(before);
    sheet.geometry.dispose();
    sheet.material.dispose();
    target.texture.channel = map.channel;
    // A packed file says where in the picture a figure's colours are.
    target.texture.offset.copy(map.offset);
    target.texture.repeat.copy(map.repeat);
    map.dispose();
    return target.texture;
}
