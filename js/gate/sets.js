import { rigHer, makeShoot, flashScreen } from '../studio/posing.js';

function lightPools(T, width, height, onFloor) {
    const material = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { falloff: { value: onFloor ? 1. : .74 }, gray: { value: false } },
        vertexShader: `
            varying vec2 poolUV;
            void main() {
                poolUV = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            varying vec2 poolUV;
            uniform float falloff;
            uniform bool gray;
            void main() {
                vec2 p = poolUV;
                float pink = 1.0 - smoothstep(0.02, 0.44, length((p - vec2(0.39, 0.5)) * vec2(1.0, falloff)));
                float blue = 1.0 - smoothstep(0.03, 0.44, length((p - vec2(0.61, 0.5)) * vec2(1.0, falloff)));
                float edge = smoothstep(0.0, 0.18, min(p.y, 1.0 - p.y));
                vec3 color = vec3(0.31, 0.052, 0.180) * pink * pink + vec3(0.056, 0.098, 0.270) * blue * blue;
                float glow = max(pink * pink, blue * blue) * edge;
                gl_FragColor = gray ? vec4(.52, .24, .84, glow * .26) : vec4(color * edge, 1.0);
            }
        `,
    });
    return new T.Mesh(new T.PlaneGeometry(width, height), material);
}

export async function makePhoto(T, models, reduce) {
    const [her, him, camera] = await Promise.all([
        models.prop('sandra', 1.6, true, { outline: false }),
        models.james('james-j4', 1.62, false, 'half'),
        models.prop('a7rv', .27, false),
    ]);
    const root = new T.Group();
    const rig = rigHer(T, her);
    const v = () => new T.Vector3();
    her.position.set(.34, 0, -.25);
    her.rotation.y = -.28;
    // From the front he works beside her, opened up to the lens so his face is in the shot. The side and
    // back angles were framed over his shoulder, so there he steps out in front of her again.
    const MARKS = { front: [-.73, -.32, 1.10], over: [-.61, .56, Math.atan2(.95, -.81)] };
    let mark = 'front';
    function stand(name) {
        mark = name;
        const [x, z, turn] = MARKS[name];
        him.man.position.set(x, 0, z);
        him.man.rotation.y = turn;
    }
    stand(mark);
    him.pose('shootUp');
    root.add(her, him.man, camera);
    root.updateMatrixWorld(true);

    function aimCamera() {
        const hands = him.B.LeftHand.getWorldPosition(v()).add(him.B.RightHand.getWorldPosition(v())).multiplyScalar(.5);
        camera.position.copy(root.worldToLocal(hands));
        camera.position.y -= .06;
        camera.rotation.y = Math.atan2(her.position.x - camera.position.x, her.position.z - camera.position.z);
    }
    aimCamera();

    const backdrop = lightPools(T, 4.3, 3.3, false);
    backdrop.position.set(.08, .98, -.83);
    backdrop.renderOrder = -2;
    root.add(backdrop);
    const floor = lightPools(T, 3.8, 3.1, true);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(.09, -.013, -.14);
    floor.renderOrder = -1;
    root.add(floor);
    const lightColors = ['#ff489f', '#47c9ff'];
    const lights = [-.9, .99].map((x, index) => {
        const color = lightColors[index];
        const light = new T.PointLight(color, 3.4, 3.6, 1.6);
        // The pink one stands off him, so it colours the hood's edge and leaves his skin its own colour.
        light.position.set(index ? x : -1.62, 1.35, index ? .1 : -.25);
        root.add(light);
        return light;
    });

    let watching = false;
    const tick = rig && makeShoot(T, {
        rig, poseHim: him.pose, aimCamera, flashAt: camera, reduce, watching: () => watching, onFlash: flashScreen,
    });
    return {
        root, subjects: [her, him.man, camera],
        setTheme(gray) {
            for (const { material } of [backdrop, floor]) {
                material.uniforms.gray.value = gray;
                material.blending = gray ? T.NormalBlending : T.AdditiveBlending;
            }
            lights.forEach((light, index) => light.color.set(gray ? '#af75ff' : lightColors[index]));
        },
        update(t, isWatching, shot) {
            watching = isWatching;
            const next = shot === 'side' || shot === 'back' ? 'over' : 'front';
            if (next !== mark) {
                // The cut between marks is hidden by the camera's own flash.
                stand(next);
                him.man.updateMatrixWorld(true);
                aimCamera();
                if (isWatching && !reduce) flashScreen();
            }
            tick?.(t);
        },
        setVisible(visible) {
            root.visible = visible;
            // Lights below an invisible ancestor are skipped. Disable flash effects on exit as well.
            watching = false;
        },
    };
}

export function savePhoto(canvas, theme) {
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    const ctx = copy.getContext('2d');
    if (theme === 'gray') {
        const ground = ctx.createLinearGradient(0, 0, 0, copy.height);
        ground.addColorStop(0, '#8a8d94');
        ground.addColorStop(1, '#c9cbd0');
        ctx.fillStyle = ground;
        ctx.fillRect(0, 0, copy.width, copy.height);
    }
    ctx.drawImage(canvas, 0, 0);
    const unit = Math.max(copy.width, copy.height) / 100;
    ctx.font = `900 italic ${unit * 3}px Archivo, sans-serif`;
    ctx.fillStyle = '#ff3d9a';
    ctx.fillRect(unit * 1.5, copy.height - unit * 7, ctx.measureText('JAMES').width + unit * 2, unit * 4);
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#05040c';
    ctx.fillText('JAMES', unit * 2.5, copy.height - unit * 3.4);
    ctx.fillStyle = theme === 'gray' ? '#222127' : '#fff';
    ctx.font = `600 ${unit * 1.4}px "JetBrains Mono", monospace`;
    ctx.fillText('jamesdare.com', unit * 1.5, copy.height - unit);
    copy.toBlob((blob) => {
        if (!blob) return;
        const file = new File([blob], 'james-jamesdare.png', { type: 'image/png' });
        if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
            navigator.share({ files: [file] }).catch(() => {});
            return;
        }
        const url = URL.createObjectURL(file);
        Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, 'image/png');
}
