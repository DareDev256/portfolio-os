const WALL_Z = -.62;

function panel(T, color, geometry = new T.PlaneGeometry(1, 1)) {
    return new T.Mesh(geometry, new T.MeshBasicMaterial({ color }));
}

function texture(T, width, height, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    paint(canvas.getContext('2d'), width, height);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    return map;
}

export async function makeWork(T) {
    const root = new T.Group();
    const wall = panel(T, '#fff');
    wall.material.map = texture(T, 768, 480, (ctx, w, h) => {
        ctx.fillStyle = '#08080b';
        ctx.fillRect(0, 0, w, h);
        const light = ctx.createRadialGradient(w * .24, h * .29, 0, w * .25, h * .36, h * .68);
        light.addColorStop(0, '#332519'); light.addColorStop(.55, '#16131a'); light.addColorStop(1, '#040406');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#74728121';
        ctx.strokeRect(w * .045, h * .042, w * .91, h * .90);
        for (let x = w * .10; x < w; x += w * .12) {
            ctx.beginPath(); ctx.moveTo(x, h * .045); ctx.lineTo(x, h * .943); ctx.stroke();
        }
        ctx.fillStyle = '#060608';
        ctx.fillRect(0, h * .943, w, h * .057);
    });
    const plaque = panel(T, '#fff');
    plaque.material.map = await new T.TextureLoader().loadAsync('/assets/studio/wall/gold-face.webp');
    plaque.material.map.colorSpace = T.SRGBColorSpace;
    plaque.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
            #include <map_fragment>
            float spot = 1. - smoothstep(.10, .72, length((vMapUv - vec2(.48, .73)) * vec2(1., .77)));
            diffuseColor.rgb *= vec3(1.1, 1., .8) * (.70 + spot * .47);
        `);
    };
    const frame = panel(T, '#95713d', new T.BoxGeometry(1, 1, .045));
    const screen = panel(T, '#20172c', new T.BoxGeometry(1, 1, .075));
    root.add(wall, frame, plaque, screen);
    return {
        root,
        fit(place, w, h, phone, view) {
            place(wall, w / 2, h / 2, w * 1.14, h * 1.02, WALL_Z);
            const tall = phone ? Math.min(h * .192, 170) : Math.min(h * .425, w * .29);
            const x = phone ? w * .5 : Math.max(tall * .49 + 34, view[0] - view[2] / 2 - w * .135);
            const y = phone ? view[1] - view[3] / 2 - tall / 2 - 18 : view[1] - tall * .03;
            place(frame, x, y, tall * .81 + 8, tall + 8, -.29);
            place(plaque, x, y, tall * .80, tall, -.25);
            place(screen, ...view.slice(0, 4).map((value, i) => i > 1 ? value + 21 : value), -.31);
        },
    };
}

export function makeComputer(T) {
    const root = new T.Group();
    const chassis = panel(T, '#211a2d', new T.BoxGeometry(1, 1, .14));
    const stem = panel(T, '#181421', new T.BoxGeometry(1, 1, .18));
    const base = panel(T, '#241a33', new T.BoxGeometry(1, 1, .27));
    const light = panel(T, '#be91ff');
    const wall = panel(T, '#fff');
    wall.material.map = texture(T, 640, 480, (ctx, w, h) => {
        const falloff = ctx.createRadialGradient(w * .5, h * .58, 10, w * .5, h * .54, h * .67);
        falloff.addColorStop(0, '#221730'); falloff.addColorStop(.6, '#0c0912'); falloff.addColorStop(1, '#000');
        ctx.fillStyle = falloff;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#8355ad2e';
        const seam = h * .81;
        ctx.beginPath(); ctx.moveTo(0, seam); ctx.lineTo(w, seam); ctx.stroke();
        for (let i = -5; i <= 5; i++) {
            ctx.beginPath(); ctx.moveTo(w * .5 + i * 29, seam); ctx.lineTo(w * .5 + i * 118, h); ctx.stroke();
        }
    });
    root.add(wall, stem, base, chassis, light);
    return {
        root,
        fit(place, w, h, phone, [x, y, width, height]) {
            const border = phone ? 14 : 33, stemHeight = phone ? 49 : 72;
            const bottom = y + height * .5;
            place(wall, w / 2, h / 2, w * 1.23, h * 1.1, WALL_Z);
            place(chassis, x, y + 4, width + border, height + border + 9, -.31);
            place(stem, x, bottom + stemHeight * .60, width * .17, stemHeight, -.27);
            place(base, x, bottom + stemHeight + 10, width * .47, phone ? 11 : 18, -.22);
            place(light, x + width * .444, bottom + border * .40 + 5, phone ? 13 : 23, 2, -.23);
        },
    };
}
