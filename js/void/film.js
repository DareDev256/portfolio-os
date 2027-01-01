/* When nobody touches anything for a while the eye goes for a walk of its own: past his plaque, under the pi, and up to the hood, in one go.
 * Then it is dark (storm.js). It only moves the picture that is drawn. Where things hang is still worked out from where the eye rests, so that
 * whoever touches the page has it back as it was. */
const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
export const WAIT = 20;
/** When the eye is where. `up` is on his face, and it goes on creeping closer until it is dark. */
export const TIMES = { rest: 0, plaque: 5, under: 9.5, across: 13, face: 17.2, close: 20.4, end: 22.5 }, LEAVES = 1.1;
/** A smooth line through points that are not equally far apart in time. `at(i)` is the i-th of `times`, as [x, y, z]. */
export function along(times, points, t) {
    const last = times.length - 1; if (t <= times[0]) return points[0]; if (t >= times[last]) return points[last];
    let i = 0; while (t > times[i + 1]) i++;
    const long = times[i + 1] - times[i], k = (t - times[i]) / long, k2 = k * k, k3 = k2 * k;
    const slope = (n, axis) => (n <= 0 || n >= last ? 0 : (points[n + 1][axis] - points[n - 1][axis]) / (times[n + 1] - times[n - 1]));
    return [0, 1, 2].map((axis) => (2 * k3 - 3 * k2 + 1) * points[i][axis] + (k3 - 2 * k2 + k) * long * slope(i, axis) + (3 * k2 - 2 * k3) * points[i + 1][axis] + (k3 - k2) * long * slope(i + 1, axis));
}
/** Where the eye is and what it looks at, all along. `gold` and `head` are where those are now, `far` is where the eye rests. */
export function shots({ far, gold: [gx, gy, gz], head: [hx, hy, hz], wide }) {
    const k = wide ? 1 : 1.55;
    return {
        eye: [[0, 0, far], [gx + (wide ? 1.5 : .9), gy + .35, gz + 5.2 * k], [wide ? -2.6 : -1.5, -3.5, 7.6 * k], [wide ? 2.4 : 1.4, -3.3, 6.6 * k], [hx + 1.15, hy - .55, hz + 4.3 * (wide ? 1 : 1.2)], [hx + .30, hy - .16, hz + 2.3 * (wide ? 1 : 1.2)], [hx + .06, hy - .05, hz + 1.55 * (wide ? 1 : 1.25)]],
        look: [[0, 0, 0], [gx + (wide ? .55 : .2), gy, gz], [.1, .5, 0], [hx * .7, hy * .62, 0], [hx, hy - .25, hz], [hx, hy - .04, hz], [hx, hy, hz]],
    };
}
export function makeFilm(T, { camera, lens, held = () => {} }) {
    const spot = new T.Vector3(), turn = new T.Quaternion(), was = { at: new T.Vector3(), turn: new T.Quaternion(), fov: 0 }, M = new T.Matrix4(), UP = new T.Vector3(0, 1, 0), goal = new T.Vector3(), times = Object.values(TIMES);
    const black = new T.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(0.,0.,0.,k);}' });
    const night = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new T.Mesh(new T.PlaneGeometry(2, 2), black);
    sheet.frustumCulled = false; night.add(sheet);
    let t = -1, k = 0, leaving = false, given = null;
    return {
        /** Somebody is watching a film: from its first moment until the page is as it was. */
        get on() { return t >= 0 && !leaving; }, get moves() { return k > 0; }, get time() { return t; }, night, flat,
        begin() { t = 0; k = 1; leaving = false; held(true); },
        /** Gives the page back: slowly when somebody touched it, at once when it is dark. */
        stop(now = false) { if (t < 0) return false; if (now) { t = -1; k = 0; leaving = false; } else if (!leaving) leaving = true; held(false); return true; },
        /** `where` says where things are now. True at the moment it should be dark. */
        update(dt, where) {
            if (t < 0) return false;
            const before = t; t += dt; given = where;
            if (leaving) { k = Math.max(0, k - dt / LEAVES); if (!k) { t = -1; leaving = false; } return false; }
            return before < TIMES.close && t >= TIMES.close;
        },
        /** Draw with the eye where the film has it. */
        through(draw) {
            if (t < 0 || !given) { draw(); return; }
            const { eye, look } = shots(given), s = ease(k);
            was.at.copy(camera.position); was.turn.copy(camera.quaternion); was.fov = camera.fov;
            spot.fromArray(along(times, eye, t)); goal.fromArray(along(times, look, t));
            turn.setFromRotationMatrix(M.lookAt(spot, goal, UP));
            camera.position.lerp(spot, s); camera.quaternion.slerp(turn, s); camera.fov = was.fov + (lens(t) - was.fov) * s; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
            draw(camera.position);
            camera.position.copy(was.at); camera.quaternion.copy(was.turn); camera.fov = was.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
        },
        /** Everything but him goes dark, `k` of the way. */
        dark(renderer, scene, amount) {
            if (amount < .004) return;
            black.uniforms.k.value = amount; renderer.render(night, flat); renderer.clearDepth();
            camera.layers.set(1); renderer.render(scene, camera); camera.layers.enableAll();
        },
    };
}
