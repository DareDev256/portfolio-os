/* "On set": a backdrop, two coloured lights, her figure and a second James shooting her.
   PRIVATE: it builds only when her model loads, and public/james-mock/ is git-excluded.
   Her likeness goes public only with her yes. */
import { rigHer, makeShoot, flashScreen } from './posing.js';
export const ONSET = { x: 5.45, z: 2.3, ry: -0.48 };

export function buildOnSet(T, { scene, prop, director, cameraProp, hits, hitMat, camera, reduce }) {
    const set = new T.Group();
    set.position.set(ONSET.x, 0, ONSET.z);
    set.rotation.y = ONSET.ry;
    const world = (x, y, z) => new T.Vector3(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), ONSET.ry).add(set.position);
    const flat = (w, h, color, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, 0.07), new T.MeshStandardMaterial({ color, roughness: 0.95 })); m.position.set(x, y, z); m.receiveShadow = true; set.add(m); return m; };

    return Promise.all([prop('sandra.glb', 1.6, true), director(), cameraProp()]).then(([her, him, cam]) => {
        scene.add(set);
        flat(2.5, 2.35, '#1c1029', 0, 1.175, -0.75);
        const sweep = new T.Mesh(new T.CircleGeometry(1.05, 48), new T.MeshStandardMaterial({ color: '#241433', roughness: 0.8 }));
        sweep.rotation.x = -Math.PI / 2;
        sweep.position.set(0.05, 0.012, -0.12);
        set.add(sweep);
        // light spill painted on the backdrop, then the lamps that "make" it
        const spill = (color, x) => {
            const c = document.createElement('canvas');
            c.width = c.height = 128;
            const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
            r.addColorStop(0, color); r.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = r; g.fillRect(0, 0, 128, 128);
            const m = new T.Mesh(new T.PlaneGeometry(1.7, 2.2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.85 }));
            m.position.set(x, 1.15, -0.705);
            set.add(m);
        };
        spill('rgba(255,46,150,1)', -0.5);
        spill('rgba(40,210,255,1)', 0.55);
        for (const [color, x, turn] of [['#ff2e96', -1.2, 0.8], ['#28d2ff', 1.2, -0.8]]) {
            const pole = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1.7, 10), new T.MeshStandardMaterial({ color: '#15151a' }));
            pole.position.set(x, 0.85, -0.1);
            const box = new T.Mesh(new T.BoxGeometry(0.34, 0.5, 0.12), new T.MeshStandardMaterial({ color: '#15151a' }));
            box.position.set(x, 1.82, -0.1);
            box.rotation.y = turn;
            const glow = new T.Mesh(new T.PlaneGeometry(0.28, 0.44), new T.MeshBasicMaterial({ color, toneMapped: false }));
            glow.position.z = 0.062;
            box.add(glow);
            const lamp = new T.PointLight(color, 5, 3.4, 1.6);
            lamp.position.set(x * 0.7, 1.6, 0.15);
            set.add(pole, box, lamp);
        }
        her.position.set(0.28, 0.015, -0.28);
        her.rotation.y = -0.28;
        set.add(her);
        him.man.position.set(-0.62, 0, 0.66);
        him.man.rotation.y = Math.atan2(0.9, -0.94);
        set.add(him.man);
        set.updateMatrixWorld(true);
        const hands = new T.Vector3(), other = new T.Vector3(), aim = new T.Vector3();
        const aimCamera = () => {
            him.man.updateMatrixWorld(true);
            him.B.LeftHand.getWorldPosition(hands).add(him.B.RightHand.getWorldPosition(other)).multiplyScalar(0.5);
            her.getWorldPosition(aim).sub(hands);
            cam.position.copy(hands); cam.position.y -= 0.06;
            cam.rotation.y = Math.atan2(aim.x, aim.z);
        };
        scene.add(cam);
        aimCamera();
        const rig = rigHer(T, her), eye = world(-0.05, 1.45, 2.8);
        const update = rig && makeShoot(T, { rig, poseHim: him.pose, aimCamera, flashAt: cam, reduce, onFlash: flashScreen,
            watching: () => camera.position.distanceTo(eye) < 1.6 });
        const hit = new T.Mesh(new T.BoxGeometry(2.3, 2.1, 1.5), hitMat);
        hit.position.set(0, 1.05, -0.1);
        hit.userData.hot = { type: 'james', tab: 'On set', label: 'On set · the shoot', tint: '#ff2e96' };
        set.add(hit);
        hits.push(hit);
        return { update, shot: { pos: world(-0.05, 1.45, 2.8).toArray(), look: world(-0.08, 0.88, -0.1).toArray() },
            phone: { pos: world(-0.12, 1.7, 4.2), look: world(-0.12, 0.78, -0.1) } };
    });
}
