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

/** His way along the tops of the row of pictures to his stone, in the stone's own units. He leaps from the one that was picked,
 *  over every second one, and runs on the others. Null if the row is too short to be worth it. */
export function ledgeRun({ x, y, step }, stone, foot, unit, perch) {
    const at = (px) => (px - stone) / unit, up = (foot - y) / unit, wide = step / unit, [mark, high, near] = perch, from = at(x), last = mark - .78;
    if (last - from < 1.4 || Math.abs(up) > 1) return null;
    const stops = [];
    for (let here = from, leap = true; here < last - .01; leap = !leap) {
        // A leap is as long as it is worth: two pictures if they are narrow. What is left over at the end is run.
        const was = here, next = here + wide * (leap ? Math.max(1, Math.round(1.05 / wide)) : Math.max(1, Math.round(.62 / wide)));
        here = next > last - .2 ? last : next;
        stops.push([here, up, near, leap && here - was > .7 && here - was < 1.65 ? 'hop' : 'run']);
    }
    return [[from, up, near], [...stops, [mark, high, near, 'land']]];
}

/** The long way, for when he makes an entrance: over his own stone, up the edge of the window as if it were a wall, and back
 *  onto the stone, turning over in the air. `stops` are the ones from `ledgeRun`, `edge` is where the page ends, in the
 *  stone's own units. Null where there is no room for it. */
export function wallRun(stops, edge) {
    const [mark, high, near] = stops.at(-1), [, up] = stops[0], foot = edge - .38;
    // He leans into his run, and nothing of him may leave the window.
    if (foot - mark < .62 || foot - mark > 1.7) return null;
    return [...stops.slice(0, -1), [foot, up, near, 'hop'], [edge, up + .84, near, 'wall'], [mark, high, near, 'land', .30]];
}

/** Where a small figure stands: on the empty floor under the words, over the row of pictures, never on the film it belongs to.
 *  With its stone it is about .82 of its scale high. Where the words need the column there is no place for it (null). */
export function nookFor({ nook, ledge, height }, foot) {
    if (!nook) return null;
    const ground = ledge ? Math.min(foot, ledge.y - 26) : foot, room = Math.min(ground - nook.top - 24, nook.width * .58, height * .36);
    return room >= 92 ? { x: nook.left + nook.width * .5, foot: ground, tall: room / .82 } : null;
}

/** What stands in front of the wall at Work: the gold plaque for the films, the ninja for Nin, a small figure for a product.
 *  The wall itself is in wall.js, and the page says where it goes. */
export async function makeWork(T) {
    const root = new T.Group();
    const plaque = panel(T, '#fff'), frame = panel(T, '#95713d', new T.BoxGeometry(1, 1, .045));
    const map = await new T.TextureLoader().loadAsync('/assets/studio/wall/gold-face.webp');
    map.colorSpace = T.SRGBColorSpace;
    plaque.material.map = map;
    plaque.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
            #include <map_fragment>
            float spot = 1. - smoothstep(.10, .72, length((vMapUv - vec2(.48, .73)) * vec2(1., .77)));
            diffuseColor.rgb *= vec3(1.1, 1., .8) * (.70 + spot * .47);
        `);
    };
    const disc = new T.Group();
    disc.add(frame, plaque);
    root.add(disc);
    // The Nin corner is only fetched when someone opens Nin.
    let shrine = null, toys = null, corner = null;
    const stand = () => {
        if (!corner) return;
        const { unit, foot, spots, rogue, toy } = corner;
        for (const [each, place] of [[shrine, rogue], [toys, toy]]) if (each && place) {
            each.root.position.set(place.x, place.foot ?? foot, -.12);
            each.root.scale.setScalar(place.tall * unit);
            each.root.userData.size = place.tall * unit;
        }
        shrine?.setSpots(...spots);
    };
    // What stands there, what should, and how far the one that is there has come out (0 to 1). On a phone the picture has
    // nothing in front of it but the ninja, whose piece it is.
    let shown = null, wanted = {}, amount = 0, open = true, clear = false;
    const wear = (next) => { shown = next; toys?.show(next?.figure ?? null); stand(); };
    return {
        root, plaque,
        get shrine() { return shrine; },
        setShrine(made) { shrine = made; root.add(made.root); stand(); },
        get toys() { return toys; },
        setToys(made) { toys = made; root.add(made.root); stand(); },
        /** Choose what belongs beside this piece. A file that does not load leaves the floor empty, never the wrong thing. */
        async choose(thing) {
            const mine = wanted = thing?.plaque ? { plaque: true } : {};
            if (!thing?.figure) return;
            mine.figure = await toys?.load(thing.figure);
        },
        /** The floor is cleared at once, under the smoke, while the ninja is standing there. */
        hang(up) {
            open = up;
            if (up || (!shown && !amount)) return;
            amount = 0;
            wear(null);
        },
        /** One thing swings away edge-on before the next swings in, so there are never two. */
        update(time, dt, still) {
            const ready = open && !clear && (wanted.plaque || (wanted.figure && corner?.toy)) ? wanted : null;
            if (shown !== ready) {
                amount = still || !shown ? 0 : Math.max(0, amount - dt / .13);
                if (!amount) wear(ready);
            } else if (shown) amount = still ? 1 : Math.min(1, amount + dt / .34);
            const out = 1 - (1 - amount) ** 3;
            disc.visible = !!shown?.plaque && amount > .001;
            disc.rotation.y = (1 - out) * -Math.PI / 2 - .16;
            toys?.update(time, shown?.figure ? out : 0);
            return amount > 0 && amount < 1;
        },
        /** `hole` is the picture's place on the page: the ninja and the plaque stand at its lower right, on the floor in front of it.
         *  `hole.ledge` is the upper edge of the row of pictures under it: where his is, how far apart they are, and how high.
         *  `hole.edge` is where the window ends: he runs up it a foot's width inside, so nothing of him is cut off.
         *  `hole.nook` is the empty floor under the words, where a small figure hides nothing of the film it belongs to. */
        fit(place, phone, hole) {
            clear = phone;
            const tall = hole.height * (phone ? .46 : .42), foot = hole.top + hole.height + (phone ? -5 : 16);
            const x = hole.left + hole.width - tall * (phone ? .52 : .60) - (phone ? 6 : 26);
            const { width: w, height: h } = map.image, high = tall * .66, across = high * w / h;
            place(disc, hole.left + hole.width - across * .5 - (phone ? 12 : 30), foot - high / 2 - 4, 1, 1, -.25);
            const unit = disc.scale.y;
            disc.scale.setScalar(1);
            frame.scale.set((across + 8) * unit, (high + 8) * unit, 1);
            plaque.scale.set(across * unit, high * unit, 1);
            plaque.position.z = .03;
            const at = new T.Object3D();
            place(at, x, foot, 1, 1, -.12);
            // His mark on the stone, and the far side of the picture, where he comes running from.
            // The ninja is there the whole time his piece is up, so he is smaller than a figure and nearer the edge of the picture.
            const size = phone ? 1 : .84, far = hole.width - tall * size * .60 - 6, stone = hole.left + far, perch = [-.23, .10, .10];
            const along = hole.ledge && ledgeRun(hole.ledge, stone, foot, tall * size, perch), show = along && wallRun(along[1], (hole.edge - 22 - stone) / (tall * size));
            const over = (px) => at.position.x + (px - x) * at.scale.y;
            const spot = nookFor(hole, foot);
            corner = {
                unit: at.scale.y, foot: at.position.y,
                rogue: { x: over(hole.left + far), tall: tall * size }, spots: along ? [perch, ...along, show] : [perch, [-far / (tall * size) + .64, 0, .20]],
                toy: spot && { x: over(spot.x), tall: spot.tall, foot: at.position.y + (foot - spot.foot) * at.scale.y },
            };
            stand();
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
