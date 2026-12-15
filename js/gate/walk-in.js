// Screen-space tiles keep the reveal crisp without a render pass or transparent body sorting.
export function dissolve(material, visibility, energy = { value: 0 }) {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
        compile.call(material, shader, renderer);
        Object.assign(shader.uniforms, { gateReveal: visibility, gateEnergy: energy });
        shader.fragmentShader = 'uniform float gateReveal, gateEnergy;\n'
            + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
                #include <clipping_planes_fragment>
                vec2 tile = floor(gl_FragCoord.xy / 3.);
                float tileRank = fract(52.9829189 * fract(dot(tile, vec2(.06711056, .00583715))));
                if (tileRank >= gateReveal && gateReveal < 1.) discard;
            `).replace('#include <colorspace_fragment>', `
                #include <colorspace_fragment>
                if (gateReveal < .995 && tileRank > gateReveal - .045)
                    gl_FragColor.rgb += gateEnergy * vec3(.39, .105, .79);
            `);
    };
    material.customProgramCacheKey = () => `${key}-gate-dissolve`;
    material.needsUpdate = true;
}

export function makeAura(T) {
    const root = new T.Group();
    const count = 500;
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(seeds, 3));
    const material = new T.ShaderMaterial({
        uniforms: { clock: { value: 0 }, power: { value: 0 }, pixelScale: { value: 1 } },
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: `
            uniform float clock, power, pixelScale;
            varying float alpha;
            varying float shape;
            void main() {
                float age = fract(position.x + clock * (.27 + .25 * position.z));
                float angle = position.y * 6.283 + .7 * age;
                float spread = (.16 + .58 * position.z) * (1. - .26 * age);
                vec3 p = vec3(cos(angle) * spread, .02 + age * (1.67 - position.z * .62), sin(angle) * spread);
                vec4 mv = modelViewMatrix * vec4(p, 1.);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = max(1., (1. + position.z * 2.6) * pixelScale * 4.5 / -mv.z);
                shape = position.y;
                alpha = power * sin(age * 3.14159) * (.12 + .66 * position.z);
            }`,
        fragmentShader: `
            varying float alpha, shape;
            void main() {
                vec2 q = abs(gl_PointCoord - .5);
                if (shape > .45 && q.x + q.y > .51) discard;
                gl_FragColor = vec4(mix(vec3(.32,.11,.61), vec3(.72,.45,1.), shape), alpha);
            }`,
    });
    const points = new T.Points(geometry, material);
    points.frustumCulled = false;
    root.add(points);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const cloud = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    cloud.addColorStop(0, '#12091ee0');
    cloud.addColorStop(.37, '#1f10339c');
    cloud.addColorStop(.72, '#22113940');
    cloud.addColorStop(1, '#12051d00');
    ctx.fillStyle = cloud;
    ctx.fillRect(0, 0, 64, 64);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const smoke = Array.from({ length: 7 }, (_, i) => {
        const sprite = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false }));
        root.add(sprite);
        return { sprite, offset: i / 7 };
    });
    let total = 0, samples = 0, low = false;
    return {
        root,
        update(time, frameMs, active, power, pixelRatio, still) {
            root.visible = power > .001;
            if (!root.visible) return;
            if (active && frameMs > 0 && !low) {
                total += frameMs;
                if (++samples >= 12 && total / samples > 22) low = true;
            }
            geometry.setDrawRange(0, low ? count / 2 : count);
            material.uniforms.clock.value = still ? 0 : time;
            material.uniforms.power.value = power;
            material.uniforms.pixelScale.value = pixelRatio;
            for (const { sprite, offset } of smoke) {
                sprite.visible = active && !low;
                if (!sprite.visible) continue;
                const age = (time * .76 + offset) % 1;
                const angle = offset * Math.PI * 8;
                sprite.position.set(Math.cos(angle) * (.15 + .62 * age), .045 + .26 * age, Math.sin(angle) * (.15 + .48 * age));
                sprite.scale.set(.31 + .62 * age, .18 + .34 * age, 1);
                sprite.material.opacity = Math.sin(age * Math.PI) * power * .78;
            }
        },
        get low() { return low; },
    };
}

// Sewn profile from the raised collar to the opening, with a recessed black lining.
export function makeHood(T, head, reveal, energy) {
    const group = new T.Group();
    const center = head.getWorldPosition(new T.Vector3());
    group.position.set(center.x, center.y + .143, center.z + .005);
    const rings = [
        // half-width, half-height, depth, lower edge pulled into the collar
        [.014, .018, -.241, -.065], [.144, .174, -.192, -.054],
        [.201, .226, -.101, -.032], [.214, .240, -.029, -.045],
        [.202, .235, .070, -.046], [.177, .216, .142, -.037],
        [.145, .186, .170, -.030], [.127, .167, .150, -.026],
        [.081, .108, .101, -.000], [.0001, .0001, .092, -.000],
    ];
    const positions = [], indices = [], colors = [];
    const sides = 48;
    const cloth = new T.Color('#242129');
    for (const [row, [width, height, depth, drop]] of rings.entries()) {
        for (let i = 0; i < sides; i++) {
            const a = i / sides * Math.PI * 2;
            const x = Math.cos(a), y = Math.sin(a);
            const fold = 1 + Math.cos(13 * a + row * .56) * .014 + Math.cos(7 * a - row * .69) * .025;
            positions.push(x * width * fold, Math.sign(y) * Math.abs(y) ** .82 * height * fold + drop,
                depth + y * .029 + x * x * .016);
            const shade = row >= 8 ? 0 : (row === 6 ? .66 : row === 7 ? .21 : .85)
                * (.88 + .12 * Math.cos(a * 7 + row * .28));
            colors.push(cloth.r * shade, cloth.g * shade, cloth.b * shade);
            if (row) {
                const k = row * sides + i, next = row * sides + (i + 1) % sides;
                indices.push(k - sides, k, next - sides, next - sides, k, next);
            }
        }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const material = new T.MeshToonMaterial({ vertexColors: true, side: T.DoubleSide });
    material.onBeforeCompile = (shader) => {
        shader.uniforms.gateHoodRim = energy;
        shader.fragmentShader = 'uniform float gateHoodRim;\n' + shader.fragmentShader.replace('#include <dithering_fragment>', `
            float edge = smoothstep(.39, 1., 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))));
            float cloth = smoothstep(.001, .012, vColor.b);
            gl_FragColor.rgb += edge * cloth * vec3(.48,.21,.84) * (.85 + gateHoodRim * .72);
        `);
    };
    material.customProgramCacheKey = () => 'gate-hood';
    dissolve(material, reveal, energy);
    group.add(new T.Mesh(geometry, material));
    head.attach(group);
}
