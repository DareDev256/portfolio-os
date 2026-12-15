import { RoundedBoxGeometry } from '../studio/vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from '../studio/vendor/BufferGeometryUtils.js';
import { buildBody, stride } from '../studio/rig.js';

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
    const ball = (parent, material, radius, x, y, z) => add(parent, new T.SphereGeometry(radius, 12, 8), material, x, y, z);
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
    const aura = glowTexture([[0, '#e9ccff'], [.22, '#b866ffb5'], [1, '#8a28ff00']]);
    const contact = glowTexture([[0, '#64279e68'], [.28, '#431d6c43'], [1, '#2a124000']]);

    function blob() {
        const mesh = new T.Mesh(new T.PlaneGeometry(1, 1),
            new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false }));
        mesh.rotation.x = -Math.PI / 2;
        return mesh;
    }

    const violet = flat('#f4d7ff'), silhouette = lit('#0c0714', '#0b0312'), darkJoint = lit('#10091c', '#080310');
    const visor = lit('#0a080f');
    const yellow = flat('#ffe342');
    function robot() {
        const rig = buildBody(T, RoundedBoxGeometry, {
            body: silhouette, visor, steel: darkJoint,
        }, violet);
        const { a, head } = rig;
        a.name = 'Shadow robot';
        rig.belt.material = darkJoint;
        rig.bulb.material = silhouette;
        for (const x of [-.08, .08]) {
            const sprite = new T.Sprite(new T.SpriteMaterial({
                map: aura, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
            }));
            sprite.position.set(x, -.005, .252);
            sprite.scale.setScalar(.19);
            head.add(sprite);
        }
        return { root: a, head, step: (phase, amount) => stride(rig, phase, amount) };
    }

    function helperBot() {
        const { root } = robot();
        root.updateMatrixWorld(true);
        const pieces = [];
        root.traverse((mesh) => {
            if (!mesh.isMesh) return;
            const source = mesh.geometry;
            const part = source.index ? source.toNonIndexed() : source.clone();
            part.applyMatrix4(mesh.matrixWorld);
            part.deleteAttribute('uv');
            const color = mesh.material.color;
            const colors = new Float32Array(part.attributes.position.count * 3);
            for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
            part.setAttribute('color', new T.BufferAttribute(colors, 3));
            pieces.push(part);
        });
        const geometry = mergeGeometries(pieces);
        pieces.forEach((part) => part.dispose());
        return new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: .8, emissive: '#080411' }));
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

    async function buildBay() {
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

        const art = await new T.TextureLoader().loadAsync('/assets/gate/proto01.webp');
        art.colorSpace = T.SRGBColorSpace;
        const height = 1.72, width = height * art.image.width / art.image.height;
        const card = group();
        card.position.set(0, .25 + height / 2, .065);
        card.rotation.y = -.12;
        const display = new T.MeshBasicMaterial({ map: art, toneMapped: false });
        display.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
                #include <map_fragment>
                float line = .5 + .5 * cos(vMapUv.y * 1150.);
                diffuseColor.rgb *= .86 + .14 * line;
            `);
        };
        add(card, new T.PlaneGeometry(width + .034, height + .034), yellow, 0, 0, 0);
        add(card, new T.PlaneGeometry(width, height), display, 0, 0, .006);
        root.add(card);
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

    function throne() {
        const root = group();
        const frame = lit('#24202b', '#100b17');
        const cushion = lit('#180c24', '#120719');
        const edge = lit('#4d3468', '#200c38');
        for (const [w, y, d] of [[1.48, .05, 1.05], [1.30, .145, .91], [1.12, .235, .78]]) {
            box(root, frame, w, .09, d, 0, y, .1, .014);
        }
        box(root, edge, .91, .15, .75, 0, .58, -.06, .045);
        box(root, cushion, .80, .13, .69, 0, .67, -.05, .035);
        box(root, edge, .91, 1.47, .25, 0, 1.21, -.46, .10);
        box(root, cushion, .75, 1.27, .17, 0, 1.20, -.32, .08);
        for (const x of [-.47, .47]) {
            box(root, frame, .14, 1.76, .24, x, 1.23, -.42, .03);
            box(root, edge, .19, .13, .62, x, .93, -.05, .026);
            box(root, frame, .14, .56, .16, x, .60, .17, .02);
            ball(root, edge, .10, x, 2.14, -.42);
        }
        return root;
    }
    return { blob, robot, helperBot, keyboard, buildBay, throne, chair };
}
