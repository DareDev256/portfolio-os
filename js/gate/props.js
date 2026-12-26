import { RoundedBoxGeometry } from '../studio/vendor/RoundedBoxGeometry.js';

export function makeProps(T) {
    const group = () => new T.Group();
    const lit = (color, emissive = 0) => new T.MeshStandardMaterial({ color, emissive, roughness: .78 });
    const flat = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
    const add = (parent, geometry, material, x, y, z) => {
        const mesh = new T.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
    };
    const box = (parent, material, w, h, d, x = 0, y = 0, z = 0, radius = 0) => add(parent,
        radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new T.BoxGeometry(w, h, d), material, x, y, z);
    const v = (x, y, z) => new T.Vector3(x, y, z);
    function rod(parent, material, a, b, r) {
        const start = v(...a), end = v(...b), axis = end.clone().sub(start);
        const mesh = add(parent, new T.CylinderGeometry(r, r, axis.length(), 8), material, ...start.lerp(end, .5));
        mesh.quaternion.setFromUnitVectors(v(0, 1, 0), axis.normalize());
        return mesh;
    }
    function glowTexture(stops) {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d'), radial = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        for (const [at, color] of stops) radial.addColorStop(at, color);
        g.fillStyle = radial;
        g.fillRect(0, 0, 64, 64);
        return new T.CanvasTexture(c);
    }
    const contact = glowTexture([[0, '#64279e68'], [.28, '#431d6c43'], [1, '#2a124000']]);
    let grayContact, gray = false;
    const shadows = [];

    function shadowTexture() {
        if (!gray) return contact;
        grayContact ??= glowTexture([[0, '#222328a9'], [.28, '#292a306a'], [1, '#34353b00']]);
        return grayContact;
    }

    function setTheme(useGray) {
        gray = useGray;
        for (const shadow of shadows) shadow.map = shadowTexture();
    }

    function blob(scan) {
        const material = new T.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false });
        shadows.push(material);
        if (scan) {
            material.customProgramCacheKey = () => 'gate-floor-scan';
            material.onBeforeCompile = (shader) => {
                shader.uniforms.scanPhase = scan;
                shader.fragmentShader = 'uniform float scanPhase;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
                    #include <map_fragment>
                    float radius = length(vMapUv - .5);
                    float edge = abs(radius - scanPhase);
                    float ring = (1. - smoothstep(.007, .032, edge)) * (1. - smoothstep(.28, .48, radius));
                    diffuseColor.rgb += vec3(.22, .07, .40) * ring;
                    diffuseColor.a += .13 * ring;
                `);
            };
        }
        const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), material);
        mesh.rotation.x = -Math.PI / 2;
        return mesh;
    }

    function keyboard() {
        const root = group();
        box(root, lit('#271238', '#5a268f'), .50, .012, .183, 0, -.006, 0, .004);
        const caps = [];
        for (let row = 0; row < 4; row++) {
            for (let col = 0; col < 11; col++) {
                if (row === 0 && col > 2 && col < 8) {
                    if (col === 5) caps.push([0, 4.9, row]);
                } else caps.push([(col - 5) * .042, 1, row]);
            }
        }
        const keys = new T.InstancedMesh(new T.BoxGeometry(.035, .009, .031), flat('#a667df'), caps.length);
        const matrix = new T.Matrix4(), position = v(), size = v(), q = new T.Quaternion();
        const glow = new T.Color('#ead0ff'), base = new T.Color('#ae83e7');
        root.add(keys);
        function update(left, right) {
            caps.forEach(([x, width, row], i) => {
                const press = row === 1 || row === 2
                    ? x > -.18 && x < -.055 ? left : x > .055 && x < .18 ? right : 0 : 0;
                position.set(x, .008 - press * .008, (row - 1.5) * .038);
                size.set(width, 1, 1);
                keys.setMatrixAt(i, matrix.compose(position, q, size));
                keys.setColorAt(i, press > .45 ? glow : base);
            });
            keys.instanceMatrix.needsUpdate = keys.instanceColor.needsUpdate = true;
        }
        update(0, 0);
        return { root, update };
    }

    function buildBay() {
        const root = group();
        const base = lit('#201a2b', '#0c0911');
        box(root, base, 2.08, .17, .80, 0, .085, .05, .02);
        const stripe = document.createElement('canvas');
        stripe.width = 256;
        stripe.height = 32;
        const ctx = stripe.getContext('2d');
        ctx.fillStyle = '#efbf16';
        ctx.fillRect(0, 0, 256, 32);
        ctx.fillStyle = '#151219';
        for (let x = -32; x < 256; x += 45) {
            ctx.beginPath();
            ctx.moveTo(x, 32); ctx.lineTo(x + 21, 32);
            ctx.lineTo(x + 53, 0); ctx.lineTo(x + 32, 0);
            ctx.fill();
        }
        const map = new T.CanvasTexture(stripe);
        map.colorSpace = T.SRGBColorSpace;
        add(root, new T.PlaneGeometry(2.07, .087), new T.MeshBasicMaterial({ map }), 0, .116, .455);

        return root;
    }

    function chair() {
        const root = group();
        const mat = lit('#1f1728', '#0b0711');
        box(root, mat, .65, .07, .48, 0, .67, .03, .018);
        box(root, mat, .62, .40, .08, 0, .89, -.24, .025);
        for (const x of [-.27, .27]) {
            for (const z of [-.15, .20]) rod(root, mat, [x, 0, z * 1.32], [x, .69, z], .026);
        }
        return root;
    }

    return { blob, keyboard, buildBay, chair, setTheme };
}
