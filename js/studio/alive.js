/* alive.js: blinking and faces painted in the shader, head following the visitor, and library dances on his rig.
   Dances: Mesh2Motion human library (CC0 1.0), stored as world rotations from a T-pose. */

/* eyes in the model's own space: x forward, y up, z sideways */
const EYE = { y: 0.8345, z: 0.0415, h: 0.0115, w: 0.026, front: 0.045, brow: [0.0825, 0.9074, 0.004] };

const EYE_AT = `float side = vBind.z > 0. ? 1. : -1.;
                float lid = side > 0. ? uLid.x : uLid.y;
                vec2 e = vec2((vBind.z - side * ${EYE.z}) / ${EYE.w}, (vBind.y - ${EYE.y}) / ${EYE.h});
                float inside = step(${EYE.front}, vBind.x) * (1. - smoothstep(.95, 1.2, length(e * vec2(1., e.y > 0. ? .56 : .9))));
                bool shut = inside > 0. && (lid > .02 || uHappy > .5);`;

const FACES = { calm: [0, 0, 0], wink: [0, 1, 0], happy: [0, 0, 1], chill: [0.42, 0.42, 0] };

const BONES = {
    Hips: 'C_Hips', Spine: 'C_Spine', Spine1: 'C_Chest', Spine2: 'C_UpperChest', Neck: 'C_Neck', Head: 'C_Head',
};
for (const [mine, s] of [['Left', 'L'], ['Right', 'R']]) {
    Object.assign(BONES, {
        [mine + 'Shoulder']: s + '_Shoulder', [mine + 'Arm']: s + '_UpperArm', [mine + 'ForeArm']: s + '_LowerArm', [mine + 'Hand']: s + '_Hand',
        [mine + 'UpLeg']: s + '_UpperLeg', [mine + 'Leg']: s + '_LowerLeg', [mine + 'Foot']: s + '_Foot', [mine + 'ToeBase']: s + '_ToeBase',
    });
    for (const [f, t] of [['Thumb', 'Thumb'], ['Index', 'Index'], ['Middle', 'Middle'], ['Ring', 'Ring'], ['Pinky', 'Little']]) {
        for (const i of [1, 2, 3]) BONES[mine + 'Hand' + f + i] = s + '_' + t + i;
    }
}

function skinTone(T, skin) {
    const { position, uv } = skin.geometry.attributes, map = skin.material.map;
    let best = 0, dist = Infinity;
    for (let i = 0; i < position.count; i++) {
        const d = (position.getX(i) - EYE.brow[0]) ** 2 + (position.getY(i) - EYE.brow[1]) ** 2 + (position.getZ(i) - EYE.brow[2]) ** 2;
        if (d < dist) { dist = d; best = i; }
    }
    const c = document.createElement('canvas'); c.width = c.height = 9;
    const g = c.getContext('2d', { willReadFrequently: true }), img = map.image;
    g.drawImage(img, uv.getX(best) * img.width - 4, uv.getY(best) * img.height - 4, 9, 9, 0, 0, 9, 9);
    const px = g.getImageData(0, 0, 9, 9).data;
    const mid = [0, 1, 2].map((n) => { const v = []; for (let i = n; i < px.length; i += 4) v.push(px[i]); return v.sort((a, b) => a - b)[40] / 255; });
    return new T.Color().setRGB(mid[0], mid[1], mid[2], T.SRGBColorSpace);
}

/* the ink outline pokes through the eye sockets, so it steps aside while an eye is shut */
function openInk(uniforms, ink) {
    const before = ink.onBeforeCompile;
    ink.onBeforeCompile = (sh, r) => {
        before.call(ink, sh, r);
        Object.assign(sh.uniforms, uniforms);
        sh.vertexShader = 'varying vec3 vBind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind = position;');
        sh.fragmentShader = 'uniform vec2 uLid; uniform float uHappy; varying vec3 vBind;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            {
                ${EYE_AT}
                if (shut) discard;
            }`);
    };
    ink.customProgramCacheKey = () => 'james-ink';
    ink.needsUpdate = true;
}

export function bringAlive(T, me) {
    const uniforms = { uLid: { value: new T.Vector2() }, uHappy: { value: 0 }, uSkin: { value: skinTone(T, me.skin) } };
    const mat = me.skin.material, before = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
        before.call(mat, sh, r);
        Object.assign(sh.uniforms, uniforms);
        sh.vertexShader = 'varying vec3 vBind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind = position;');
        sh.fragmentShader = `uniform vec2 uLid; uniform float uHappy; uniform vec3 uSkin; varying vec3 vBind;\n` + sh.fragmentShader
            .replace('#include <map_fragment>', `#include <map_fragment>
            vec3 faceCol = diffuseColor.rgb;
            {
                ${EYE_AT}
                if (shut) {
                    float edge = mix(1.9, -.55, lid) - .28 * e.x * e.x;
                    float skinK = uHappy > .5 ? 1. : smoothstep(edge - .08, edge + .08, e.y);
                    float lineAt = uHappy > .5 ? .25 - .65 * e.x * e.x : edge;
                    float line = (1. - smoothstep(.08, .18, abs(e.y - lineAt))) * step(abs(e.x), .88);
                    faceCol = mix(faceCol, uSkin, skinK * inside);
                    faceCol = mix(faceCol, vec3(.018, .008, .006), line * inside);
                }
                diffuseColor.rgb = faceCol;
            }`)
            .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= faceCol;');
    };
    mat.customProgramCacheKey = () => 'james-face';
    mat.needsUpdate = true;
    openInk(uniforms, me.ink);

    /* the rig at rest, for dances */
    me.reset();
    me.man.updateMatrixWorld(true);
    const depth = (b) => { let d = 0; while (b.parent) { b = b.parent; d++; } return d; };
    const list = Object.entries(me.B).sort((a, b) => depth(a[1]) - depth(b[1]));
    const at = (n) => me.B[n].getWorldPosition(new T.Vector3());
    const align = {};
    for (const [side, x] of [['Left', 1], ['Right', -1]]) {
        const to = (a, b, dir) => new T.Quaternion().setFromUnitVectors(at(b).sub(at(a)).normalize(), dir);
        align[side + 'Arm'] = to(side + 'Arm', side + 'ForeArm', new T.Vector3(x, 0, 0));
        align[side + 'ForeArm'] = to(side + 'ForeArm', side + 'Hand', new T.Vector3(x, 0, 0));
        align[side + 'UpLeg'] = to(side + 'UpLeg', side + 'Leg', new T.Vector3(0, -1, 0));
        align[side + 'Leg'] = to(side + 'Leg', side + 'Foot', new T.Vector3(0, -1, 0));
    }
    const rest = new Map(list.map(([n, b]) => [n, { b, local: b.quaternion.clone(), world: b.getWorldQuaternion(new T.Quaternion()), align: align[n] || (/Hand/.test(n) ? align[n.replace(/Hand.*/, 'ForeArm')] : null) }]));
    const nameOf = new Map(list.map(([n, b]) => [b, n]));
    const hips = me.B.Hips, hipLocal = hips.position.clone(), parentQ = hips.parent.getWorldQuaternion(new T.Quaternion()), parentS = hips.parent.getWorldScale(new T.Vector3()).x;
    const toeRest = Math.min(at('LeftToeBase').y, at('RightToeBase').y) - me.man.position.y;

    const D = new T.Quaternion(), D2 = new T.Quaternion(), q = new T.Quaternion(), off = new T.Vector3(), world = new Map();
    /* clip pose at time t (seconds), faded in from the pose already on the rig by weight w */
    function dance(clip, t, w, floor) {
        const f = (t * clip.fps) % clip.frames, i = Math.floor(f), j = (i + 1) % clip.frames, u = f - i;
        for (const [n, r] of rest) {
            const parent = nameOf.get(r.b.parent);
            const pq = parent ? world.get(parent) : parentQ;
            const arr = clip.rot['J_Bip_' + BONES[n]];
            let wq;
            if (arr) {
                D.fromArray(arr, i * 4).normalize().slerp(D2.fromArray(arr, j * 4).normalize(), u);
                wq = (world.get(n) || new T.Quaternion()).copy(D);
                if (r.align) wq.multiply(r.align);
                wq.multiply(r.world);
            } else wq = (world.get(n) || new T.Quaternion()).copy(pq).multiply(r.local);
            world.set(n, wq);
            q.copy(pq).invert().multiply(wq).normalize();
            r.b.quaternion.slerp(q, w);
        }
        off.fromArray(clip.hips[i]).lerp(new T.Vector3().fromArray(clip.hips[j]), u).multiplyScalar(me.hipY).applyQuaternion(q.copy(parentQ).invert()).divideScalar(parentS).add(hipLocal);
        hips.position.lerp(off, w);
        me.man.position.y = floor;
        me.man.updateMatrixWorld(true);
        me.man.position.y = floor + (toeRest - (Math.min(at('LeftToeBase').y, at('RightToeBase').y) - floor));
    }

    /* blinks on his own clock; a chosen face holds until changed */
    let want = 'calm', next = 2200, since = -1;
    function eyes(ms, still) {
        const [l, r, happy] = FACES[want];
        let blink = 0;
        if (!still && ms > next) { since = ms; next = ms + 2400 + Math.random() * 3200; }
        if (since >= 0) { const k = (ms - since) / 170; if (k >= 1) since = -1; else blink = Math.sin(Math.PI * k); }
        const v = uniforms.uLid.value, rate = still ? 1 : 0.35;
        v.x += (l - v.x) * rate; v.y += (r - v.y) * rate;
        uniforms.uHappy.value = happy;
        v.x = Math.max(v.x, blink); v.y = Math.max(v.y, blink);
    }

    /* turn head and neck toward (yaw, pitch), added on top of whatever pose is on */
    const turn = new T.Quaternion(), e = new T.Euler(), pw = new T.Quaternion();
    function look(yaw, pitch) {
        for (const [n, share] of [['Neck', 0.4], ['Head', 0.6]]) {
            const b = me.B[n];
            b.parent.getWorldQuaternion(pw);
            turn.setFromEuler(e.set(pitch * share, yaw * share, 0, 'YXZ'));
            b.quaternion.premultiply(pw).premultiply(turn).premultiply(pw.invert());
        }
    }

    return { dance, eyes, look, face: (name) => { want = name; } };
}
