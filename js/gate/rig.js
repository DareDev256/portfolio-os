// Two-bone limb solver shared by every rigged figure on the stage (Mixamo bone names).
export function solver(T, B) {
    const at = (bone) => bone.getWorldPosition(new T.Vector3());

    function aim(bone, child, direction) {
        const to = at(child).sub(at(bone)).normalize();
        const q = new T.Quaternion().setFromUnitVectors(to, direction.clone().normalize());
        q.multiply(bone.getWorldQuaternion(new T.Quaternion()));
        bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
    }
    function reach(a, b, c, target, pole) {
        const base = at(a), elbow = at(b);
        const l1 = base.distanceTo(elbow), l2 = elbow.distanceTo(at(c));
        const u = target.clone().sub(base);
        const d = T.MathUtils.clamp(u.length(), Math.abs(l1 - l2) + .001, l1 + l2 - .001);
        u.normalize();
        const cosine = (l1 ** 2 + d ** 2 - l2 ** 2) / (2 * l1 * d);
        pole.addScaledVector(u, -pole.dot(u)).normalize();
        aim(a, b, u.clone().multiplyScalar(cosine).addScaledVector(pole, Math.sqrt(1 - cosine ** 2)));
        aim(b, c, base.addScaledVector(u, d).sub(at(b)));
    }
    function limb(side, target, pole, direction, arm = true) {
        const [a, b, c, d] = (arm ? ['Arm', 'ForeArm', 'Hand', 'HandMiddle1'] : ['UpLeg', 'Leg', 'Foot', 'ToeBase']).map((suffix) => B[side + suffix]);
        reach(a, b, c, target, pole);
        if (direction) aim(c, d, direction);
    }
    return { aim, reach, limb };
}

/** Which way his fingers fold. The bones of his left hand are turned over, so there it is the other way round. */
export const FOLD = { Left: -1, Right: 1 };
