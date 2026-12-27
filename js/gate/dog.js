// Stormy's bones. dog-moves.js says where her paws are and how she holds herself; here her body follows and her legs reach.
// All her bones rest straight, so a turn is a nod (x), a turn (y) or a lean (z), whichever bone it is.
import { solver } from './rig.js';
import { PAWS, makeStormy } from './dog-moves.js';

const LEGS = PAWS.map((name) => {
    const side = name.at(-1), front = name.startsWith('front');
    return { front, side, sign: side === 'L' ? 1 : -1, bones: (front ? ['arm', 'fore', 'hand', 'toe'] : ['thigh', 'shin', 'heel', 'claw']).map((part) => part + side), blade: front ? `blade${side}` : null };
});
/** Every bone the model has to bring. */
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'tongue1', 'tongue2', 'eyeL', 'eyeR', 'earL', 'earR', 'tail1', 'tail2', 'tail3', ...LEGS.flatMap(({ bones, blade }) => blade ? [blade, ...bones] : bones)];

/** What the shader draws on her eyes: how far the lids are down, and where the balls look. */
const makeSight = (T) => ({ gateLids: { value: 0 }, gateSight: { value: new T.Vector2() } });

/** Her eyes and the white line on her forehead. In the painted picture of her they are a smudge, so the shader draws them: blue, with a dark rim and a light in
 * them. The balls turn by themselves; the lids are drawn on them too and stay where they are on her face. */
export function giveEyes(mesh, bones, sight, radius = .0224) {
    const { material, skeleton } = mesh, before = material.onBeforeCompile, key = material.customProgramCacheKey.bind(material);
    const eye = (name) => { const { x, y, z } = bones[name].userData.home, n = skeleton.bones.indexOf(bones[name]); return { n: n.toFixed(1), at: `vec3(${[x, y, z].map((c) => c.toFixed(5)).join(', ')})` }; };
    const L = eye('eyeL'), R = eye('eyeR');
    material.onBeforeCompile = (shader, renderer) => {
        before(shader, renderer);
        Object.assign(shader.uniforms, sight);
        shader.vertexShader = 'varying vec4 gateEye;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
            #include <begin_vertex>
            // Which side she looks out of, or nought for the rest of her.
            gateEye = vec4(position - ${L.at}, abs(skinIndex.x - ${L.n}) < .5 ? 1. : 0.);
            if (abs(skinIndex.x - ${R.n}) < .5) gateEye = vec4(position - ${R.at}, -1.);
        `);
        shader.fragmentShader = 'varying vec4 gateEye; uniform float gateLids; uniform vec2 gateSight;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
            #include <map_fragment>
            // Her coat is a dark slate brown, and the lamps in here would bleach it. Her white chest may shine.
            float gateWhite = smoothstep(.13, .34, dot(diffuseColor.rgb, vec3(.30, .59, .11)));
            diffuseColor.rgb *= mix(vec3(.67, .625, .63), vec3(1.12), gateWhite);
            // The thin white line from her forehead to her nose, a little uneven, as she has it.
            float gateLine = gateHide.x + .0065 - .0022 * sin(gateHide.y * 96.) - .0012 * sin(gateHide.y * 231.), gateFine = fwidth(gateLine);
            float gateBlaze = (1. - smoothstep(-gateFine, gateFine, abs(gateLine) - (.0030 + .0022 * smoothstep(.668, .620, gateHide.y) + .0012 * sin(gateHide.y * 160.))))
                * smoothstep(.604, .614, gateHide.y) * (1. - smoothstep(.716, .738, gateHide.y)) * step(.38, gateHide.z);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .75, .70), .92 * gateBlaze);
            gateWhite = max(gateWhite, gateBlaze);
            float gateBall = step(.5, abs(gateEye.w)), gateLid = 0.;
            if (gateBall > .5) {
                vec3 e = gateEye.xyz / ${radius.toFixed(4)};
                // Her eyes look a little outward, as a dog's do.
                float off = length(normalize(e) - normalize(vec3(.16 * sign(gateEye.w), -.06, 1.))), grain = fwidth(off), soft = grain * .5 + .02;
                vec3 blue = mix(vec3(.40, .66, .88), vec3(.085, .23, .48), smoothstep(.20, .56, off));
                diffuseColor.rgb = mix(blue, vec3(.014, .022, .045), smoothstep(.58 - soft, .58 + soft, off));
                diffuseColor.rgb = mix(vec3(.010, .007, .008), diffuseColor.rgb, smoothstep(.27 - soft, .27 + soft, off));
                // The ball has turned under the lid, so this turns the point back to her face.
                e.yz = mat2(cos(gateSight.y), sin(gateSight.y), -sin(gateSight.y), cos(gateSight.y)) * e.yz;
                e.x = e.x * cos(gateSight.x) + e.z * sin(gateSight.x);
                float shine = length(e.xy - vec2(-.20, .26));
                // From across the room that light would be all there is to see of her eye, so it goes out before the blue does.
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .93, 1.), (1. - smoothstep(.13 - soft, .13 + soft, shine)) * (1. - smoothstep(.10, .30, grain)));
                float line = mix(.72 - e.x * e.x * .30, -.36 - e.x * e.x * .12, gateLids);
                // Shut, there is nothing left of the eye below that line either.
                gateLid = max(smoothstep(line - .06, line + .06, e.y), smoothstep(.90, 1., gateLids));
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105, .076, .064), gateLid);
                diffuseColor.rgb *= 1. - .85 * (1. - smoothstep(.03, .15, abs(e.y - line))) * smoothstep(.02, .25, gateLids);
            }
        `).replace('#include <emissivemap_fragment>', `
            #include <emissivemap_fragment>
            totalEmissiveRadiance *= 1. + 1.4 * gateWhite;
            totalEmissiveRadiance = mix(totalEmissiveRadiance, diffuseColor.rgb * mix(.62, emissive.r, gateLid), gateBall);
        `);
    };
    material.customProgramCacheKey = () => `${key()}-gate-eyes`;
}

export function rigStormy(T, group, model) {
    const B = {};
    model.traverse((node) => { if (node.isBone) B[node.name] = node; });
    // Where each joint is in the file, before anything turns.
    for (const name of BONES) if (B[name]) { const home = B[name].position.clone(); for (let up = B[name].parent; up?.isBone; up = up.parent) home.add(up.position); B[name].userData.home = home; }
    const missing = BONES.filter((name) => !B[name]);
    if (missing.length) throw new Error(`Stormy came without ${missing.join(', ')}`);
    const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { reach } = solver(T, B);
    // Where everything is while she stands: in her own space, from the floor up.
    group.updateMatrixWorld(true);
    const inside = group.matrixWorld.clone().invert(), at = (name, to = v()) => B[name].getWorldPosition(to).applyMatrix4(inside);
    const size = B.hips.parent.getWorldScale(v()).y / group.getWorldScale(v()).y;
    const rest = Object.fromEntries(Object.entries(B).map(([name, bone]) => [name, bone.position.clone()]));
    const hips = at('hips'), chest = at('chest'), long = Math.hypot(chest.y - hips.y, chest.z - hips.z), level = Math.atan2(chest.y - hips.y, chest.z - hips.z);
    for (const leg of LEGS) {
        const [upper, lower, ankle, toe] = leg.bones, a = at(ankle), t = at(toe), joint = at(lower);
        leg.toe = t;
        // All the way out, and a hair less: a leg is never quite straight.
        leg.most = (at(upper).distanceTo(joint) + joint.distanceTo(a)) * .995;
        leg.aim = v();
        // From the root of her toes to her wrist or her heel, and how steep that is.
        leg.foot = a.clone().sub(t);
        leg.steep = Math.atan2(leg.foot.y, -leg.foot.z);
    }
    const sight = makeSight(T), mind = makeStormy(LEGS.map(({ toe }) => [toe.x, toe.z]));
    const turned = new T.Quaternion(), whole = new T.Quaternion(), carried = new T.Quaternion(), X = v(1), target = v(), pole = v();
    const nod = (name, x, y = 0, z = 0) => B[name].rotation.set(x, y, z, 'YXZ');
    /** A bone that points where the room says, whatever the leg above it does. */
    function hold(name, pitch) {
        const bone = B[name];
        turned.copy(whole).multiply(carried.setFromAxisAngle(X, pitch));
        bone.quaternion.copy(bone.parent.getWorldQuaternion(carried).invert().multiply(turned));
    }

    /** How she holds herself from hips to nose. `sunk` is how far her chest and her hips have come down to her paws. */
    function body(o, sunk) {
        const { hips: H, chest: C } = B;
        // Her back is as long as it is: with her hips down and her shoulders up they come closer together.
        const rise = clamp((chest.y + o.chest - sunk[0]) - (hips.y + o.hip - sunk[1]), -long * .96, long * .96), slope = Math.asin(rise / long) - level;
        const z = chest.z + o.ahead - Math.cos(slope + level) * long;
        H.position.copy(rest.hips);
        H.position.x += o.x / size;
        H.position.y += (o.hip - sunk[1]) / size;
        H.position.z += (z - hips.z) / size;
        const back = -(slope + o.arch), front = -(slope - o.arch);
        nod('hips', back, o.yaw[0], o.roll[0]);
        nod('spine', (front - back) * .5, (o.yaw[1] - o.yaw[0]) * .5, (o.roll[1] - o.roll[0]) * .5);
        nod('chest', (front - back) * .5, (o.yaw[1] - o.yaw[0]) * .5, (o.roll[1] - o.roll[0]) * .5);
        const fat = 1 + o.breath;
        C.scale.set(fat, fat, 1);
        // Neck and head are told where to point in the room, not from her shoulders.
        nod('neck', -front - o.neck[0], o.neck[1] - o.yaw[1], o.neck[2] - o.roll[1]);
        B.neck.scale.set(1 / fat, 1 / fat, 1);
        nod('head', o.neck[0] - o.head[0], o.head[1], o.head[2] - o.neck[2]);
        nod('jaw', o.jaw);
        nod('tongue1', -o.tongue[1] * .5 + (1 - o.tongue[2]) * -.55, 0, o.tongue[0] * .4);
        nod('tongue2', -o.tongue[1], o.tongue[0] * .5, o.tongue[0] * .6);
        nod('earL', -o.ears[0] * .5, 0, -o.ears[0] * .55);
        nod('earR', -o.ears[1] * .5, 0, o.ears[1] * .55);
        // Her tail is a short curl: nearly all of it turns at the root.
        ['tail1', 'tail2', 'tail3'].forEach((name, i) => nod(name, (o.tail[i][0] - (i ? 0 : back * .4)) * [.55, .3, .2][i], o.tail[i][1] * [1.55, .6, .4][i]));
        for (const name of ['eyeL', 'eyeR']) nod(name, -o.eyes[1], o.eyes[0]);
        sight.gateLids.value = o.lids;
        sight.gateSight.value.set(o.eyes[0], -o.eyes[1]);
    }

    function pose(o) {
        LEGS.forEach((leg, i) => {
            // Up on its toes: the root of her toes stays and the rest of the foot turns about it. Lying down, a foot is flat up to its wrist or its heel.
            const paw = o.paws[i], { foot } = leg, flat = (leg.front ? paw.fold : paw.flat) * (leg.steep - .10), pitch = leg.pitch = paw.toes - flat, c = Math.cos(pitch), s = Math.sin(pitch);
            leg.aim.set(paw.x + foot.x, paw.y + leg.toe.y + foot.y * c - foot.z * s, paw.z + foot.y * s + foot.z * c);
            // The shoulder blade slides along with the leg and gives it the last of its reach.
            if (leg.front) nod(leg.blade, -clamp((paw.z - leg.toe.z) * 1.9, -.42, .42) * .62 - paw.fold * .25);
        });
        // Her legs are only so long. Where one would hang in the air, her body comes down until it stands: all the way when
        // she sits, only a little on the move, where the next step is on its way.
        const sunk = [0, 0], give = .018 + .10 * o.still ** 3;
        for (let look = 0; look < 4; look++) {
            body(o, sunk);
            group.updateMatrixWorld(true);
            inside.copy(group.matrixWorld).invert();
            const short = [0, 0];
            for (const leg of LEGS) {
                const top = at(leg.bones[0], target), across = Math.hypot(top.x - leg.aim.x, top.z - leg.aim.z), tall = Math.sqrt(Math.max(0, leg.most ** 2 - across ** 2));
                short[leg.front ? 0 : 1] = Math.max(short[leg.front ? 0 : 1], top.y - leg.aim.y - tall);
            }
            const down = sunk.map((s, i) => Math.min(give, s + short[i]));
            if (Math.max(down[0] - sunk[0], down[1] - sunk[1]) < .0006) break;
            sunk[0] = down[0]; sunk[1] = down[1];
        }
        group.getWorldQuaternion(whole);
        LEGS.forEach((leg, i) => {
            const paw = o.paws[i], { pitch } = leg, [upper, lower, ankle, toe] = leg.bones;
            if (leg.front) pole.set(leg.sign * (.12 + .30 * paw.fold), -.25 * paw.fold, -1);
            else pole.set(leg.sign * (.16 + .55 * paw.flat), .10 + .30 * paw.flat, 1);
            group.localToWorld(target.copy(leg.aim));
            // From how the leg stands in the file, every time: turned on from the last moment it would twist a little more each step.
            B[upper].quaternion.identity();
            B[lower].quaternion.identity();
            reach(B[upper], B[lower], B[ankle], target, pole.applyQuaternion(whole).normalize());
            hold(ankle, pitch + paw.curl);
            hold(toe, paw.air ? pitch * .4 + paw.curl * 1.5 : 0);
        });
    }

    return {
        B, mind, pose, sight,
        /** One moment: `place` is where she is and where she looks. */
        update(dt, place) {
            group.rotation.y = place.yaw;
            pose(mind.update(dt, place));
            return mind.out;
        },
    };
}
const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
