// Screen-space tiles keep the reveal crisp without a render pass or transparent body sorting.
export function dissolve(material, visibility, energy = { value: 0 }) {
    const compile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
        compile.call(material, shader, renderer);
        Object.assign(shader.uniforms, { gateReveal: visibility, gateEnergy: energy });
        if (visibility.floor) {
            shader.uniforms.gateFloor = visibility.floor;
            shader.vertexShader = 'varying float gateWorldY;\n' + shader.vertexShader.replace('#include <project_vertex>', `
                #include <project_vertex>
                vec4 gatePosition = vec4(transformed, 1.);
                #ifdef USE_INSTANCING
                    gatePosition = instanceMatrix * gatePosition;
                #endif
                gateWorldY = (modelMatrix * gatePosition).y;
            `);
            shader.fragmentShader = 'varying float gateWorldY; uniform float gateFloor;\n' + shader.fragmentShader;
        }
        const floorClip = visibility.floor ? 'if (gateWorldY < gateFloor) discard;' : '';
        shader.fragmentShader = 'uniform float gateReveal, gateEnergy;\n'
            + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
                #include <clipping_planes_fragment>
                ${floorClip}
                vec2 tile = floor(gl_FragCoord.xy / 3.);
                float tileRank = fract(52.9829189 * fract(dot(tile, vec2(.06711056, .00583715))));
                if (tileRank >= gateReveal && gateReveal < 1.) discard;
            `).replace('#include <colorspace_fragment>', `
                #include <colorspace_fragment>
                if (gateReveal < .995 && tileRank > gateReveal - .045)
                    gl_FragColor.rgb += gateEnergy * vec3(.39, .105, .79);
            `);
    };
    material.customProgramCacheKey = () => `${key}-gate-dissolve${visibility.floor ? '-floor' : ''}`;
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
        uniforms: { clock: { value: 0 }, power: { value: 0 }, pixelScale: { value: 1 }, dust: { value: 0 } },
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: `
            uniform float clock, power, pixelScale, dust;
            varying float alpha;
            varying float shape;
            void main() {
                float age = fract(position.x + clock * (.27 + .25 * position.z));
                float angle = position.y * 6.283 + .7 * age;
                float spread = (.16 + .58 * position.z) * (1. - .26 * age);
                vec3 p = vec3(cos(angle) * spread, .02 + age * (1.67 - position.z * .62), sin(angle) * spread);
                float drift = fract(position.x + clock * (.034 + .025 * position.z));
                vec3 floating = vec3((position.y - .5) * 4.5 + .16 * sin(clock * .42 + angle),
                    .10 + drift * 2.08, 1.8 * (position.z - .5));
                p = mix(p, floating, dust);
                vec4 mv = modelViewMatrix * vec4(p, 1.);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = max(1., (1. + position.z * 2.6) * pixelScale * 4.5 / -mv.z);
                shape = position.y;
                alpha = power * mix(sin(age * 3.14159), sin(drift * 3.14159) * .73, dust) * (.12 + .66 * position.z);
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
    // The ten soft puffs are a single point draw, even during overlapping entrances.
    const smokeGeometry = new T.BufferGeometry();
    smokeGeometry.setAttribute('position', new T.Float32BufferAttribute(
        Array.from({ length: 10 }, (_, i) => [i / 10, i * 2.39996, (i % 3) / 3]).flat(), 3));
    const smokeMaterial = new T.ShaderMaterial({
        uniforms: material.uniforms, transparent: true, depthWrite: false,
        vertexShader: `
            uniform float clock, power, pixelScale;
            varying float alpha;
            void main() {
                float age = fract(clock * .74 + position.x);
                vec3 p = vec3(cos(position.y) * (.19 + .64 * age),
                    .04 + age * .48, sin(position.y) * (.16 + .46 * age));
                vec4 mv = modelViewMatrix * vec4(p, 1.);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = (29. + age * 103.) * pixelScale / max(1., -mv.z / 3.);
                alpha = power * sin(age * 3.14159) * (.48 + .2 * position.z);
            }`,
        fragmentShader: `
            varying float alpha;
            void main() {
                vec2 p = (gl_PointCoord - .5) * vec2(2., 2.9);
                float edge = 1. - smoothstep(.12, .96, length(p));
                gl_FragColor = vec4(.096, .037, .154, edge * edge * alpha);
            }`,
    });
    const smoke = new T.Points(smokeGeometry, smokeMaterial);
    smoke.frustumCulled = false;
    root.add(smoke);
    root.visible = false;
    return {
        root,
        update(time, active, power, pixelRatio, still, low = false, dust = 0) {
            root.visible = !low && power > .001;
            if (!root.visible) return;
            material.uniforms.clock.value = still ? 0 : time;
            material.uniforms.power.value = power;
            material.uniforms.dust.value = dust;
            material.uniforms.pixelScale.value = pixelRatio;
            smoke.visible = active;
        },
    };
}

export function makeRise(T, root, height, reveal = { value: 1 }, energy = { value: 0 }) {
    const aura = makeAura(T);
    const landing = new T.Vector3();
    reveal.floor ??= { value: -100 };
    root.add(aura.root);
    return {
        root: aura.root, reveal, energy,
        update(actor, elapsed, delay, pixelRatio, still, low) {
            const t = still ? 1 : Math.min(1, Math.max(0, (elapsed - delay) / .62));
            const reach = T.MathUtils.smoothstep(t, 0, 1);
            actor.visible = t > 0;
            reveal.floor.value = t < 1 ? actor.getWorldPosition(landing).y - .004 : -100;
            actor.position.y -= height * (1 - reach) * actor.scale.y;
            reveal.value = T.MathUtils.smoothstep(t, .025, .93);
            const power = Math.sin(t * Math.PI);
            energy.value = power * (.85 + .15 * Math.sin(elapsed * 62));
            aura.root.position.copy(actor.position);
            aura.root.position.y += height * (1 - reach) * actor.scale.y;
            aura.root.scale.copy(actor.scale);
            aura.update(elapsed, true, power, pixelRatio, still, low);
            return t;
        },
    };
}

// Sewn profile from the raised collar to the opening, with a recessed black lining.
function hoodCloth(T, energy, tint = { value: new T.Vector3(.48, .21, .84) }) {
    const material = new T.MeshToonMaterial({ vertexColors: true, side: T.DoubleSide });
    material.onBeforeCompile = (shader) => {
        shader.uniforms.gateHoodRim = energy;
        shader.uniforms.gateTint = tint;
        shader.fragmentShader = 'uniform float gateHoodRim; uniform vec3 gateTint;\n' + shader.fragmentShader.replace('#include <dithering_fragment>', `
            float edge = smoothstep(.39, 1., 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))));
            float cloth = smoothstep(.001, .012, vColor.b);
            gl_FragColor.rgb += edge * cloth * gateTint * (.85 + gateHoodRim * .72);
        `);
    };
    material.customProgramCacheKey = () => 'gate-hood';
    return material;
}

export function makeHood(T, head, reveal, energy, tint) {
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
    const material = hoodCloth(T, energy, tint);
    dissolve(material, reveal, energy);
    group.add(new T.Mesh(geometry, material));
    head.attach(group);
}

// The same hood pushed back: it covers the rear half of his head, the rim crosses his crown and
// comes down behind his ears to the collar, so his face and the front of his braids show.
export function makeOpenHood(T, head, box, neck) {
    const group = new T.Group(), center = box.getCenter(new T.Vector3()), half = box.getSize(new T.Vector3()).multiplyScalar(.5);
    group.position.copy(center);
    const wide = half.x * 1.20, tall = half.y * 1.07, deep = half.z * 1.22, foot = neck - center.y - .012;
    const ARCH = 40, ROWS = 15, positions = [], colors = [], indices = [];
    const cloth = new T.Color('#242129');
    for (let row = -2; row <= ROWS; row++) {
        const s = Math.max(0, row) / ROWS;
        for (let i = 0; i <= ARCH; i++) {
            const side = i / ARCH * 2 - 1, reach = Math.abs(side), sign = Math.sign(side);
            // Over the top for the first part of the arch, then straight down to the collar.
            const over = Math.min(1, reach / .62) * Math.PI / 2, down = Math.max(0, (reach - .62) / .38);
            const rim = half.z * (.10 + .08 * Math.sin(over) + .24 * Math.sin(Math.PI * Math.min(1, down * 1.25) * .62));
            // Back of the hood: full and slouched, lower than the crown.
            const back = -deep * (1 - .20 * down), z = rim + (back - rim) * Math.sin(s * Math.PI / 2);
            const k = Math.max(0, (z - rim * .2) / (back - rim * .2)), round = Math.sqrt(Math.max(0, 1 - Math.max(0, k) ** 2.3));
            const fold = 1 + .018 * Math.sin(reach * 15 + s * 8) * s + .012 * Math.sin(side * 23 + s * 5);
            let x = sign * Math.sin(over) * wide * round * fold;
            let y = Math.cos(over) * tall * (.24 + .76 * round) * fold - s * s * half.y * .13;
            // The ends draw in and disappear under the collar.
            x *= 1 - .50 * down ** 1.5;
            y += (foot - y) * down;
            // The hem is a rolled edge: out, round, and back inside the hood.
            const roll = row === -2 ? [.955, -.022] : row === -1 ? [1.035, .010] : row === 0 ? [1.045, -.006] : [1, 0];
            positions.push(x * roll[0], down > .98 ? y : y * (down > 0 ? 1 : roll[0]), z + roll[1]);
            const shade = (row === -2 ? .20 : row <= 0 ? 1.08 : .80 + .16 * Math.sin(reach * 15 + s * 8)) * (1 - .22 * down * s);
            colors.push(cloth.r * shade, cloth.g * shade, cloth.b * shade);
        }
    }
    for (let row = 0; row < ROWS + 2; row++) for (let i = 0; i < ARCH; i++) {
        const a = row * (ARCH + 1) + i, b = a + ARCH + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    group.add(new T.Mesh(geometry, hoodCloth(T, { value: 0 })));
    head.attach(group);
}
