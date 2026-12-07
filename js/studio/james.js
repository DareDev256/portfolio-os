/* james.js: chibi James on the set and his character file (select screen).
 * He sits in the director's chair by day; the trench-coat chibi takes the throne when its model is present.
 * Tap him (or the "Character file" button) and the camera comes in with a HUD: Profile, Fit, Pose, then the site. */
import { makeTour } from './tour.js';
import { makeSpotlight } from './spotlight.js';
import { bringAlive } from './alive.js';
import { addBraids } from './braids.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { dive, emerge, whoosh } from './warp.js';
import { buildOnSet } from './onset.js';

// Passion's rooftop: public at its own address; the private preview host keeps its tailnet copy.
const OWNER = /\.ts\.net$/.test(location.hostname);
const ROOF = OWNER ? `https://${location.hostname}:8446/?warp=1#world` : 'https://rooftop.jamesdare.com/?warp=1#world';
const ARRIVING = new URLSearchParams(location.search).has('warp');
const WARP_ART = [0, 3, 5].map((i) => `/james-mock/warp/aw${i}.jpg`);

const C = { x: 0, z: 4.45 }, SEAT = 0.69, DIR = '/james-mock/';
const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export async function placeJames(ctx) {
  const { THREE: T, scene, camera, hits, hitMat, flyTo, narrow, reduce, enter, GATES, FLAT, MONITOR, DIGIVICE, DESK, dv } = ctx;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const grad = new T.DataTexture(new Uint8Array([120,120,120,255,190,190,190,255,255,255,255,255]), 3, 1); grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;

  async function load(file, H) {
    const g = await models.loadAsync(DIR + file);
    const man = new T.Group(), root = g.scene, B = {}; man.add(root); scene.add(man);
    let skin; root.traverse((o) => { if (o.name.startsWith('mixamorig')) B[o.name.replace(/^mixamorig:?/, '')] = o; if (o.isSkinnedMesh) skin = o; });
function aim(bone, child, dir){ scene.updateMatrixWorld(true);
  const a=bone.getWorldPosition(V()), b=child.getWorldPosition(V());
  const q=new T.Quaternion().setFromUnitVectors(b.sub(a).normalize(), dir.clone().normalize());
  const w=bone.getWorldQuaternion(new T.Quaternion()), p=bone.parent.getWorldQuaternion(new T.Quaternion());
  bone.quaternion.copy(p.invert().multiply(q.multiply(w))); }
function reach(a, b, c, target, pole){ scene.updateMatrixWorld(true);
  const A=a.getWorldPosition(V()), l1=A.distanceTo(b.getWorldPosition(V())), l2=b.getWorldPosition(V()).distanceTo(c.getWorldPosition(V()));
  const to=target.clone().sub(A), d=Math.min(Math.max(to.length(), Math.abs(l1-l2)+1e-3), l1+l2-1e-3), u=to.normalize();
  const cos=(l1*l1+d*d-l2*l2)/(2*l1*d), sin=Math.sqrt(Math.max(0,1-cos*cos));
  const side=pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
  const mid=A.clone().add(u.clone().multiplyScalar(l1*cos)).add(side.multiplyScalar(l1*sin));
  aim(a,b,mid.clone().sub(A)); scene.updateMatrixWorld(true); aim(b,c,A.clone().add(u.multiplyScalar(d)).sub(b.getWorldPosition(V()))); }


    const wp = (n) => (scene.updateMatrixWorld(true), B[n].getWorldPosition(V()));
    const leg = (s,t,p,toe) => { const n = s>0?'Left':'Right'; reach(B[n+'UpLeg'],B[n+'Leg'],B[n+'Foot'],t,p); aim(B[n+'Foot'],B[n+'ToeBase'],toe); };
    const arm = (s,t,p,h) => { const n = s>0?'Left':'Right'; reach(B[n+'Arm'],B[n+'ForeArm'],B[n+'Hand'],t,p); aim(B[n+'Hand'],B[n+'HandMiddle1'],h); };
    const f = wp('LeftToeBase').sub(wp('LeftFoot')); root.rotation.y = -Math.atan2(f.x, f.z);
    root.scale.setScalar(H * .97 / wp('HeadTop_End').y); scene.updateMatrixWorld(true);
    root.position.y -= new T.Box3().setFromObject(root, true).min.y;
    const map = skin.material.map;
    skin.material = new T.MeshToonMaterial({ map, gradientMap: grad, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .36 });
    skin.castShadow = true; skin.frustumCulled = false;
    // the edge light that makes her pop on the rooftop: pink from one side, cyan from the other
    skin.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      float rim = smoothstep(.55, .95, 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))));
      gl_FragColor.rgb += rim * mix(vec3(1., .18, .6), vec3(.13, .9, 1.), step(0., normalize(vNormal).x)) * .55;`); };
    const ink = new T.MeshBasicMaterial({ color: '#101014', side: T.BackSide }), px = .0048 / root.scale.x;
    ink.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal)*${px.toFixed(6)};`); };
    const line = new T.SkinnedMesh(skin.geometry, ink); line.bind(skin.skeleton, skin.bindMatrix); line.frustumCulled = false; skin.parent.add(line);
    line.position.copy(skin.position); line.quaternion.copy(skin.quaternion); line.scale.copy(skin.scale);
    const rest = Object.fromEntries(Object.keys(B).map((n) => [n, { q: B[n].quaternion.clone(), p: B[n].position.clone() }]));
    const reset = () => { for (const n in B) { B[n].quaternion.copy(rest[n].q); B[n].position.copy(rest[n].p); } man.position.set(0,0,0); };
    const snap = (x, y, z) => ({ q: Object.fromEntries(Object.keys(B).map((n) => [n, B[n].quaternion.clone()])), hip: B.Hips.position.clone(), at: V(x, y, z) });
    const curl = (a) => { for (const s of ['Left','Right']) for (const n of ['Index','Middle','Ring','Pinky']) for (const i of [1,2,3]) B[s+'Hand'+n+i]?.rotateX(a); };
    const drop = (y) => { scene.updateMatrixWorld(true); const w = B.Hips.getWorldPosition(V()); w.y = y; B.Hips.position.copy(B.Hips.parent.worldToLocal(w)); };
    const hipY = wp('Hips').y, hx = Math.abs(wp('LeftUpLeg').x), fy = wp('LeftFoot').y;
    const cross = () => { const c = wp('Spine2'), y = c.y - .07, at = (x,yy,z) => V(c.x + x, yy, c.z + z);
      arm(1, at(-.055,y+.01,.17), V(1,-.55,.15), V(-.55,.2,-1)); arm(-1, at(.055,y-.04,.14), V(-1,-.55,.15), V(.55,.05,-1)); };
    return { man, B, skin, ink, T, wp, leg, arm, reset, snap, curl, drop, cross, hipY, hx, fy };
  }

  function sit(k, seatY) { const { drop, leg, wp, hx } = k; drop(seatY); const y = wp('Hips').y;
    leg(1, V(hx*1.6, y-.36, .40), V(0,1,.4), V(.25,-.15,1)); leg(-1, V(-hx*1.6, y-.36, .40), V(0,1,.4), V(-.25,-.15,1)); }

  /* ---- the director's chair, turned round to meet the visitor ---- */
  let set; for (let i = 0; i < 100 && !(set = scene.getObjectByName('baked-set')); i++) await new Promise((r) => setTimeout(r, 100));
  const inChair = (p) => Math.abs(p.x - C.x) < .38 && Math.abs(p.z - C.z) < .34 && p.y < 1.2 && p.y > .01;
  set?.updateMatrixWorld(true);
  set?.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, pos = g.attributes.position, idx = g.index.array, keep = [], v = V(); let cut = 0;
    for (let i = 0; i < idx.length; i += 3) { if ([0,1,2].every((n) => inChair(v.fromBufferAttribute(pos, idx[i+n]).applyMatrix4(o.matrixWorld)))) cut++; else keep.push(idx[i], idx[i+1], idx[i+2]); }
    if (cut) g.setIndex(keep); });
  for (const n of ['dirchair','dirchairBack']) { const o = scene.getObjectByName(n); if (o) o.visible = false; }
  let me = await load('james-j4.glb', 1.62);
  me.alive = bringAlive(T, me);
  const black = new T.MeshStandardMaterial({ color: 0x141519, roughness: .7 }), chair = new T.Group(); chair.position.set(C.x, 0, C.z); scene.add(chair);
  const add = (geo, x, y, z, rx = 0) => { const m = new T.Mesh(geo, black); m.position.set(x,y,z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; chair.add(m); };
  for (const x of [-.34,.34]) { for (const z of [-.25,.25]) add(new T.CylinderGeometry(.022,.022,1.05,8), x,.52,z, z>0?-.08:.08); add(new T.BoxGeometry(.05,.03,.52), x,.9,0); add(new T.CylinderGeometry(.02,.02,.4,8), x,1.1,-.27); }
  add(new T.BoxGeometry(.62,.03,.46), 0,.66,0); add(new T.BoxGeometry(.68,.22,.02), 0,1.18,-.28); add(new T.BoxGeometry(.62,.025,.05), 0,.24,.27);

  /* ---- poses ---- */
  const makePoses = (me) => { const poses = {};
    const { reset, snap, curl, cross, wp, B, drop, leg, arm, hipY, hx, fy } = me;
    reset(); sit(me, SEAT + .07); cross(); curl(.5); B.Head.rotateX(-.2); B.Neck.rotateX(-.1); poses.seated = snap(C.x, 0, C.z);
    reset(); sit(me, SEAT + .07); B.Spine.rotateX(.2); B.Spine1.rotateX(.14);
    { const kl = wp('LeftLeg'), kr = wp('RightLeg'); arm(1, V(.05, kl.y+.1, kl.z-.02), V(1,-.3,-.2), V(-.8,-.3,.4)); arm(-1, V(-.05, kr.y+.06, kr.z-.02), V(-1,-.3,-.2), V(.8,-.3,.4)); }
    curl(.35); B.Head.rotateX(-.42); poses.lean = snap(C.x, 0, C.z);
    reset(); cross(); curl(.45); B.Head.rotateX(-.04); poses.stand = snap(C.x, 0, C.z + .62);
    reset(); { const h = wp('Head'); arm(1, V(.1, h.y - .13, h.z + .27), V(1,-.6,0), V(-.7,.5,.3)); arm(-1, V(-.1, h.y - .13, h.z + .27), V(-1,-.6,0), V(.7,.5,.3)); } curl(.6); poses.shootUp = snap(C.x, 0, C.z + .62);
    reset(); drop(hipY * .42); leg(1, V(hx*2.1,fy,.2), V(.35,1,.8), V(.35,-.12,1)); leg(-1, V(-hx*2.1,fy,.2), V(-.35,1,.8), V(-.35,-.12,1));
    { const kl = wp('LeftLeg'), kr = wp('RightLeg'); arm(1, V(kl.x*.7,kl.y-.02,kl.z+.1), V(1,-.3,-.2), V(-.25,-1,.5)); arm(-1, V(kr.x*.7,kr.y-.02,kr.z+.1), V(-1,-.3,-.2), V(.25,-1,.5)); }
    curl(.3); poses.crouch = snap(C.x, 0, C.z + .66);
    reset(); sit(me, SEAT + .07); { const h = wp('Head'); arm(1, V(.1, h.y - .13, h.z + .27), V(1,-.6,0), V(-.7,.5,.3)); arm(-1, V(-.1, h.y - .13, h.z + .27), V(-1,-.6,0), V(.7,.5,.3)); }
    curl(.6); B.Head.rotateX(-.05); poses.shoot = snap(C.x, 0, C.z);
    return poses;
  };
  let poses = makePoses(me);
  function apply(a, b, k) { for (const n in me.B) me.B[n].quaternion.copy(a.q[n]).slerp(b.q[n], k); me.B.Hips.position.copy(a.hip).lerp(b.hip, k); me.man.position.lerpVectors(a.at, b.at, k); }
  apply(poses.stand, poses.stand, 1);
  let cur = 'stand', from = poses.stand, t0 = 0, blend = 1;
  let mood = 'calm', move = null, clips = null, snap = false, aimX = 0, aimY = 0, yaw = 0, pitch = 0, pointed = -1e9;
  function setPose(p) { move = null; if (!p.startsWith('shoot')) restCamera(); from = { q: Object.fromEntries(Object.keys(me.B).map((n) => [n, me.B[n].quaternion.clone()])), hip: me.B.Hips.position.clone(), at: me.man.position.clone() }; cur = p; blend = 0; t0 = performance.now(); }

  // chest mark rides the upper spine (call while the model is in its rest pose)
  const chestMark = (me) => new Promise((done) => new T.TextureLoader().load(DIR + 'tower.png', (tx) => { tx.colorSpace = T.SRGBColorSpace;
    const geo = new T.PlaneGeometry(.18, .18 * tx.image.height / tx.image.width, 12, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, -x * x * 1.7); }
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }));
    scene.updateMatrixWorld(true); const sp = me.B.Spine2.getWorldPosition(V());
    const hit = new T.Raycaster(sp.clone().add(V(0,.03,1.5)), V(0,0,-1)).intersectObject(me.skin, false)[0];
    m.position.copy(hit ? hit.point : sp.clone().add(V(0,.03,.15))).add(V(0,0,.008)); scene.add(m); me.B.Spine2.attach(m); me.mark = m; done(); }, undefined, done));
  me.reset(); me.man.position.set(C.x, 0, C.z); await chestMark(me); apply(poses.seated, poses.seated, 1);
  ctx.hero();

  const box = new T.Mesh(new T.BoxGeometry(.8, 1.5, .8), hitMat); box.position.set(C.x, .9, C.z + .62);
  box.userData.hot = { type: 'james', label: 'James · character file', tint: '#ff2d55' }; scene.add(box); hits.push(box);

  /* ---- props: PiKnight on the table, the A7R V ---- */
  const prop = async (file, size, byHeight) => { const g = await models.loadAsync(DIR + file); const o = g.scene, box = new T.Box3().setFromObject(o), sz = box.getSize(V());
    o.scale.setScalar(size / (byHeight ? sz.y : Math.max(sz.x, sz.z))); const b2 = new T.Box3().setFromObject(o), mid = b2.getCenter(V()); o.position.set(-mid.x, -b2.min.y, -mid.z);
    o.traverse((m) => { if (m.isMesh) { const map = m.material.map; m.material = new T.MeshToonMaterial({ map, gradientMap: grad, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .3 }); m.castShadow = true; } });
    const wrap = new T.Group(); wrap.add(o); return wrap; };
  let knight = null, cam7 = null;
  prop('piknight.glb', .46, true).then((k) => { k.position.set(DESK.x - .95, DESK.top + .035, DESK.z + .3); k.rotation.y = .25; scene.add(k); knight = k; }).catch(() => {});
  prop('a7rv.glb', .27).then((c) => { cam7 = c; restCamera(); scene.add(c); }).catch(() => {});
  const restCamera = () => { if (!cam7) return; cam7.position.set(DESK.x + .55, DESK.top + .035, DESK.z + .34); cam7.rotation.set(0, -.5, 0); };

  /* ---- after-dark: the file opens the set into a neon night ---- */
  const lights = scene.children.filter((o) => o.isHemisphereLight || o.isDirectionalLight).map((l) => [l, l.intensity]);
  const dim = [], seen = new Set();
  scene.traverse((o) => { if (!o.isMesh) return; let inSet = o.userData.noToon; for (let q = o; q; q = q.parent) if (q.name === 'baked-set') inSet = true;
    if (!inSet) return; for (const m of [].concat(o.material)) if (m.color && !seen.has(m)) { seen.add(m); dim.push([m, m.color.clone()]); } });
  const day = scene.background.clone(), dark = new T.Color('#0c0a1e'), tint = new T.Color('#2a2458');
  const neon = [['#ff3d9a', 5, [-2.1, 1.5, 4.0]], ['#22e5ff', 7, [1.9, 1.5, 4.0]], ['#fff1e0', 4.2, [.35, 2.0, 5.7]], ['#8b5cf6', 8, [0, 2.9, 3.4]], ['#8b5cf6', 14, [0, 3.2, -4]]].map(([c, i, at]) => { const l = new T.PointLight(c, 0, 9, 1.4); l.position.set(...at); scene.add(l); return [l, i]; });
  const ring = new T.Mesh(new T.RingGeometry(.72, .76, 64), new T.MeshBasicMaterial({ color: '#ff3d9a', transparent: true, opacity: 0, side: T.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(C.x, .012, C.z); scene.add(ring);
  let night = 0, nightTo = 0, king = null;
  // a warm light on his face and a pink one behind, only while the screen is on him
  const face = new T.PointLight('#f4eeff', 0, 3.2, 1.2); face.position.set(C.x + .45, 1.85, C.z + 1.75); scene.add(face);
  const hair = new T.PointLight('#ff4fb0', 0, 2.6, 1.2); hair.position.set(C.x - .5, 1.9, C.z + .05); scene.add(hair);
  const spotlight = makeSpotlight(T, ctx.renderer, scene);
  const paintNight = (k) => { scene.background.copy(day).lerp(dark, k); scene.fog.color.copy(scene.background);
    for (const [l, i] of lights) l.intensity = i * (1 - .68 * k); for (const [m, c] of dim) m.color.copy(c).lerp(c.clone().multiply(tint), k);
    for (const [l, i] of neon) l.intensity = i * k; ring.material.opacity = k; me.skin.material.emissiveIntensity = .36 - .04 * k; if (king) king.material.emissiveIntensity = .55 + .5 * k; };

  /* ---- the Digivice wants to be tapped ---- */
  // PASSION DEVICE v1.2, his design, modelled: floats over the dock with a gold halo and two orbits
  const orbits = new T.Group(); let halo = null, pact = null;
  if (dv) prop('pact.glb', .66, true).then((d) => { const body = dv.children[0]; for (const o of body.children) o.visible = false;
    d.position.y = -.14; body.add(d); pact = d;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,200,61,.9)'); g.addColorStop(.45, 'rgba(255,61,154,.35)'); g.addColorStop(1, 'rgba(255,61,154,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); halo.position.y = .14; body.add(halo);
    [['#ffc83d', .24, .4], ['#ff3d9a', .29, -.55]].forEach(([col, r, tilt]) => { const m = new T.Mesh(new T.TorusGeometry(r, .005, 6, 64), new T.MeshBasicMaterial({ color: col })); m.rotation.set(Math.PI / 2 + tilt, tilt, 0); orbits.add(m); });
    orbits.position.y = .1; body.add(orbits); }).catch(() => {});
  const hop = new T.Group(); if (dv) { scene.add(hop); hop.add(dv); }
  const sprite = (draw, size) => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false })); sp.scale.setScalar(size); sp.visible = false; scene.add(sp); return sp; };
  const glyph = (ch, bg, fg = '#fff') => (x) => { x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fill(); x.lineWidth = 7; x.strokeStyle = '#0d0e12'; x.stroke();
    x.fillStyle = fg; x.font = '900 70px Archivo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 68); };
  const bang = sprite(glyph('!!!', '#ff2d55'), .44);
  const pops = [['∞', '#8b5cf6'], ['▶', '#ff2d55'], ['♪', '#22e5ff'], ['♥', '#ff3d9a'], ['π', '#0d0e12']].map(([ch, bg]) => sprite(glyph(ch, bg), .25));
  let audio = null;
  addEventListener('pointerdown', () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); }, { passive: true });
  const chirp = () => { if (!audio || audio.state !== 'running' || document.hidden) return; [660, 990, 1320].forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * .09;
    o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(.035, at + .01); g.gain.exponentialRampToValueAtTime(.0001, at + .12); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + .13); }); };
  let hopStart = 0, nextHop = 2500;
  const digi = (t) => { if (!reduce) { orbits.children.forEach((m, i) => { m.rotation.z = t / (i ? -700 : 520); m.rotation.y = Math.sin(t / 1100 + i * 2) * .6; }); if (halo) halo.scale.setScalar(.62 + Math.sin(t / 320) * .07); }
    if (reduce || !dv) return; if (!hud.classList.contains('on') && t > nextHop) { hopStart = t; nextHop = t + 6500; chirp(); }
    const k = (t - hopStart) / 1700, on = hopStart && k < 1;
    hop.position.y = on ? Math.abs(Math.sin(k * Math.PI * 4)) * .22 * (1 - k) : 0;
    bang.visible = !!on; if (on) bang.position.set(DIGIVICE.x, DIGIVICE.y + .72 + hop.position.y, DIGIVICE.z);
    pops.forEach((sp, i) => { const q = on ? Math.min(1, k * 1.4) : 0, a = -1.2 + i * .6; sp.visible = !!on && k > .05;
      if (sp.visible) { sp.position.set(DIGIVICE.x + Math.sin(a) * .85 * q, DIGIVICE.y + .2 + Math.cos(a) * .66 * q - .25 * q * q, DIGIVICE.z + .05); sp.material.opacity = 1 - Math.max(0, k - .65) / .35; sp.material.rotation = a * (1 - q); } }); };

  /* ---- the Monarch, chibi, when its model is there ---- */
  let monarch = null, throneAt = null;
  load('monarch.glb', 1.75).then((mk) => {
    const old = scene.getObjectByName('monarch'); if (!old) { mk.man.visible = false; return; }
    mk.reset(); sit(mk, .1); { const kl = mk.wp('LeftLeg'), kr = mk.wp('RightLeg'); mk.arm(1, V(kl.x, kl.y+.07, kl.z-.1), V(1,-.2,-.4), V(0,-.4,1)); mk.arm(-1, V(kr.x, kr.y+.07, kr.z-.1), V(-1,-.2,-.4), V(0,-.4,1)); } mk.curl(.35);
    mk.man.position.set(0,0,0); old.parent.add(mk.man); mk.man.position.copy(old.position); mk.man.position.z += .05; old.visible = false; mk.skin.material.emissiveIntensity = .55; monarch = mk; king = mk.skin;
    scene.updateMatrixWorld(true); throneAt = mk.B.Spine2.getWorldPosition(V());
    const lamp = new T.PointLight('#fff1e0', 0, 6, 1.2); lamp.position.copy(throneAt).add(throneAt.clone().multiplyScalar(-1).setY(0).normalize().multiplyScalar(1.5)).add(V(0,.7,0)); scene.add(lamp); neon.push([lamp, 7]); lamp.intensity = 7 * night;
  }).catch(() => { /* no trench model yet: the original Monarch keeps the throne */ });

  /* ---- camera ---- */
  const shot = () => (narrow() ? { pos: [C.x, 1.9, C.z + 4.1], look: [C.x, .38, C.z] } : { pos: [C.x - .1, 1.5, C.z + 3.15], look: [C.x + .62, .7, C.z] });
    /* camera shots on him: [turn round him, height, distance, aim height] for a wide screen (w) and a phone (p) */
  const SHOTS = {
    main: { w: [0, 1.05, 1.92, 1.0], p: [0, 1.0, 2.3, .9] },
    close: { w: [.12, 1.4, 1.12, 1.34], p: [.12, 1.42, 1.45, 1.22] },
    side: { w: [1.0, 1.0, 2.15, 1.08], p: [1.0, 1.05, 2.55, .92] },
    full: { w: [0, .34, 3.05, .88], p: [0, .3, 3.2, .66] },
    back: { w: [Math.PI, 1.15, 2.4, 1.0], p: [Math.PI, 1.2, 2.9, .85] },
  };
  let shotName = 'main', spotTo = 0, spot = 0;
  const frameHim = (name, t = 1.1) => { shotName = name; spotTo = 1;
    const [turn, y, d, ly] = SHOTS[name][narrow() ? 'p' : 'w'], z = C.z + .62, off = narrow() ? 0 : d * .17;
    const rx = Math.cos(turn) * off, rz = -Math.sin(turn) * off; // keep him left of the panel
    flyTo(V(C.x + Math.sin(turn) * d + rx, y, z + Math.cos(turn) * d + rz), V(C.x + rx, ly, z + rz), t); };
  const goChair = (dur = 1.1) => { const t = typeof dur === 'number' ? dur : 1.1;
    if (cur === 'stand' || cur === 'shootUp') return frameHim(shotName, t);
    spotTo = 1;
    const s = shot(), low = cur === 'crouch', dz = low ? .66 : 0, dy = low ? -.28 : 0;
    flyTo(V(s.pos[0], s.pos[1] + dy, s.pos[2] + dz + (dz ? .25 : 0)), V(s.look[0], s.look[1] + dy, s.look[2] + dz), t); };
  const goThrone = () => { if (!throneAt) return; spotTo = 0; const d = V(Math.sin(-.62), 0, Math.cos(-.62)), right = V(Math.cos(-.62), 0, -Math.sin(-.62));
    const look = throneAt.clone().add(narrow() ? V(0,-.8,0) : right.clone().multiplyScalar(.8).add(V(0,-.25,0)));
    flyTo(look.clone().addScaledVector(d, narrow() ? 5.6 : 4.2).add(V(0,.5,0)), look, 1.5); };

  /* ---- camera tour ---- */
  const aside = (pos, look, side = .22) => { spotTo = 0; const p = V(...pos), l = V(...look);   // keep the subject left of the panel; on a phone, above it
    const d = p.distanceTo(l), right = V().crossVectors(l.clone().sub(p).normalize(), V(0,1,0)).normalize();
    if (narrow()) { p.add(p.clone().sub(l).multiplyScalar(.45)); const dy = V(0, -d * .24, 0); flyTo(p.add(dy), l.add(dy), 1.4); } else { const off = right.multiplyScalar(d * side); flyTo(p.add(off), l.add(off), 1.4); } };
  const gate = (i) => aside([-2.6 + i * 2.6, ctx.narrow() ? 4.1 : 3.0, FLAT.z + (ctx.narrow() ? 3.9 : 5.4)], [-2.6 + i * 2.6, 2.7, FLAT.z]);
  const crewShot = (x) => aside([x * 1.5, 3.0, 2.6], [x, 1.1, -2.6]);
  const deskShot = () => aside([MONITOR.x, 2.28, MONITOR.z + 2.15], [MONITOR.x, 1.24, MONITOR.z], .17);
  const dvShot = () => aside([DIGIVICE.x + .1, 1.45, DIGIVICE.z + 1.35], [DIGIVICE.x, 1.1, DIGIVICE.z]);
  async function wear(file) { if (me.file === file) return; const next = await load(file, 1.62); next.file = file; next.alive = bringAlive(T, next); next.alive.face(mood); const np = makePoses(next); next.reset(); next.man.position.set(C.x, 0, C.z); await chestMark(next);
    scene.remove(me.man); if (me.mark) me.mark.removeFromParent(); me = next; poses = np; from = poses[cur]; blend = 1; apply(from, from, 1); }
  me.file = 'james-j4.glb';

  /* ---- moves, faces, photos ---- */
  addEventListener('pointermove', (e) => { aimX = (e.clientX / innerWidth) * 2 - 1; aimY = (e.clientY / innerHeight) * 2 - 1; pointed = performance.now(); }, { passive: true });
  const feel = (name) => () => { mood = name; me.alive.face(name); move = null; setPose('stand'); frameHim('close'); };
  const dance = (name) => async () => { setPose('stand'); frameHim('full');
    clips = clips || await fetch('/assets/studio/james-moves.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (clips && cur === 'stand') move = { name, t0: performance.now() }; };
  const shoot = (name) => () => { if (cur !== 'stand') { move = null; setPose('stand'); } frameHim(name); };
  const keep = (canvas) => { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const g = c.getContext('2d'), u = Math.max(c.width, c.height) / 100;
    g.drawImage(canvas, 0, 0); g.font = `900 italic ${u * 3}px Archivo, sans-serif`; g.textBaseline = 'bottom';
    g.fillStyle = '#ff3d9a'; g.fillRect(u * 1.5, c.height - u * 7, g.measureText('JAMES').width + u * 2, u * 4);
    g.fillStyle = '#05040c'; g.fillText('JAMES', u * 2.5, c.height - u * 3.4); g.fillStyle = '#fff'; g.font = `700 ${u * 1.4}px "JetBrains Mono", monospace`; g.fillText('jamesdare.com', u * 1.5, c.height - u);
    c.toBlob((blob) => { if (!blob) return; const file = new File([blob], 'james-jamesdare.png', { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png'); };

  /* ---- HUD ---- */
  let jumping = false;
  // the screen on the device itself: found on the model, so the camera flies into the real thing
  const pactFace = () => {
    const body = dv.children[0];
    hop.position.y = 0; body.rotation.set(0, 0, 0); body.position.y = .2; scene.updateMatrixWorld(true);
    const y = -.14 + .37 * .66, from = body.localToWorld(V(0, y, .6)), to = body.localToWorld(V(0, y, 0));
    const hit = new T.Raycaster(from, to.clone().sub(from).normalize()).intersectObject(pact, true).find((h) => h.object.isMesh);
    const normal = from.clone().sub(to).normalize();
    return { center: (hit ? hit.point : body.localToWorld(V(0, y, .12))).clone().addScaledVector(normal, .012), normal, radius: .062 };
  };
  const calm = () => { bang.visible = false; for (const p of pops) p.visible = false; };
  // fetch her model while he is still looking round, so the far side of the warp is already there
  let warmed = false;
  /* ---- her rooftop is a room inside this page: loaded quietly, shown when the camera comes out of the tunnel ---- */
  const HER = new URL('.', ROOF).origin;
  let room = null, ready = false, inRoom = false;
  const tell = (msg) => room?.contentWindow?.postMessage({ room: msg }, HER);
  const backHome = document.createElement('button');
  backHome.type = 'button'; backHome.id = 'roomBack'; backHome.textContent = '\u2039 Studio'; backHome.addEventListener('click', () => tell('leave'));
  backHome.style.cssText = 'position:fixed;z-index:71;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);display:none;font:600 13px/1 "JetBrains Mono",monospace;color:#fff;background:rgba(7,3,24,.82);border:1px solid #22e5ff;border-radius:999px;padding:12px 18px;min-height:44px;cursor:pointer';
  if (innerWidth < 600) Object.assign(backHome.style, { left: 'auto', right: '12px', transform: 'none' }); // her title is top left on a phone
  document.body.append(backHome);
  const build = () => {
    if (room) return room;
    room = document.createElement('iframe');
    room.title = 'Her world';
    room.allow = 'autoplay; encrypted-media; fullscreen';
    room.src = `${HER}/?room=1#world`;
    room.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:70;background:#070318;opacity:0;visibility:hidden;transition:opacity .45s ease';
    document.body.append(room);
    return room;
  };
  const warm = () => { if (warmed) return; warmed = true; setTimeout(build, 3500); };
  const showRoom = (since = performance.now()) => {
    if (!ready) { if (performance.now() - since > 9000) { location.assign(ROOF); return; } setTimeout(() => showRoom(since), 120); return; }
    inRoom = true;
    tell('enter');
    requestAnimationFrame(() => { room.style.visibility = 'visible'; room.style.opacity = '1'; });
    backHome.style.display = 'block';
    room.focus();
    if (location.hash !== '#passion') history.pushState({ her: true }, '', '#passion');
    setTimeout(() => { if (inRoom) ctx.ride(() => {}); }, 600); // the studio stops drawing while you are in there
  };
  const comeHome = () => {
    if (!inRoom) return;
    inRoom = false;
    backHome.style.display = 'none';
    if (location.hash === '#passion') history.replaceState(null, '', location.pathname + location.search);
    document.body.classList.remove('warping'); orbits.scale.setScalar(1); if (halo) halo.material.opacity = 1;
    ctx.ride(null); jumping = false; enter(); // back to the menu you left from
    window.focus();
    room.style.opacity = '0';
    setTimeout(() => { if (inRoom) return; room.style.visibility = 'hidden'; tell('rest'); }, 500);
  };
  addEventListener('message', (e) => { if (e.origin !== HER) return; if (e.data?.her === 'ready') ready = true; if (e.data?.her === 'home') comeHome(); });
  addEventListener('popstate', () => { if (inRoom && location.hash !== '#passion') comeHome(); });
  const jump = () => {
    if (jumping) return true;
    jumping = true;
    build();
    if (reduce || !pact) { showRoom(); return true; }
    hud.classList.remove('on'); document.body.classList.remove('cf-open'); document.body.classList.add('warping');
    calm();
    whoosh();
    camera.clearViewOffset();
    ctx.ride(dive(T, { renderer: ctx.renderer, scene, camera, look: ctx.look, face: pactFace(), art: WARP_ART, end: `/james-mock/warp/roof-${innerWidth < innerHeight ? 'p' : 'l'}.jpg`,
      onOpen: (k) => { orbits.scale.setScalar(1 + k * k * 3); if (halo) halo.material.opacity = 1 - k; },
      arrive: () => showRoom() }));
    return true;
  };
  addEventListener('pageshow', (e) => { if (!e.persisted || !jumping) return; jumping = false; document.body.classList.remove('warping'); orbits.scale.setScalar(1); if (halo) halo.material.opacity = 1; ctx.ride(null); ctx.wide(); });
  // a generous target round the Digivice and its "!!!" so a thumb cannot miss
  const dvHit = new T.Mesh(new T.BoxGeometry(.62, 1.0, .5), hitMat); dvHit.position.set(DIGIVICE.x, DIGIVICE.y + .38, DIGIVICE.z + .05);
  dvHit.userData.hot = { type: 'warp', label: 'Passion · warp to her rooftop', tint: '#ff3d9a' }; scene.add(dvHit); hits.push(dvHit);
  const roofHint = document.createElement('link'); roofHint.rel = 'preconnect'; roofHint.href = new URL(ROOF).origin; document.head.append(roofHint);
  const go = (u) => () => { location.href = u; };
  const out = (u) => () => { window.open(u, '_blank', 'noopener'); };
  const pose = (p) => () => { setPose(p); goChair(); };
  const TABS = [
    { id: 'Home', kicker: 'Who he is', at: () => { setPose('stand'); goChair(1.8); }, info: [['Open to','Roles. I direct agents.'],['Base','Toronto'],['Role','Software engineer, production AI'],['Craft','Creative technologist, video director'],['Status','Open to roles']], rows: [['Overview','Full', pose('stand')]] },
    { id: 'Work', kicker: 'On the wall', at: () => gate(1), rows: [
      ...GATES.map((g) => [g.title, 'Details', () => ctx.show({ type: 'gate', id: g.id })]),
      ['Watch Me Play Online', 'YouTube', out('https://www.youtube.com/channel/UCcqHLdd8nF3PVMWpvTxiCIQ')],
      ['Gold plaque', 'Dope Boy', () => ctx.show({ type: 'gold' })],
      ['Dr. Vegapunk', 'Inspo', () => ctx.show({ type: 'poster', id: 'poster' })],
      ['Just shipped', 'New', () => document.getElementById('shipBtn')?.click(), () => !document.getElementById('shipBtn')?.hidden],
      ['Play the reel', 'Watch', go('/monitor#reel')]] },
    { id: 'Crew', kicker: 'The agents on set', at: () => crewShot(0), rows: [['Stage left','Crew', () => crewShot(-3.4)], ['Centre','Crew', () => crewShot(0)], ['Stage right','Crew', () => crewShot(3.4)], ['The wide','All of it', () => ctx.wide()]] },
    { id: 'Computer', kicker: 'The computer', at: deskShot, rows: [['Go inside','James OS', () => ctx.inside()], ['Open the Monitor','/monitor', go('/monitor#monitor')]] },
    { id: 'Style', kicker: 'Fit and pose', at: () => goChair(), rows: [['Director','Black Cat 4s', () => { frameHim('full'); wear('james-j4.glb'); }], ['Director','Timbs', () => { frameHim('full'); wear('james.glb'); }], ['Monarch','Trench · throne', goThrone, () => !!throneAt], ['On his feet','Hero', pose('stand')], ['Shooting','A7R V', pose('shootUp')], ['In the chair','Seated', pose('seated')], ['Lean in','Chair', pose('lean')], ['Crouch','Low', pose('crouch')]] },
    { id: 'Passion', kicker: 'Warp', at: () => { dvShot(); jump(); }, rows: [['Warp to her rooftop','Her world', () => jump()]] },
    { id: 'Moves', kicker: 'Watch him move', at: () => { setPose('stand'); frameHim('full'); }, rows: [['Body roll','Dance', dance('bodyroll')], ['Arm pump','Dance', dance('armpump')], ['Reach','Dance', dance('hipreach')], ['Wink','Face', feel('wink')], ['Happy','Face', feel('happy')], ['Chill','Face', feel('chill')], ['Calm','Face', feel('calm')]] },
    { id: 'Photo', kicker: 'Take one with you', at: () => { setPose('stand'); frameHim('main'); }, rows: [['Close-up','Face', shoot('close')], ['Hero','Main', shoot('main')], ['Full fit','Head to toe', shoot('full')], ['Side','Profile', shoot('side')], ['From behind','Braids', shoot('back')], ['Save photo','PNG', () => { snap = true; }]] },
    { id: 'Contact', kicker: 'Talk to him', at: () => goChair(), rows: [['Book a call','/book', go('/book')], ['Résumé','PDF', go('/cv')], ['GitHub','DareDev256', out('https://github.com/DareDev256')], ['S-Tier','Studio', out('https://stiersolutions.ca')], ['Clean look','Switch', () => document.getElementById('lookBtn')?.click()]] },
  ];
  const el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const k in a) k === 'on' ? e.addEventListener('click', a[k]) : e.setAttribute(k, a[k]); e.append(...kids); return e; };
  document.head.append(el('style', {}, `
  #cf{position:fixed;inset:0;pointer-events:none;z-index:40;font-family:Archivo,"Arial Narrow",sans-serif;color:#eef0ff;opacity:0;visibility:hidden;transition:opacity .35s,visibility 0s .35s}
  #cf.on{opacity:1;visibility:visible;transition:opacity .4s .25s}
  #cf>*{position:absolute}#cf>.cf-panel,#cf>.cf-tabs{pointer-events:auto}
  .cf-frame{inset:12px}.cf-frame i{position:absolute;width:30px;height:30px;border:2px solid #22e5ff}.cf-frame i:nth-child(1){top:0;left:0;border-right:0;border-bottom:0}.cf-frame i:nth-child(2){top:0;right:0;border-left:0;border-bottom:0}.cf-frame i:nth-child(3){bottom:0;left:0;border-right:0;border-top:0}.cf-frame i:nth-child(4){bottom:0;right:0;border-left:0;border-top:0}
  .cf-tag{left:30px;top:28px;font:700 11px/1.5 "JetBrains Mono",monospace;letter-spacing:.24em;color:#9fb4ff}.cf-tag{text-shadow:0 0 6px #0c0a1e,0 0 14px #0c0a1e}.cf-tag b{display:block;font:900 54px/1 Archivo,sans-serif;font-stretch:68%;letter-spacing:.01em;color:#fff;text-shadow:0 0 24px #ff3d9a99}
  .cf-panel{right:clamp(24px,4vw,64px);top:15vh;width:min(340px,30vw);max-height:68vh;overflow:auto;background:#0c0a1ed9;backdrop-filter:blur(14px);padding:22px;border:1px solid #8b5cf655;border-left:3px solid #ff3d9a;clip-path:polygon(0 0,calc(100% - 24px) 0,100% 24px,100% 100%,24px 100%,0 calc(100% - 24px))}
  .cf-panel p{margin:0;font:700 10px "JetBrains Mono",monospace;letter-spacing:.2em;color:#22e5ff;text-transform:uppercase}
  .cf-panel h2{margin:6px 0 8px;font-size:40px;font-stretch:70%;font-weight:900;line-height:1;text-transform:uppercase}
  .cf-panel dl{display:grid;grid-template-columns:62px 1fr;gap:6px 10px;margin:12px 0;font-size:13px}.cf-panel dt{font:700 10px "JetBrains Mono",monospace;color:#8d93c4;text-transform:uppercase;padding-top:2px}.cf-panel dd{margin:0}
  .cf-panel button{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:48px;margin-top:8px;padding:0 14px;border:1px solid #ffffff1f;background:#ffffff0d;color:inherit;font:700 14px Archivo,sans-serif;text-align:left;cursor:pointer;transition:transform .2s,background .2s,border-color .2s}
  .cf-panel button:hover{transform:translateX(5px);border-color:#22e5ff}.cf-panel button[aria-pressed=true]{background:linear-gradient(90deg,#7c3aed,#ff3d9a);border-color:transparent}
  .cf-panel button small{font:700 9px "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;opacity:.7;white-space:nowrap}
  .cf-tabs{left:50%;bottom:22px;translate:-50% 0;display:flex;background:#0c0a1ee6;border:1px solid #8b5cf655;padding:5px;max-width:calc(100vw - 20px);overflow-x:auto;scrollbar-width:none}
  .cf-tabs button{min-width:88px;min-height:52px;padding:6px 12px;border:0;border-top:2px solid transparent;background:none;color:#eef0ff;text-align:left;font:800 14px Archivo,sans-serif;cursor:pointer}
  .cf-tabs button small{display:block;font:700 9px "JetBrains Mono",monospace;color:#8d93c4}.cf-tabs button[aria-selected=true]{background:#8b5cf633;border-top-color:#ff3d9a}
  body:has(#cf.spot) .tip{display:none!important}
  #cf.spot .cf-dof{-webkit-backdrop-filter:none;backdrop-filter:none}#cf[data-look=c].spot .cf-dof{background:radial-gradient(ellipse 70% 70% at 44% 50%,transparent 55%,#000000b3 100%)}
  .cf-dof{inset:0;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);-webkit-mask-image:radial-gradient(ellipse 46% 44% at 42% 52%,transparent 58%,#000 100%);mask-image:radial-gradient(ellipse 46% 44% at 42% 52%,transparent 58%,#000 100%);background:radial-gradient(ellipse 60% 55% at 42% 50%,transparent 45%,#05040ccc 100%)}
  #cf .cf-tag b{display:block;width:max-content;font:900 italic 64px/1 Archivo,sans-serif!important;font-stretch:68%!important;letter-spacing:.02em!important;background:#ff3d9a;color:#05040c;text-shadow:none;padding:2px 26px 2px 10px;margin-top:6px;clip-path:polygon(0 0,100% 0,86% 100%,0 100%);box-shadow:0 0 22px #ff3d9a;animation:cfslam .5s cubic-bezier(.2,1.5,.4,1) both}
  @keyframes cfslam{from{transform:translateX(-120%) skewX(-18deg)}to{transform:none}}
  #cf .cf-panel h2{font:900 italic 46px/1 Archivo,sans-serif!important;font-stretch:68%;letter-spacing:.02em!important;border:0!important;border-bottom:2px solid #5ff2ff!important;padding:0 0 8px!important;text-shadow:4px 4px 0 #ff3d9a!important;text-align:left}
  #cf .cf-panel button{font:900 italic 15px Archivo,sans-serif;text-transform:uppercase;letter-spacing:.02em;border-left:6px solid #5ff2ff!important;transform:skewX(-8deg)}
  #cf .cf-panel button:hover,#cf .cf-panel button[aria-pressed=true]{transform:skewX(-8deg) translateX(-8px);border-left-color:#ff3d9a!important}
  #cf .cf-tabs button{font:900 italic 15px Archivo,sans-serif;text-transform:uppercase;transform:skewX(-10deg);min-width:max-content;padding:6px 16px;white-space:nowrap;letter-spacing:0}#cf .cf-tabs button[aria-selected=true]{border-top:3px solid #ff3d9a}
  @media (max-width:760px){#cf .cf-tag b{font-size:48px!important}}
  body.cf-open .back,body.cf-open [id^=back]{background:#0c0a1ecc;color:#fff;border:1px solid #ffffff44}
  /* C: system */
  #cf[data-look=c] .cf-dof{background:radial-gradient(ellipse 52% 55% at 44% 52%,transparent 35%,#000000f2 100%)}
  #cf[data-look=c] .cf-frame i{border-color:#5ff2ff;filter:drop-shadow(0 0 6px #5ff2ff)}
  #cf[data-look=c] .cf-tag{color:#5ff2ff}#cf[data-look=c] .cf-tag b{font-stretch:100%;font-weight:700;letter-spacing:.3em;font-size:34px;text-shadow:0 0 16px #5ff2ff}
  #cf[data-look=c] .cf-panel{background:#031420d9;border:1px solid #5ff2ff;box-shadow:0 0 26px #5ff2ff55,inset 0 0 30px #5ff2ff22;clip-path:none;text-align:center;animation:cfopen .35s ease-out}@keyframes cfopen{from{clip-path:inset(50% 0)}to{clip-path:inset(-40px)}}
  #cf[data-look=c] .cf-panel p{color:#5ff2ff}#cf[data-look=c] .cf-panel h2{font-stretch:100%;font-size:24px;letter-spacing:.28em;border:1px solid #5ff2ff88;padding:8px;text-shadow:0 0 12px #5ff2ff}#cf[data-look=c] .cf-panel dl{text-align:left}
  #cf[data-look=c] .cf-panel button{background:#5ff2ff0f;border:1px solid #5ff2ff44;color:#dffcff}#cf[data-look=c] .cf-panel button[aria-pressed=true]{background:#5ff2ff;color:#02121c;box-shadow:0 0 18px #5ff2ff}
  #cf[data-look=c] .cf-tabs{background:#031420e6;border:1px solid #5ff2ff;box-shadow:0 0 18px #5ff2ff44}#cf[data-look=c] .cf-tabs button[aria-selected=true]{background:#5ff2ff2e;border-top-color:#5ff2ff;text-shadow:0 0 10px #5ff2ff}
  #cf>.cf-quick{pointer-events:auto;right:200px;top:16px;display:flex;gap:8px}#cf>.cf-quick button{display:flex;align-items:center;justify-content:center;min-height:42px;padding:0 16px;font:900 italic 14px Archivo,sans-serif;text-transform:uppercase;color:#5ff2ff;background:#031420e6;border:1px solid #5ff2ff;cursor:pointer}@media (max-width:760px){#cf>.cf-quick button{min-height:38px;padding:0 12px;font-size:12px}}
  .cf-quick a{display:flex;align-items:center;min-height:42px;padding:0 16px;font:900 italic 14px Archivo,sans-serif;text-transform:uppercase;color:#dffcff;text-decoration:none;background:#031420e6;border:1px solid #5ff2ff;box-shadow:0 0 12px #5ff2ff44}.cf-quick a:first-child{background:#5ff2ff;color:#02121c}
  @media (max-width:760px){#cf>.cf-quick{right:14px;top:70px;flex-direction:column}.cf-quick a{min-height:38px;justify-content:center;padding:0 12px;font-size:12px}}
  body.warping #cf,body.warping #mast,body.warping #back,body.warping .hint,body.warping .tip,body.warping #slate{opacity:0!important;visibility:hidden!important;transition:opacity .25s,visibility 0s .25s}
  #cf button:focus-visible{outline:2px solid #22e5ff;outline-offset:2px}
  body.cf-open .hint{display:none}body.cf-open .back,body.cf-open [id^=back]{z-index:50}
  @media (max-width:760px){.cf-frame{inset:6px}.cf-tag{left:16px;top:68px}.cf-tag b{font-size:30px}.cf-panel{left:10px;right:10px;width:auto;top:auto;bottom:88px;max-height:34vh;padding:14px 16px}.cf-panel h2{font-size:26px}.cf-panel dl{margin:8px 0;font-size:12px}.cf-tabs{bottom:12px;width:calc(100vw - 20px)}.cf-tabs button{min-width:76px}}
  @media (max-width:760px){
    #cf .cf-dof{-webkit-mask-image:radial-gradient(ellipse 70% 38% at 50% 44%,transparent 60%,#000 100%);mask-image:radial-gradient(ellipse 70% 38% at 50% 44%,transparent 60%,#000 100%)}
    #cf .cf-panel{display:flex;flex-wrap:nowrap;gap:8px;overflow-x:auto;overflow-y:hidden;max-height:none;padding:30px 12px 10px;bottom:calc(76px + env(safe-area-inset-bottom));scrollbar-width:none}
    #cf .cf-panel p{position:absolute;left:12px;top:10px}#cf .cf-panel h2{display:none}
    #cf .cf-panel dl{flex:1 0 100%;grid-template-columns:52px 1fr;gap:3px 8px;margin:0}
    #cf .cf-panel dl~button{display:none}
    #cf .cf-panel button{flex:0 0 auto;width:auto;margin:0;min-height:46px}
    #cf .cf-tabs{bottom:calc(10px + env(safe-area-inset-bottom))}
  }
  `));
  const quick = el('div', { class: 'cf-quick' }, el('a', { href: '/book' }, 'Book a call'), el('a', { href: '/cv' }, 'Résumé'));
  const panel = el('aside', { class: 'cf-panel', 'aria-live': 'polite' }), tabs = el('nav', { class: 'cf-tabs', 'aria-label': 'Character file' });
  const hud = el('div', { id: 'cf' }, el('div', { class: 'cf-dof' }), el('div', { class: 'cf-frame' }, el('i'), el('i'), el('i'), el('i')), el('div', { class: 'cf-tag' }, 'CHARACTER FILE · No.02', el('b', {}, 'JAMES')), panel, tabs);
  hud.append(quick);
  document.body.append(hud);
  const tour = makeTour({ flyTo, camera, look: ctx.look, reduce, enter: () => enter(), wide: () => ctx.wide(), onStop: (i) => pick(i), stops: [
    { title: 'I direct agents', go: () => { setPose('stand'); goChair(1.8); }, text: () => 'James Olusoga, software engineer in Toronto. Builds production AI. Open to roles.' },
    ...GATES.map((g, i) => ({ title: g.title, go: () => gate(i), text: () => ctx.line(g) })),
    { title: 'The crew', go: () => (narrow() ? flyTo(V(0, 5.4, 6.6), V(0, .2, -2.2), 1.6) : crewShot(0)), text: () => 'Every agent on set is a real project at work, each screen on its live numbers.' },
    { title: 'James OS', go: () => (narrow() ? flyTo(V(MONITOR.x, 3.15, MONITOR.z + 2.5), V(MONITOR.x, .8, MONITOR.z), 1.6) : deskShot()), text: () => 'The computer opens. Go inside after the tour to read the work like a desktop.' },
    { title: 'Talk to him', go: () => { setPose('stand'); goChair(1.8); }, text: () => 'Book a call or take the résumé with you.' },
  ] });
  quick.append(el('button', { type: 'button', on: () => tour.start() }, 'Tour'));
  hud.dataset.look = 'c';
  let swipe = null;
  addEventListener('touchstart', (e) => { swipe = hud.classList.contains('on') && !e.target.closest('.cf-panel,.cf-tabs,button,a') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  addEventListener('touchend', (e) => { if (!swipe) return; const dx = e.changedTouches[0].clientX - swipe[0], dy = e.changedTouches[0].clientY - swipe[1]; swipe = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return; const i = [...tabs.children].findIndex((b) => b.getAttribute('aria-selected') === 'true'), n = (i + (dx < 0 ? 1 : TABS.length - 1)) % TABS.length;
    pick(n); tabs.children[n].scrollIntoView({ inline: 'center', block: 'nearest' }); }, { passive: true });
  function show(i) {
    const t = TABS[i];
    [...tabs.children].forEach((b, n) => b.setAttribute('aria-selected', n === i));
    const info = t.info ? [el('dl', {}, ...t.info.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))] : [];
    const rows = t.rows.filter((r) => !r[3] || r[3]()).map(([name, note, fn]) => { const b = el('button', { type: 'button', 'aria-pressed': 'false' }, name, el('small', {}, note));
      b.addEventListener('click', () => { for (const x of panel.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); fn(); }); return b; });
    panel.replaceChildren(el('p', {}, `${String(i + 1).padStart(2, '0')} / ${t.kicker}`), el('h2', {}, t.id), ...info, ...rows);
  }
  const pick = (i) => { if (cam7 && !cur.startsWith('shoot')) restCamera(); shotName = 'main'; move = null; if (mood !== 'calm') { mood = 'calm'; me.alive.face(mood); } show(i); TABS[i].at(); };
  const addTab = (t, i) => tabs.append(el('button', { type: 'button', role: 'tab', on: () => pick(i) }, el('small', {}, String(i + 1).padStart(2, '0')), t.id));
  TABS.forEach(addTab);
  // her corner of the set: private, and only there when her model is
  let shootTick = null;
  buildOnSet(T, { scene, prop, hits, hitMat, camera, reduce,
    cameraProp: () => prop('a7rv.glb', .27),
    director: async () => { const k = await load('james-shoot.glb', 1.62).catch(() => load('james-j4.glb', 1.62)); addBraids(T, k, grad); const all = makePoses(k), q = new T.Quaternion();
      k.pose = (from, to, t) => { const a = all[from], b = all[to], u = Math.min(1, Math.max(0, t)); for (const n in k.B) k.B[n].quaternion.copy(a.q[n]).slerp(q.copy(b.q[n]), u); k.B.Hips.position.lerpVectors(a.hip, b.hip, u); };
      k.pose('shootUp', 'shootUp', 1); return k; },
  }).then(({ shot, phone, update }) => { shootTick = update; const at = () => { spotTo = 0; return narrow() ? flyTo(phone.pos, phone.look, 1.4) : aside(shot.pos, shot.look, .17); };
    TABS.push({ id: 'On set', kicker: 'The shoot', at, rows: [['Behind the camera','Director', at]] }); addTab(TABS.at(-1), TABS.length - 1); }).catch((e) => console.warn('on set not built', e.message));
  const bar = document.querySelector('a[href="/book"]')?.parentElement;
  if (bar) bar.prepend(el('button', { type: 'button', class: bar.querySelector('button')?.className || '', id: 'cfBtn', on: () => enter() }, 'Menu'));

  const tick = (t) => {
     if (night !== nightTo) { night = reduce ? nightTo : T.MathUtils.clamp(night + Math.sign(nightTo - night) * .03, 0, 1); paintNight(night); }
    if (!jumping) digi(t);
    shootTick?.(t);
    { const to = ['stand','shootUp','crouch'].includes(cur) ? C.x - 1.05 : C.x; chair.position.x = reduce ? to : chair.position.x + (to - chair.position.x) * .12; chair.rotation.y = (chair.position.x - C.x) * -.45; }
    if (cam7) { if (cur.startsWith('shoot')) { me.man.updateMatrixWorld(true); const a = me.B.LeftHand.getWorldPosition(V()), b = me.B.RightHand.getWorldPosition(V()); cam7.position.copy(a.add(b).multiplyScalar(.5)).add(V(0,-.06,.05)); cam7.rotation.set(0, -Math.PI / 2 + 1.5708, 0); } }
    if (knight && !reduce) knight.position.y = DESK.top + .035 + Math.max(0, Math.sin(t / 700)) * .012;
    if (blend < 1) { blend = reduce ? 1 : Math.min(1, (t - t0) / 520); apply(from, poses[cur], 1 - Math.pow(1 - blend, 3)); }
    else if (!reduce) { apply(poses[cur], poses[cur], 1); const q = new T.Quaternion().setFromAxisAngle(V(1,0,0), Math.sin(t / 900) * .014); me.B.Spine1.quaternion.multiply(q); me.B.Head.quaternion.multiply(q.invert()); }
    me.alive.eyes(t, reduce);
    if (move && clips && cur === 'stand' && blend >= 1) me.alive.dance(clips[move.name], Math.max(0, t - move.t0) / 1000, Math.min(1, Math.max(0, t - move.t0) / 450), poses.stand.at.y);
    else if (!reduce && spot > .5 && (cur === 'stand' || cur === 'seated') && shotName !== 'back') {
      // he looks at the pointer; on a phone, or once it rests, he glances about on his own
      const live = t - pointed < 2500, k = live ? .08 : .025;
      yaw += ((live ? aimX * .42 : Math.sin(t / 2600) * .17) - yaw) * k;
      pitch += ((live ? aimY * .16 : Math.sin(t / 3700) * .04) - pitch) * k;
      if (blend >= 1) me.alive.look(yaw, pitch);
    }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick);

  let last = null, tabNow = 'Home', free = false;
  try { free = sessionStorage.getItem('cf.free') === '1'; } catch { /* storage blocked */ }
  const backLabel = (t) => { const b = document.getElementById('back'); if (b) b.textContent = t; };
  const setFree = (v) => { free = v; try { sessionStorage.setItem('cf.free', v ? '1' : '0'); } catch { /* fine */ } };
  const sway = (t) => [Math.sin(t * .28) * .32, 0];
  // coming home from her world: hold the dark until the device is there, then back out of its screen
  if (ARRIVING && !reduce) {
    jumping = true; document.body.classList.add('warping');
    const wait = setInterval(() => {
      if (!pact || !ctx.shown()) return;
      clearInterval(wait);
      const home = { pos: camera.position.clone(), look: ctx.look.clone() };
      ctx.ride(emerge(T, { renderer: ctx.renderer, scene, camera, face: pactFace(), home, art: WARP_ART,
        done: () => { jumping = false; ctx.ride(null); document.body.classList.remove('warping'); } }));
      requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('warped')));
    }, 120);
  }
  // offered once the set is up, never over the warp
  if (!ARRIVING) { const ready = setInterval(() => { if (!ctx.shown()) return; clearInterval(ready); if (!hud.classList.contains('on')) tour.offer(); }, 300); }
  return {
    jump,
    setFree,
    free: () => free,
    tab: () => tabNow,
    stage(camera, dt) {
      spot = reduce ? spotTo : T.MathUtils.clamp(spot + Math.sign(spotTo - spot) * dt * 2.4, 0, 1);
      face.intensity = 1.1 * spot; hair.intensity = 4 * spot; me.skin.material.emissiveIntensity = .32 - .04 * spot;
      hud.classList.toggle('spot', spot > .5);
      if (spot < .02) return false;
      spotlight(camera, [me.man, ring, ...(cam7 && cur.startsWith('shoot') ? [cam7] : [])], spot);
      if (snap) { snap = false; keep(ctx.renderer.domElement); }
      return true;
    },
    drift(camera, aim, t, still) { if (reduce || still || !hud.classList.contains('on')) { last = null; return; }
      const o = sway(t); if (last) { camera.position.x += o[0] - last[0]; camera.position.y += o[1] - last[1]; camera.lookAt(aim); } last = o; },
    open(tab) { warm(); tour.withdraw(); setFree(false); backLabel('Free look · Esc'); setPose('stand'); nightTo = 1; hud.classList.add('on'); document.body.classList.add('cf-open'); pick(Math.max(0, TABS.findIndex((x) => x.id === tab))); },
    close() { spotTo = 0; shotName = 'main'; tour.end(); if (hud.classList.contains('on')) tabNow = tabs.querySelector('[aria-selected=true]')?.lastChild?.textContent || 'Home'; backLabel('Back · Esc'); hud.classList.remove('on'); document.body.classList.remove('cf-open'); nightTo = 0; setPose('stand'); },
  };
}
