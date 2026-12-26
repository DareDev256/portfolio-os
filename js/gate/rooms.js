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

function wallTheme(wall) {
    const gray = { value: 0 };
    wall.material.onBeforeCompile = (shader) => {
        shader.uniforms.grayWall = gray;
        shader.fragmentShader = 'uniform float grayWall;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
            #include <map_fragment>
            float luminance = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
            vec3 neutral = vec3(.27, .28, .30) + luminance * 2.2;
            diffuseColor.rgb = mix(diffuseColor.rgb, neutral, grayWall);
        `);
    };
    return (useGray) => { gray.value = Number(useGray); };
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
    // One frame, and what is in it belongs to the piece that is open: the gold plaque for the films, the
    // game's own cover for a game. A small product stands on a stone in its place.
    const plaque = panel(T, '#fff'), gold = { value: 1 }, loader = new T.TextureLoader(), pictures = new Map();
    const picture = (url) => {
        if (!pictures.has(url)) pictures.set(url, loader.loadAsync(url).then((map) => {
            map.colorSpace = T.SRGBColorSpace;
            return map;
        }));
        return pictures.get(url);
    };
    const GOLD = '/assets/studio/wall/gold-face.webp';
    plaque.material.map = await picture(GOLD);
    plaque.material.onBeforeCompile = (shader) => {
        shader.uniforms.uGold = gold;
        shader.fragmentShader = `uniform float uGold;\n${shader.fragmentShader.replace('#include <map_fragment>', `
            #include <map_fragment>
            float spot = 1. - smoothstep(.10, .72, length((vMapUv - vec2(.48, .73)) * vec2(1., .77)));
            diffuseColor.rgb *= mix(vec3(.80 + spot * .26), vec3(1.1, 1., .8) * (.70 + spot * .47), uGold);
        `)}`;
    };
    const frame = panel(T, '#95713d', new T.BoxGeometry(1, 1, .045));
    const screen = panel(T, '#20172c', new T.BoxGeometry(1, 1, .075));
    root.add(wall, frame, plaque, screen);
    // The Nin corner stands where the frame hangs. It is only fetched when someone opens Nin.
    let shrine = null, toys = null, corner = null, bounds = null, bare = false;
    const stand = () => {
        if (!corner) return;
        const { unit, x, foot, tall, spots } = corner;
        for (const each of [shrine, toys]) if (each) {
            each.root.position.set(x, foot, -.12);
            each.root.scale.setScalar(tall * unit);
            each.root.userData.size = tall * unit;
        }
        shrine?.setSpots(...spots);
    };
    // What is on the wall, what should be, and how far the one that is there has come out (0 to 1).
    const plain = { map: plaque.material.map, plaque: true };
    let shown = plain, wanted = plain, amount = 1, open = true;
    const hangFrame = () => {
        if (!bounds || !shown?.map) return;
        const { place, x, y, tall, wide } = bounds, { width: w, height: h } = shown.map.image;
        const across = Math.min(tall * w / h, wide), high = across * h / w;
        place(frame, x, y, across + 8, high + 8, -.29);
        place(plaque, x, y, across, high, -.25);
        frame.material.color.set(shown.plaque ? '#95713d' : '#2b2433');
    };
    const wear = (next) => {
        shown = next;
        toys?.show(next?.figure ?? null);
        if (!next?.map) return;
        plaque.material.map = next.map;
        gold.value = Number(!!next.plaque);
        hangFrame();
    };
    return {
        root, plaque,
        get shrine() { return shrine; },
        setShrine(made) { shrine = made; root.add(made.root); stand(); },
        get toys() { return toys; },
        setToys(made) { toys = made; root.add(made.root); stand(); },
        /** Choose what belongs beside this piece. A file that does not load leaves the wall bare, never the wrong thing. */
        async choose(wall) {
            const mine = wanted = wall?.plaque ? plain : {};
            if (wall?.poster) mine.map = await picture(wall.poster).catch(() => null);
            if (wall?.figure) mine.figure = await toys?.load(wall.figure);
        },
        /** The wall is cleared at once, under the smoke, while Rogue is standing there. */
        hang(up) {
            open = up;
            if (up || (!shown && !amount)) return;
            amount = 0;
            wear(null);
        },
        /** One thing swings away edge-on before the next swings in, so there are never two. */
        update(time, dt, still) {
            const ready = open && (wanted.map || wanted.figure) ? wanted : null;
            if (shown !== ready) {
                amount = still || !shown ? 0 : Math.max(0, amount - dt / .13);
                if (!amount) wear(ready);
            } else if (shown) amount = still ? 1 : Math.min(1, amount + dt / .34);
            const out = 1 - (1 - amount) ** 3;
            plaque.visible = frame.visible = !bare && !!shown?.map && amount > .001;
            plaque.rotation.y = frame.rotation.y = (1 - out) * -Math.PI / 2;
            toys?.update(time, shown?.figure && !bare ? out : 0);
            return amount > 0 && amount < 1;
        },
        setTheme: wallTheme(wall),
        fit(place, w, h, phone, view) {
            place(wall, w / 2, h / 2, w * 1.14, h * 1.02, WALL_Z);
            // On a phone it hangs between the menu words (they end near 138) and the window, whatever is left there.
            const room = view[1] - view[3] / 2 - 156;
            // Under 60 px there is nothing worth looking at, so the picture in the window has the space to itself.
            bare = phone && room < 60;
            const tall = phone ? Math.max(64, Math.min(h * .192, 170, room)) : Math.min(h * .425, w * .29);
            const x = phone ? w * .5 : Math.max(tall * .49 + 34, view[0] - view[2] / 2 - w * .135);
            const y = phone ? view[1] - view[3] / 2 - tall / 2 - 18 : view[1] - tall * .03;
            // A wide picture keeps to the space between the edge of the screen and the window.
            bounds = { place, x, y, tall, wide: phone ? w - 96 : 2 * Math.min(x - 30, view[0] - view[2] / 2 - x - 34) };
            place(plaque, x, y, tall * .80, tall, -.25);
            // Same foot as the plaque, a little nearer, and never wider than the room beside the window.
            const unit = plaque.scale.y / tall;
            // Where he stands, and where he turns up after a swap: the far side of the stone, or on a phone the open floor beside it.
            corner = { unit, x: plaque.position.x, foot: plaque.position.y - plaque.scale.y / 2, tall: tall * (phone ? .84 : .92),
                spots: phone ? [[-.17, .10, .12], [.80, 0, .22]] : [[-.21, .10, .12], [.17, .10, .15]] };
            stand();
            hangFrame();
            place(screen, ...view.slice(0, 4).map((value, i) => i > 1 ? value + 21 : value), -.31);
        },
    };
}

export function makeComputer(T, figure) {
    const root = new T.Group();
    const chassis = panel(T, '#35303e', new T.BoxGeometry(1, 1, .14));
    const wall = panel(T, '#fff');
    wall.material.map = texture(T, 960, 640, (ctx, w, h) => {
        const floor = h * .91;
        ctx.fillStyle = '#100f14';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < floor; y += 117) {
            for (let x = -120; x < w; x += 241) {
                const left = x + (y % 2) * 83;
                const tone = 26 + Math.round(7 * Math.sin(x * .024 + y));
                ctx.fillStyle = `rgb(${tone}, ${tone - 1}, ${tone + 5})`;
                ctx.fillRect(left + 2, y + 2, 237, 113);
                ctx.fillStyle = '#90879c20';
                ctx.fillRect(left + 2, y + 2, 237, 1);
                for (const inset of [11, 227]) {
                    ctx.fillStyle = '#0e0c12';
                    ctx.beginPath();
                    ctx.arc(left + inset, y + 12, 2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
        for (let i = 0; i < 9500; i++) {
            const x = (i * 193 + i * i * 7) % w;
            const y = (i * 63 + i * i * 13) % floor;
            ctx.fillStyle = i % 2 ? '#d5c7ea11' : '#00000029';
            ctx.fillRect(x, y, 1 + i % 3, 1);
        }
        ctx.fillStyle = '#08070b';
        ctx.fillRect(0, floor, w, h - floor);
        ctx.fillStyle = '#665a733c';
        ctx.fillRect(0, floor, w, 2);
        const light = ctx.createRadialGradient(w * .60, h * .43, h * .08, w * .56, h * .48, h * .75);
        light.addColorStop(0, '#7438a750');
        light.addColorStop(.55, '#46245e23');
        light.addColorStop(1, '#000a');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, w, h);
    });
    const status = panel(T, '#b88aff');
    // The glass starts black. Fading it out cuts a hole in the canvas, so the page running behind shows
    // through and anyone standing in front of the monitor still covers it.
    const glass = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#000', transparent: true, blending: T.NoBlending }));
    glass.renderOrder = -1;
    figure.pose('wall');
    figure.man.rotation.y = .10;
    root.add(wall, chassis, glass, status, figure.man);
    return {
        root, figure, chassis, glass,
        setTheme: wallTheme(wall),
        fit(place, w, h, phone, [x, y, width, height], open = 0) {
            const border = phone ? 12 : 23;
            place(wall, w / 2, h / 2, w * 1.17, h * 1.04, WALL_Z);
            place(chassis, x, y + 2, width + border, height + border + 4, -.31);
            place(glass, x, y, width, height, -.236);
            place(status, x + width * .43, y + height * .5 + border * .37, phone ? 10 : 19, 2, -.19);
            const size = phone ? Math.min(.41, w / h * .90) * (1 - .13 * open) : .98;
            place(figure.man, phone ? w * .24 : w * (.22 - .125 * open), h * (phone ? .889 : .846), 1, 1, WALL_Z + size * .34);
            figure.man.scale.setScalar(size);
        },
    };
}
