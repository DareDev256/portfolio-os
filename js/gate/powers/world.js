// What the world does when he does something: his doubles, his shadow, cracks, dust, the line a foot leaves, things that come apart,
// and Toronto. Every piece takes a time and looks the same each time it is asked, so a film of it can be made frame by frame.
const clamp = (x) => Math.min(1, Math.max(0, x)), sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, out = (x) => 1 - (1 - clamp(x)) ** 4;
const dice = (n) => { const x = Math.sin(n * 91.3458) * 47453.5453; return x - Math.floor(x); };
const JAG = 'float dice(float n){return fract(sin(n*91.3458)*47453.5453);}float jag(float y,float s){float i=floor(y),f=y-i;return mix(dice(i+s),dice(i+1.+s),f);}';
const SKIN = `#include <common>
#include <skinning_pars_vertex>
`, SKINNED = `
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 w=modelMatrix*vec4(transformed,1.);`;

/** Meshes that move with his bones but are drawn another way: his shadow on the ground, his reflection. */
export function makeTwin(T, figure, material) {
    const made = []; figure.man.updateMatrixWorld(true);
    figure.man.traverse((o) => { if (o.isSkinnedMesh && o.visible && o.material.isMeshToonMaterial && !figure.under?.includes(o)) made.push(o); });
    return made.map((o) => { const m = new T.SkinnedMesh(o.geometry, material); m.bind(o.skeleton, o.bindMatrix); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.frustumCulled = false; o.parent.add(m); return m; });
}
export const shadowMaterial = (T, color) => new T.ShaderMaterial({ uniforms: { tint: { value: new T.Color(color) }, sun: { value: new T.Vector2(-.42, -.30) }, floor: { value: .004 } }, side: T.DoubleSide,
    vertexShader: `${SKIN}uniform vec2 sun;uniform float floor;void main(){${SKINNED}
float h=max(0.,w.y);w.xz+=sun*h;w.y=floor;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: 'uniform vec3 tint;void main(){gl_FragColor=vec4(tint,1.);\n#include <colorspace_fragment>\n}' });
export const mirrorMaterial = (T) => new T.ShaderMaterial({ uniforms: { show: { value: 0 }, time: { value: 0 } }, side: T.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `${SKIN}varying vec3 n_;varying float y_;uniform float time;void main(){${SKINNED}
y_=w.y;w.x+=sin(w.y*14.+time*2.4)*.012*(.3+w.y);w.y=-w.y-.01;n_=normalize(mat3(modelMatrix)*objectNormal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: 'varying vec3 n_;varying float y_;uniform float show;void main(){float k=pow(1.-abs(n_.z),2.);gl_FragColor=vec4(mix(vec3(.012),vec3(0.378,0.099,0.900),k*.7),show*(1.-smoothstep(0.,1.7,y_)));\n#include <colorspace_fragment>\n}' });

// --- PHASING. Moments of him that hang in the air. Copied from the lab (lab5.js) and made to work over any colour.
/** `dark`: with what is in his hood, which is only dark. */
export function makeGhosts(T, figure, scene, count = 12, { dark = false } = {}) {
    const source = []; figure.man.traverse((o) => { if (o.isSkinnedMesh && o.visible && o.material.isMeshToonMaterial && ((dark && o === figure.skin) || !figure.under?.includes(o))) source.push(o); });
    const all = Array.from({ length: count }, (_, i) => {
        const u = { al: { value: 0 }, age: { value: 0 }, tint: { value: new T.Color() }, map: { value: null }, way: { value: new T.Vector3(1, 0, 0) }, sd: { value: i * 7.3 }, slip: { value: new T.Vector3() }, solid: { value: 0 }, low: { value: 0 }, own: { value: 0 }, deep: { value: 1 }, big: { value: 1 }, about: { value: new T.Vector3() } };
        const parts = source.map((o) => { const m = new T.ShaderMaterial({ uniforms: { ...u, map: { value: o.material.map }, has: { value: o.material.map ? 1 : 0 }, bare: { value: o.geometry.attributes.gateCloth ? 0 : 1 }, pit: { value: dark && o === figure.skin ? 1 : 0 } }, transparent: true,
            vertexShader: `${SKIN}attribute vec3 gateCloth;varying float k_,g_;uniform float has,bare;varying vec3 n_,e_;varying vec2 u_;varying float y_;uniform vec3 way,slip,about;uniform float age,sd,big;float h_(float a){return fract(sin(a*91.3+sd)*4375.5);}
void main(){${SKINNED}
k_=mix(smoothstep(.30,.72,gateCloth.g),1.,max(has,bare));u_=uv;y_=w.y;float r=h_(floor(w.y*26.)),r2=h_(floor(w.y*7.)+40.);w.xyz+=way*((r-.5)*.07+(r2-.5)*.20*step(.55,r2))*age*2.8;w.xyz=about+(w.xyz-about)*big+slip;g_=w.y;vec4 q=viewMatrix*w;n_=normalize(mat3(viewMatrix)*mat3(modelMatrix)*objectNormal);e_=normalize(-q.xyz);gl_Position=projectionMatrix*q;}`,
            fragmentShader: `varying float k_,g_;varying vec3 n_,e_;varying vec2 u_;varying float y_;uniform sampler2D map;uniform vec3 tint;uniform float al,age,sd,has,solid,deep,low,own,pit;void main(){if(g_<low)discard;float cut=fract(sin(floor(y_*30.)*17.7+sd)*913.);if(cut<age*1.15-.15)discard;
float f=pow(1.-clamp(abs(dot(normalize(n_),normalize(e_))),0.,1.),1.5),ln=.70+.30*step(.35,fract(y_*52.));float g=has>.5?dot(texture2D(map,u_).rgb,vec3(.3,.59,.11)):.10;float lit=step(.45,dot(normalize(n_),normalize(vec3(-.46,.62,.64))));
gl_FragColor=vec4(mix(tint*(.80+.35*f),vec3(.018+g*.25+lit*.022)*deep+tint*smoothstep(.16,.62,f)*1.1,solid)*mix(1.,k_,solid),al*mix((f*.95+.16+g*.5)*ln,1.,solid));
if(own>0.){vec3 c=has>.5?texture2D(map,u_).rgb:vec3(.012);gl_FragColor.rgb=mix(gl_FragColor.rgb,(c*(.44+.66*lit)+.005+.008*lit)*vec3(1.02,.90,1.16)+tint*smoothstep(.50,.84,f)*1.35,own);}if(pit>0.)gl_FragColor.rgb=vec3(0.);
#include <colorspace_fragment>
}` });
            const skeleton = new T.Skeleton(o.skeleton.bones, o.skeleton.boneInverses); skeleton.update = () => {}; skeleton.boneMatrices = new Float32Array(o.skeleton.boneMatrices.length); skeleton.computeBoneTexture();
            const q = new T.SkinnedMesh(o.geometry, m); q.skeleton = skeleton; q.bindMatrix.copy(o.bindMatrix); q.matrixAutoUpdate = false; q.frustumCulled = false; q.renderOrder = 6; q.visible = false; scene.add(q); return [q, o]; });
        return { u, parts, from: 0, life: 0, slide: new T.Vector3() };
    });
    let next = 0;
    const take = (g) => { figure.man.updateMatrixWorld(true); for (const [q, o] of g.parts) { o.skeleton.update(); q.matrix.copy(o.matrixWorld); q.matrixWorldNeedsUpdate = true; q.skeleton.boneMatrices.set(o.skeleton.boneMatrices); q.skeleton.boneTexture.needsUpdate = true; } };
    return {
        /** Keep him as he is posed right now. It comes at `at` and is gone `life` later; `slide` is where it comes from, and it ends on him. */
        keep({ at, life = .6, tint = '#ffffff', way, slide, arrive = false }) { const g = all[next++ % count]; take(g); Object.assign(g, { from: at, life, arrive, held: false }); g.u.solid.value = 0; g.u.big.value = 1; g.u.tint.value.set(tint); if (way) g.u.way.value.copy(way); g.slide.set(0, 0, 0); if (slide) g.slide.copy(slide); },
        /** A double that stays and moves: call it every frame while he is posed as the double should be. */
        hold(i, { tint, show = 1, age = 0, deep = 1, big = 1, about = null, by = null }) { const g = all[count - 1 - i]; take(g); g.held = true; g.life = 0; g.u.tint.value.set(tint); g.u.solid.value = 1; g.u.deep.value = deep; g.u.big.value = big; if (about) g.u.about.value.copy(about); g.u.al.value = 1; g.u.age.value = Math.max(age, 1 - show); g.u.slip.value.set(0, 0, 0); if (by) g.u.slip.value.copy(by); for (const [q] of g.parts) q.visible = show > .02; },
        /** A double that stands still where he was posed when it was first asked for. `up`: 0 under the ground, 1 all of it out. */
        stand(i, { tint, up = 1, age = 0, pose }) { const g = all[count - 1 - i]; if (!g.held) { pose(); take(g); g.held = true; g.life = 0; g.u.tint.value.set(tint); g.u.solid.value = 1; g.u.deep.value = .10; g.u.big.value = 1; g.u.al.value = 1; } g.u.age.value = age; g.u.slip.value.set(0, -1.75 * (1 - up), 0); for (const [q] of g.parts) q.visible = up > .01 && age < 1; },
        /** A double that is put somewhere once and stays there, in a world without a floor. `wear` tears it, 0 to 1, and takes it `k` of the way to `to`. */
        put(i, { tint, way }) { const g = all[i]; take(g); g.held = true; g.life = 0; const { u } = g; u.tint.value.set(tint); u.solid.value = 1; u.deep.value = 1; u.big.value = 1; u.al.value = 1; u.low.value = -999; u.own.value = 1; u.age.value = 1; u.slip.value.set(0, 0, 0); if (way) u.way.value.copy(way); },
        wear(i, age, { from, to, k = 0 } = {}) { const g = all[i]; g.u.age.value = age; if (to) { g.u.about.value.copy(from); g.u.big.value = 1 - .85 * k; g.u.slip.value.subVectors(to, from).multiplyScalar(k); } for (const [q] of g.parts) q.visible = age < 1 && k < 1; },
        letGo() { for (const g of all) if (g.held) { g.held = false; for (const [q] of g.parts) q.visible = false; } },
        update(time) { for (const g of all) { if (g.held) continue; const a = g.life ? (time - g.from) / g.life : 2, on = a > 0 && a < 1; for (const [q] of g.parts) q.visible = on; if (!on) continue; g.u.age.value = g.arrive ? 1 - Math.min(1, a * 1.6) : a; g.u.al.value = g.arrive ? Math.sin(Math.PI * a) : Math.min(1, a * 14) * (1 - a) ** .8; g.u.slip.value.copy(g.slide).multiplyScalar(1 - sm(a * 1.25)); } },
        clear() { for (const g of all) { g.life = 0; g.held = false; } },
    };
}

// --- THE SCREEN CRACK. The moment becomes one still picture; it cracks from a point, strains, and is pulled apart like cloth.
export function makeCrack(T, renderer) {
    const u = { map: { value: null }, t: { value: 0 }, r: { value: 0 }, ar: { value: 1 }, from: { value: new T.Vector2(.5, .5) }, slant: { value: 1.5 } }, scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D map;uniform float t,r,ar,slant;uniform vec2 from;${JAG}
void main(){float run=1.-pow(1.-clamp(t/.42,0.,1.),2.),held=smoothstep(.0,.16,t),fl=clamp(r/.95,0.,1.);fl=pow(fl,1.6)*(1.35-.35*fl);float w=max(ar,1.);
vec2 e=vec2(cos(slant),sin(slant)),n=vec2(-e.y,e.x),p=(u-from)*vec2(ar,1.);float again=floor(t*14.),shake=(dice(again)-.5)*.018*held*(1.-fl)*smoothstep(.1,.7,t);
float s=dot(p,e),hf=dot(p,n)-(jag(s*2.3+60.,3.)-.5)*.20-(jag(s*7.1+90.,8.)-.5)*.05-shake,up=hf<0.?-1.:1.,sd=up*8.5+9.;
float taper=pow(max(0.,1.-abs(s)/max(run*(w+.5),.001)),.55),gape=(.010+.036*smoothstep(.2,.75,t))*held*taper+(w*.6+1.1)*fl*mix(taper,1.,min(1.,fl*1.6));
float teeth=gape*.55*(jag(s*3.3+80.,sd)-.5)+min(gape,.11)*.62*(jag(s*15.+70.,sd+again)-.5),d=abs(hf)-gape-teeth,fine=.0022,glow=1.-fl;if(taper<=0.)d=max(d,fine);
vec3 red=vec3(0.420,0.140,1.000),blue=vec3(.16,.34,1.),side=up>0.?red:blue;
if(d<=-fine){float g=exp(d/.022);float a=max(.96*(1.-smoothstep(.0,.25,r)),g*.9*glow);gl_FragColor=vec4(mix(vec3(1.),side,smoothstep(0.,.055,-d+.0)*.55)*(.75+.25*g),a);return;}
float pull=gape*mix(1.,.72,smoothstep(0.,1.1,d));vec2 q=p-n*up*pull,back=from+q/vec2(ar,1.);float far=length(p),wave=exp(-pow((far-t*2.6)/.10,2.))*exp(-t*2.2);
vec2 b2=clamp(back-p/max(far,.001)*wave*.05,.002,.998);float ca=.003*held+wave*.012;vec3 old=vec3(texture2D(map,b2+vec2(ca,0.)).r,texture2D(map,b2).g,texture2D(map,b2-vec2(ca,0.)).b);
float dead=smoothstep(.05,-.05,far-t*2.6);old=mix(old,dot(old,vec3(.3,.59,.11))*vec3(.74,.86,1.18)*1.12,dead*.88);old*=mix(1.,.45+.55*smoothstep(0.,.16,d),held);
float hair=1.;for(int i=0;i<13;i++){float k=float(i),wh=(k/12.-.47)*(w+.35)*1.25+(dice(k+20.)-.5)*.14,hand=mod(k,2.)<1.?1.:-1.,lean=hand*(.55+.95*dice(k+30.));vec2 m=vec2(dot(q,e)-wh,dot(q,n)-(jag(wh*2.3+60.,3.)-.5)*.20-(jag(wh*7.1+90.,8.)-.5)*.05),way=vec2(cos(lean),sin(lean));
float l=dot(m,way),whole=(.22+.55*dice(k+40.))*smoothstep(0.,.45,t-abs(wh)*.28),x=m.y*way.x-m.x*way.y-(jag(l*13.+60.,k*3.)-.5)*.09*smoothstep(0.,.07,l);if(whole>.02&&l>-.01&&l<whole)hair=min(hair,abs(x)-.0036*(1.-l/whole));}
old=mix(old,vec3(1.),(1.-smoothstep(0.,.0024,hair))*held*.9);old+=side*.16*exp(-max(hair,0.)/.012)*held;
old=mix(old,vec3(.02,.02,.05),(1.-smoothstep(.009,.012,d+.006*jag(s*23.+50.,sd)))*held);old+=side*.75*exp(-max(d,0.)/.045)*held*glow;old=mix(old,vec3(1.),(1.-smoothstep(.0018,.0056,abs(d)))*held*min(1.,glow*3.+.35));gl_FragColor=vec4(old,1.);}` });
    const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), m); sheet.frustumCulled = false; scene.add(sheet); let still = null, began = null, opens = 0, due = null; const size = new T.Vector2();
    return {
        /** At the end of this frame, freeze it and crack it from (x, y), each 0 to 1. It is pulled open `after` seconds later. */
        from(x, y, time, after = .75) { due = { x, y, time, after }; },
        /** Draw it once where nobody sees it, so that the first blow does not wait for it. */
        warm() { const small = new T.WebGLRenderTarget(8, 8), was = renderer.getRenderTarget(); renderer.setRenderTarget(small); renderer.render(scene, cam); renderer.setRenderTarget(was); small.dispose(); },
        stop() { began = due = null; }, get on() { return began !== null; },
        draw(time) {
            if (due) { renderer.getDrawingBufferSize(size); if (!still || still.image.width !== size.x || still.image.height !== size.y) { still?.dispose(); still = new T.FramebufferTexture(size.x, size.y); still.minFilter = still.magFilter = T.LinearFilter; } renderer.copyFramebufferToTexture(still); u.map.value = still; u.from.value.set(due.x, due.y); u.ar.value = size.x / size.y; u.slant.value = u.ar.value < .8 ? 1.46 : 1.62; began = due.time; opens = due.after; due = null; }
            if (began === null) return; const t = time - began; if (t > opens + 1.2 || t < 0) { began = null; return; }
            u.t.value = t; u.r.value = Math.max(0, t - opens); const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(scene, cam); renderer.autoClear = auto;
        },
    };
}

// --- The ground under him: hair cracks from where he came down, and dust that leaves by getting smaller.
export function makeGround(T, scene, count = 4) {
    const marks = Array.from({ length: count }, (_, i) => { const u = { t: { value: 9 }, big: { value: 1 }, seed: { value: i * 13.7 }, ink: { value: new T.Color('#0b031a') } }, m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 p;uniform float big;void main(){p=position.xy*big*1.25;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*big*1.25,1.);}',
        fragmentShader: `varying vec2 p;uniform float t,big,seed;uniform vec3 ink;${JAG}
void main(){float d=1.,run=1.-pow(1.-clamp(t/.16,0.,1.),3.),heal=smoothstep(1.5,2.6,t);for(int i=0;i<11;i++){float k=float(i),a=(k+.7*dice(k+seed))*.5712,l=big*(.42+.75*dice(k+seed+9.))*run;vec2 w=vec2(cos(a),sin(a));float s=dot(p,w),x=p.y*w.x-p.x*w.y-(jag(s*7.+30.,k*3.+seed)-.5)*.22*smoothstep(0.,.25,s);if(s>-.02&&s<l)d=min(d,abs(x)-.019*big*(1.-s/max(l,.001))*(1.-heal));
float f=l*(.35+.3*dice(k+seed+20.)),b=a+(dice(k+seed+30.)<.5?-1.:1.)*.7;vec2 o=w*f+vec2(-w.y,w.x)*(jag(f*7.+30.,k*3.+seed)-.5)*.22*smoothstep(0.,.25,f),v=vec2(cos(b),sin(b)),q=p-o;float s2=dot(q,v),x2=q.y*v.x-q.x*v.y-(jag(s2*11.+30.,k+seed+5.)-.5)*.10*smoothstep(0.,.1,s2),l2=l*.42*smoothstep(.4,1.,run);if(s2>0.&&s2<l2)d=min(d,abs(x2)-.010*big*(1.-s2/max(l2,.001))*(1.-heal));}
float a_=1.-smoothstep(-.001,.004,d);if(a_<.02||heal>.99)discard;gl_FragColor=vec4(ink,a_);
#include <colorspace_fragment>
}` })); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 1; scene.add(m); return { m, u, at: -9 }; });
    const PUFFS = 48, ball = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshToonMaterial({ color: '#975cff', emissive: '#975cff', emissiveIntensity: .62 }), PUFFS); ball.frustumCulled = false; scene.add(ball); const puffs = Array.from({ length: PUFFS }, () => ({ at: -9, life: 1 })), M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), K = new T.Vector3(); let next = 0, n = 0;
    return {
        ink: (color, dust) => { marks.forEach(({ u }) => u.ink.value.set(color)); if (dust) { ball.material.color.set(dust); ball.material.emissive.set(dust); } },
        crack(p, big, time) { const k = marks[next++ % count]; k.at = time; k.u.big.value = big; k.m.position.set(p.x, .006, p.z); },
        dust(p, hard, time, many = 10) { for (let i = 0; i < many; i++) { const a = (i + dice(n + i) * .7) / many * Math.PI * 2, f = puffs[n++ % PUFFS]; Object.assign(f, { at: time + dice(n) * .03, life: .38 + dice(n + 3) * .34, x: p.x + Math.cos(a) * .16, z: p.z + Math.sin(a) * .16, dx: Math.cos(a) * hard * (.35 + dice(n + 5) * .5), dz: Math.sin(a) * hard * (.35 + dice(n + 5) * .5), up: .05 + dice(n + 7) * .16 * hard, r: (.060 + dice(n + 9) * .085) * Math.sqrt(hard) }); } },
        update(time) { for (const k of marks) { const t = time - k.at; k.m.visible = t >= 0 && t < 2.6; k.u.t.value = t; }
            puffs.forEach((f, i) => { const u = (time - f.at) / f.life; if (u <= 0 || u >= 1) M.makeScale(0, 0, 0); else { const go = out(u * .8); M.compose(P.set(f.x + f.dx * go, f.r * .5 + f.up * go, f.z + f.dz * go), Q, K.set(1, .62, 1).multiplyScalar(f.r * Math.min(1, u * 9) * (1 - u) ** .7)); } ball.setMatrixAt(i, M); }); ball.instanceMatrix.needsUpdate = true; },
        clear() { for (const k of marks) k.at = -9; for (const f of puffs) f.at = -9; },
    };
}

/** The line a fist or a foot draws: where it has just been, thick where it is now. */
export function makeTrail(T, scene, color = '#ffffff') {
    const N = 18, pos = new Float32Array(N * 6), g = new T.BufferGeometry(), id = []; for (let i = 0; i < N - 1; i++) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(id);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, side: T.DoubleSide })); m.frustumCulled = false; m.visible = false; scene.add(m); const a = new T.Vector3(), b = new T.Vector3(), way = new T.Vector3(), eye = new T.Vector3();
    return { mesh: m, draw(where, t, long, wide, camera) { m.visible = true; for (let i = 0; i < N; i++) { const u = i / (N - 1); where(t - long * u, a); where(t - long * u - .012, b); way.subVectors(a, b); eye.subVectors(camera.position, a); way.cross(eye).normalize().multiplyScalar(wide * Math.sin(Math.PI * Math.min(1, (1 - u) * .93 + .07) ** 1.6) * (way.lengthSq() > 1e-9 ? 1 : 0)); a.toArray(pos, i * 6); a.add(way).toArray(pos, i * 6 + 3); } g.attributes.position.needsUpdate = true; } };
}
/** Long straight cuts through the air: they arrive at once and leave by getting thin. */
export function makeSlashes(T, scene, count = 40) {
    const g = new T.InstancedBufferGeometry(); const strip = [], id = [], N = 16; for (let i = 0; i <= N; i++) { strip.push(i / N, -1, 0, i / N, 1, 0); if (i < N) id.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } g.setAttribute('position', new T.Float32BufferAttribute(strip, 3)); g.setIndex(id); g.instanceCount = count;
    const A = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3), B = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3), W = new T.InstancedBufferAttribute(new Float32Array(count * 3).fill(-9), 3); g.setAttribute('a', A); g.setAttribute('b', B); g.setAttribute('when', W);
    const u = { time: { value: 0 }, tint: { value: new T.Color('#fff') } }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: `attribute vec3 a,b,when;uniform float time;varying float u;void main(){float t=(time-when.x)/when.y,run=1.-pow(1.-clamp(t/.22,0.,1.),3.);u=position.x;vec3 p=mix(a,b,u*run);vec4 q=viewMatrix*vec4(p,1.),z=viewMatrix*vec4(b-a,0.);float w=when.z*pow(max(0.,sin(3.14159*u)),.8)*(1.-smoothstep(.30,1.,t))*step(0.,t)*step(t,1.);vec2 n=normalize(vec2(-z.y,z.x)+1e-6);q.xy+=n*w*position.y;gl_Position=projectionMatrix*q;}`, fragmentShader: 'uniform vec3 tint;void main(){gl_FragColor=vec4(tint,1.);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 8; scene.add(m); let next = 0;
    return { tint: u.tint.value, cut(from, to, at, life = .5, wide = .03) { const i = next++ % count; from.toArray(A.array, i * 3); to.toArray(B.array, i * 3); W.array.set([at, life, wide], i * 3); A.needsUpdate = B.needsUpdate = W.needsUpdate = true; }, update(time) { u.time.value = time; }, clear() { W.array.fill(-9); for (let i = 1; i < W.array.length; i += 3) W.array[i] = 1; W.needsUpdate = true; } };
}

/** Upright blocks that rise, are cut on a slant, and slide apart along the cut. `list`: { x, z, w, d, h, up, cut, lean }: when it rises, when it is cut. */
export function makeBlocks(T, scene, list, { body = '#ffffff', shade = '#d5bdff', inside = '#080212', windows = 0, mirror = false, arms = 0 } = {}) {
    const box = new T.BoxGeometry(1, 1, 1); box.translate(0, .5, 0); const g = new T.InstancedBufferGeometry(), n = box.attributes.position.count, pos = [], nor = [], half = [];
    for (const k of [0, 1]) { pos.push(...box.attributes.position.array); nor.push(...box.attributes.normal.array); half.push(...Array(n).fill(k)); }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('half_', new T.Float32BufferAttribute(half, 1)); g.setIndex([...box.index.array, ...[...box.index.array].map((i) => i + n)]); g.instanceCount = list.length;
    const put = (name, size, f) => g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), size));
    put('place', 4, (b) => [b.x, b.z, b.turn ?? 0, b.seed ?? dice(b.x * 3 + b.z)]); put('size', 3, (b) => [b.w, b.h, b.d]); put('when', 4, (b) => [b.up ?? 0, b.cut ?? 99, b.lean ?? .5, b.part ?? .55]);
    const u = { time: { value: -1 }, gone: { value: 99 }, fall: { value: .6 }, arms: { value: arms }, many: { value: list.length }, bend: { value: 0 }, ball: { value: 0 }, lift: { value: 0 }, wave: { value: 0 }, flip: { value: mirror ? -1 : 1 }, dim: { value: 1 }, body: { value: new T.Color(body) }, shade: { value: new T.Color(shade) }, yaw: { value: 0 }, inside: { value: new T.Color(inside) }, windows: { value: windows }, slip: { value: windows ? 1.35 : 1.5 }, rate: { value: windows ? 1.25 : 1.7 }, haze: { value: new T.Color('#6710ff') }, origin: { value: new T.Vector3() } };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: `attribute float half_;attribute vec4 place,when;attribute vec3 size;uniform float time,gone,fall,flip,slip,rate,yaw,bend,ball,lift,wave;uniform vec3 origin;varying vec3 p_,n_,s_;varying float h_,c_,seed_,far_,y_,open_;
void main(){float up=clamp((time-when.x)/.75,0.,1.);up=1.-pow(1.-up,3.)*(1.+up*.35);float down=clamp((time-gone-(fall>1.?place.w*.7:0.))/fall,0.,1.);up*=1.-down*down;vec3 p=position*size;p.y*=mix(1.,.30+1.25*pow(.5+.5*sin(time*5.5-sqrt(place.w)*22.),2.),wave);p_=p;n_=normal;s_=size;h_=half_;seed_=place.w;c_=p.y-size.y*when.w-p.x*when.z;float cut=max(0.,time-when.y)*rate;open_=step(1e-4,cut);
float s=min(1.,cut*cut*.55+cut*.05)*size.x*slip;if(half_>.5)p.xy-=vec2(1.,when.z)*sign(when.z)*s*vec2(1.,1.);
p.y-=size.y*(1.-up)*1.02;float a=place.z;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;n_.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*n_.xz;float tip=lift*(place.w-.5)*1.7;vec2 m_=vec2(p.x,p.y-size.y*.5);p.xy=mat2(cos(tip),sin(tip),-sin(tip),cos(tip))*m_+vec2(0.,size.y*.5);p.y+=lift*(.35+place.w*1.5);
vec3 w=p+vec3(place.x,0.,place.y);y_=w.y;
if(bend>0.&&w.z<0.){float R=1./bend,a_=-w.z*bend,q_=R-w.y;w.y=R-q_*cos(a_);w.z=-q_*sin(a_);}
if(ball>0.){float R=1./ball;vec2 e_=normalize(vec2(place.x,place.y)+1e-6);float r_=dot(w.xz,e_),s_2=dot(w.xz,vec2(-e_.y,e_.x)),a_=r_*ball,q_=R+w.y;w.y=q_*cos(a_)-R;w.xz=e_*q_*sin(a_)+vec2(-e_.y,e_.x)*s_2;}
w.y*=flip;w.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*w.xz;w+=origin;vec4 q=viewMatrix*vec4(w,1.);far_=-q.z;gl_Position=projectionMatrix*q;}`,
        fragmentShader: `uniform vec3 body,shade,inside,haze;uniform float windows,flip,dim,arms,many;varying vec3 p_,n_,s_;varying float h_,c_,seed_,far_,y_,open_;float d2(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
void main(){if(y_<0.)discard;if(open_<.5){if(h_>.5)discard;}else if((h_>.5)==(c_<0.))discard;vec3 c;if(gl_FrontFacing!=(flip>0.))c=inside;else{float side=abs(n_.x)>.6?1.:0.;c=n_.y>.5?body*1.05:mix(body,shade,step(.5,abs(n_.x)>.5?(n_.x>0.?1.:0.):0.));
if(arms>0.){float i=floor(seed_*many+.5),m=mod(i,arms/3.);if(m>.5)c*=vec3(0.143,0.035,0.340);}
if(windows>.5&&n_.y<.5){vec2 f=vec2((side>.5?p_.z:p_.x)*3.6+50.,p_.y*3.1),i=floor(f),k=fract(f);float on=step(.80,d2(i+seed_*91.))*step(.26,k.x)*step(.34,k.y)*step(k.x,.78)*step(k.y,.84);float hot=d2(i*3.1+seed_*7.);c+=on*mix(vec3(0.420,0.140,1.000),vec3(1.,.80,.62),step(.35,hot))*(.45+.55*d2(i+7.));c+=vec3(0.420,0.122,1.000)*smoothstep(.10,0.,s_.y-p_.y)*.8;}
if(open_>.5)c=mix(c,windows>.5?vec3(1.):inside,1.-smoothstep(.0,.022+.0030*far_,abs(c_)));}
if(windows>.5){c=mix(c,haze*.42,(1.-exp(-max(0.,far_-12.)*.020))*exp(-y_*.16));if(flip<0.)c*=.34*exp(-y_*.22);}gl_FragColor=vec4(c*dim,1.);
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.visible = false; scene.add(m);
    return { mesh: m, u };
}

// --- HIS DOMAIN. Not a shrine: his own city comes up out of black water behind him, with the tower in the middle of it.
export function makeToronto(T, scene, logo = null) {
    const G = new T.Group(); G.visible = false; scene.add(G); const u = { time: { value: -1 }, spread: { value: 0 }, lit: { value: 0 }, glow: { value: 0 } }, pos = new T.Vector3();
    // The world is swallowed: black runs out from under his feet and up the sky, with a torn edge.
    const dome = new T.Mesh(new T.SphereGeometry(70, 48, 32), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, transparent: true, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 p;uniform float spread,glow,time;${JAG}
void main(){vec3 d=normalize(p);float a=atan(d.x,d.z),h=d.y,climb=spread*1.5-.32,e=h-climb-(jag(a*9.+50.,2.)-.5)*.22-(jag(a*31.+90.,5.)-.5)*.06;if(e>0.)discard;float front=max(0.,-d.z);vec3 c=mix(vec3(0.399,0.079,0.950)*(.30+.70*front),vec3(.008,.004,.012),pow(clamp(h*1.75+.05,0.,1.),.55))*glow;c+=vec3(0.231,0.046,0.550)*exp(-pow(max(0.,h)/.20,2.))*glow*front;if(h<0.)c=vec3(.006,.002,.003)+vec3(0.231,0.046,0.550)*glow*exp(h*13.)*front;c=mix(vec3(1.),c,smoothstep(0.,.012,-e));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` })); dome.renderOrder = -5; G.add(dome);
    const floor = new T.Mesh(new T.CircleGeometry(69, 64), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float spread,time;${JAG}
void main(){float r=length(p),a=atan(p.y,p.x),run=pow(clamp(spread*2.2,0.,1.),2.2)*75.,e=r-run-(jag(a*7.+40.,3.)-.5)*min(run*.5,3.)-(jag(a*23.+80.,6.)-.5)*min(run*.2,1.);if(e>0.)discard;float edge=1.-smoothstep(0.,.03+.012*r,-e);float full=step(.999,clamp(spread*2.2,0.,1.));gl_FragColor=vec4(mix(vec3(.004,.001,.002),vec3(1.),edge*(1.-full)),mix(1.,0.,full));
#include <colorspace_fragment>
}` })); floor.rotation.x = -Math.PI / 2; floor.position.y = .008; floor.renderOrder = -3; G.add(floor);
    // The skyline. A gap is left in the middle, where he and the tower stand.
    const list = []; for (let i = 0; i < 118; i++) { const side = i % 2 ? 1 : -1, row = Math.floor(dice(i + 2) * 4), z = -10 - row * 6.5 - dice(i + 4) * 5, x = side * (3.3 + row * .9 + dice(i + 6) ** 1.25 * (17 + row * 7)), near = Math.exp(-((Math.abs(x) - 7) ** 2) / 60), h = (1.6 + dice(i + 8) * 3.4 + near * 6.2 * dice(i + 10)) * (1 + row * .12), w = 1.5 + dice(i + 12) * 1.9; list.push({ x, z, w, d: w * (.7 + dice(i + 14) * .5), h, turn: (dice(i + 16) - .5) * .25, up: .55 + Math.abs(x) * .045 + row * .10 + dice(i + 18) * .25, cut: 99, lean: (dice(i + 20) < .5 ? -1 : 1) * (.25 + dice(i + 22) * .65), part: .38 + dice(i + 24) * .38, seed: dice(i + 26) }); }
    const look = { body: '#07060b', shade: '#110a12', inside: '#6c18ff', windows: 1 }, city = makeBlocks(T, G, list, look), water = makeBlocks(T, G, list, { ...look, mirror: true }); water.mesh.renderOrder = -4; city.mesh.visible = water.mesh.visible = true;
    // The tower, from its real outline: 553 m, the pod at 342, the small one at 447. Here it is 21 m.
    const S = 21 / 553, tower = new T.Group(), dark = { ...u, rise: { value: 0 }, flip: { value: 1 } }; tower.position.set(0, 0, -19); G.add(tower);
    const V = 'varying vec3 w,n,o;uniform float rise,flip;void main(){o=position;vec3 p=position;p.y-=21.*(1.-rise);vec4 q=modelMatrix*vec4(p,1.);n=normalize(mat3(modelMatrix)*normal);w=q.xyz;q.y*=flip;gl_Position=projectionMatrix*viewMatrix*q;}';
    const skin = (paint, uniforms) => new T.ShaderMaterial({ uniforms, side: T.DoubleSide, vertexShader: V, fragmentShader: `varying vec3 w,n,o;uniform float lit,glow,time,flip;void main(){if(w.y<0.)discard;float y=o.y/${S.toFixed(5)},a=atan(o.x,o.z);vec3 N=normalize(n),E=normalize(cameraPosition-w);float rim=pow(1.-abs(dot(N,E)),2.2),up=smoothstep(y-14.,y,lit*560.);vec3 c=vec3(.050,.040,.055)*(.55+.45*max(0.,N.z))+vec3(0.420,0.113,1.000)*rim*.55;${paint}if(flip<0.)c*=.34*exp(-w.y*.10);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
    const lathe = (pts, seg = 48) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r * S * 1.12, y * S)), seg), shaft = (() => { const g = new T.CylinderGeometry(1, 1, 1, 72, 60, true), p = g.attributes.position, at = new T.Vector3(); for (let i = 0; i < p.count; i++) { at.fromBufferAttribute(p, i); const k = at.y + .5, a = Math.atan2(at.x, at.z), arm = Math.max(0, Math.cos(a * 3)) ** 1.6, r = (6.2 + (3.2 + 21 * (1 - k) ** 1.7) * arm) * S * 1.12; p.setXYZ(i, Math.sin(a) * r, k * 334 * S, Math.cos(a) * r); } g.computeVertexNormals(); return g; })();
    const parts = [
        [shaft, 'float arm=pow(max(0.,cos(a*3.)),1.6);c+=up*vec3(0.420,0.140,1.000)*smoothstep(.55,1.,1.-arm)*step(.28,fract(y/7.))*1.0;c+=vec3(.16,.15,.17)*arm*(.4+.6*max(0.,N.z));'],
        [lathe([[6.5, 324], [14, 330.6], [19.8, 332.2], [21.3, 335], [20.2, 338], [17.6, 340]]), 'c+=up*vec3(0.420,0.230,1.000)*1.1;c+=vec3(.25)*max(0.,N.z);'],
        [lathe([[17.6, 340], [17.6, 343.3], [21.5, 345], [21.5, 352], [20, 354.5], [16.2, 357.4]]), 'c+=up*vec3(1.,.86,.70)*step(.14,fract(a*14.))*step(345.,y)*step(y,352.)*1.1+up*vec3(0.420,0.194,1.000)*step(y,343.5);'],
        [lathe([[16.2, 357.4], [16.4, 365.6], [9, 367], [8.9, 374], [5.6, 381.5], [4.9, 441]]), 'c+=up*vec3(0.420,0.158,1.000)*step(.30,fract(y/6.))*step(382.,y)*.9+up*vec3(1.,.8,.62)*step(358.,y)*step(y,361.);'],
        [lathe([[4.9, 441], [8.6, 444], [8.6, 450], [3.9, 453]]), 'c+=up*vec3(1.,.86,.70)*step(444.,y)*step(y,450.);'],
        [lathe([[3.9, 453], [3.4, 490], [2.2, 507], [1.6, 540], [.1, 553]], 12), 'c+=up*mix(vec3(0.420,0.140,1.000),vec3(1.),step(.5,fract(y/18.)))*1.0;'],
    ], wet = { ...u, rise: dark.rise, flip: { value: -1 } };
    for (const [g, paint] of parts) { tower.add(new T.Mesh(g, skin(paint, dark))); const m = new T.Mesh(g, skin(paint, wet)); m.renderOrder = -4; tower.add(m); }
    tower.traverse((o) => { o.frustumCulled = false; });
    const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(190,130,255,1)'); g.addColorStop(.25, 'rgba(130,60,255,.45)'); g.addColorStop(1, 'rgba(110,20,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(0, 346 * S, -18.5); s.scale.setScalar(9); G.add(s); return s; })();
    // The TDots mark, whole and in its own colours. Its T is this tower, so it is laid exactly over it as seen from the camera, comes out of the shaft and goes back in.
    const px = 21 / 667, su = { map: { value: logo }, open: { value: 0 }, gone: { value: 0 } }, sign = new T.Mesh(new T.PlaneGeometry(720 * px, 720 * px), new T.ShaderMaterial({ uniforms: su, transparent: true, depthWrite: false, vertexShader: 'varying vec2 u_;void main(){u_=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 u_;uniform sampler2D map;uniform float open,gone;void main(){float x=u_.x-.2875,far=abs(x)/.72,lift=(1.-u_.y);float front=open*1.12,on=far<.055?smoothstep(lift*.0+u_.y-.02,u_.y,open*2.6):1.-smoothstep(front-.012,front,far+.05);vec4 c=texture2D(map,u_);float g=0.;for(int i=0;i<16;i++){float a=float(i)*.3927,r=mod(float(i),2.)<1.?.006:.014;g+=texture2D(map,u_+vec2(cos(a),sin(a))*r).a;}g/=16.;
float edge=smoothstep(front-.05,front,far+.05)*step(far+.05,front)*step(open,.98);vec3 col=mix(vec3(0.420,0.131,1.000),c.rgb,c.a);col=mix(col,vec3(1.),edge*c.a);float a=max(c.a,g*.85)*on;gl_FragColor=vec4(col,a);
#include <colorspace_fragment>
}` })); sign.frustumCulled = false; sign.renderOrder = 4; sign.visible = false; G.add(sign); const eye = new T.Vector3(), spot = new T.Vector3();
    const order = list.map((b, i) => [Math.hypot(b.x, b.z + 10) + dice(i) * 4, i]).sort((a, b) => a[0] - b[0]);
    return { group: G, tower,
        /** `t` since the world opened; the cuts land at `cuts`. */
        sign(open, camera) { sign.visible = !!logo && open > .001; su.open.value = open; if (!sign.visible) return; G.updateMatrixWorld(true); G.worldToLocal(eye.copy(camera.position)); const k = (eye.z + 7.2) / (eye.z + 19); spot.set(153 * px, 332 * px, -19).sub(eye).multiplyScalar(k).add(eye); sign.position.copy(spot); sign.scale.setScalar(k); tower.visible = open < .55; },
        /** Everything but the tower goes down for the sign. */
        dim(k) { city.u.dim.value = water.u.dim.value = k; u.glow.value *= k; halo.material.opacity *= k; },
        /** The city goes under, from `t`. The tower stays. */
        sink(t, long) { city.u.gone.value = water.u.gone.value = t; city.u.fall.value = water.u.fall.value = long; },
        set(t, cuts, origin, heading = 0) { G.rotation.y = heading; city.u.yaw.value = water.u.yaw.value = heading; G.visible = true; G.position.copy(origin); city.u.origin.value.copy(origin); water.u.origin.value.copy(origin); u.time.value = city.u.time.value = water.u.time.value = t; u.spread.value = 1; u.glow.value = sm((t - .5) / 1.2); dark.rise.value = out((t - .85) / 2.1); u.lit.value = sm((t - 2.5) / 1.1); halo.material.opacity = sm((t - 3.3) / .4) * .85;
            const W = city.mesh.geometry.attributes.when, W2 = water.mesh.geometry.attributes.when, mark = cuts; if (W.array[1] !== mark + order.findIndex(([, i]) => i === 0) * .006) { order.forEach(([, i], k) => { W.array[i * 4 + 1] = W2.array[i * 4 + 1] = mark + k * .006; }); W.needsUpdate = W2.needsUpdate = true; } },
        off() { G.visible = false; sign.visible = false; tower.visible = true; } };
}

/** The shell. A black pool runs out from his feet, a wall climbs from its edge plate by plate, and it shuts over his head. */
export function makeShell(T, scene, R = 2.6) {
    const G = new T.Group(); G.visible = false; scene.add(G); const u = { climb: { value: 0 }, pool: { value: 0 }, heat: { value: 0 } };
    const wall = new T.Mesh(new T.SphereGeometry(R, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2), new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: 'varying vec3 p,w,n;void main(){p=position;n=normalize(mat3(modelMatrix)*normal);vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
        fragmentShader: `varying vec3 p,w,n;uniform float climb,heat;${JAG}
float roofs(float a,float n,float s){float x=a*n,i=floor(x);return dice(mod(i,n)+s);}
void main(){vec3 d=normalize(p);float h=asin(clamp(d.y,0.,1.))/1.5708,a=atan(d.x,d.z)/6.28318+.5;
float tall=max(roofs(a,34.,3.),roofs(a+.011,23.,60.)*.8)+.35*step(.86,roofs(a,71.,9.)),left=1.-smoothstep(.55,1.,climb),k=climb*1.02-h-(1.-tall)*.26*left*min(1.,climb*5.);if(k<0.||climb<=0.)discard;
vec3 E=normalize(cameraPosition-w);float rim=pow(1.-abs(dot(normalize(n),E)),4.);vec3 c_=vec3(.0012,.0005,.0010)+vec3(0.420,0.113,1.000)*rim*.30;if(!gl_FrontFacing)c_=vec3(.012,.001,.001);
float row=floor(h*34.),many=max(4.,floor(120.*cos((row+.5)/34.*1.5708)));vec2 f=vec2(fract(a*many),fract(h*34.));float id=dice(floor(a*many)+row*131.),on=step(.86,id)*step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.8)*step(1.-heat,fract(id*37.))*step(h,.93);if(gl_FrontFacing)c_+=on*mix(vec3(0.420,0.140,1.000),vec3(1.,.80,.62),step(.45,fract(id*91.)));
c_=mix(c_,vec3(1.),(1.-smoothstep(.004,.012,k))*step(.001,left));gl_FragColor=vec4(c_,1.);
#include <colorspace_fragment>
}` })), pool = new T.Mesh(new T.CircleGeometry(R * 1.1, 96), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 p;uniform float pool;${JAG}
void main(){float r=length(p),a=atan(p.y,p.x),big=pool*${R.toFixed(2)},e=r-big+(jag(a*6.+40.,3.)*.5+jag(a*19.+80.,6.)*.22)*(1.-pool)*min(1.,pool*4.);if(e>0.)discard;gl_FragColor=vec4(.010,.004,.007,1.);
#include <colorspace_fragment>
}` })); pool.rotation.x = -Math.PI / 2; pool.position.y = .007; pool.renderOrder = 1; wall.frustumCulled = pool.frustumCulled = false; G.add(wall, pool);
    return { R, set(origin, poolTo, climb, heat) { G.visible = true; G.position.copy(origin); u.pool.value = poolTo; u.climb.value = climb; u.heat.value = heat; wall.visible = climb > 0; }, off() { G.visible = false; } };
}

/** Things done to the picture behind him while he stands in front of it untouched: it is cut in two, or it falls into a point. */
export function makePicture(T, renderer) {
    const u = { map: { value: null }, ar: { value: 1 }, mode: { value: 0 }, run: { value: 0 }, thin: { value: 1 }, apart: { value: 0 }, at: { value: new T.Vector2(.5, .5) }, pull: { value: 0 }, hole: { value: 0 }, twist: { value: 0 }, time: { value: 0 } }, scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), size = new T.Vector2(); let still = null;
    const sheet = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D map;uniform float ar,mode,run,thin,apart,pull,hole,twist,time;uniform vec2 at;${JAG}
void main(){vec2 k=vec2(ar,1.),p=(u-at)*k;if(mode<.5){vec2 e=normalize(vec2(1.,.34)),n=vec2(-e.y,e.x),go=e*apart*.17+n*apart*.050;float s=dot(p,e),h=dot(p,n);vec2 a=p-go,b=p+go;float ha=dot(a,n),hb=dot(b,n);vec3 c;
if(ha>0.)c=texture2D(map,clamp(a/k+at,.001,.999)).rgb;else if(hb<0.)c=texture2D(map,clamp(b/k+at,.001,.999)).rgb*mix(1.,.90,apart);else c=vec3(.008,.004,.012);
float edge=min(abs(ha),abs(hb)),w=max(ar,1.)*1.3,x=s/w*.5+.5,taper=pow(max(0.,1.-abs(x*2.-1.)),.35);if(run>0.&&x<run)c=mix(vec3(1.),c,smoothstep(0.,.0022,edge-(.0014+thin*.016*taper)));gl_FragColor=vec4(c,1.);return;}
float r=length(p),a=atan(p.y,p.x),R=hole*(1.+.10*(jag(a*3.+20.+time*3.,4.)-.5));if(r<R){gl_FragColor=vec4(0.,0.,0.,1.);return;}
float far=sqrt(max(0.,r*r-R*R)+pull*(1.-.25*exp(-r))),b=a+twist*exp(-r*2.2);vec2 q=vec2(cos(b),sin(b))*far/k+at;vec2 o=max(-q,q-1.);float out_=max(o.x,o.y);vec3 c=out_>0.?vec3(0.):texture2D(map,q).rgb;c*=1.-.9*exp(-(r-R)/(.006+R*.13))*step(.001,R);c+=vec3(.12,.22,1.)*exp(-(r-R)/.012)*step(.001,R)*smoothstep(.25,1.2,pull)*(.5+.5*jag(a*5.+time*6.,9.));if(out_>-.006&&out_<0.)c=vec3(1.);gl_FragColor=vec4(c,1.);}` })); sheet.frustumCulled = false; scene.add(sheet);
    return { u, on: false, draw() { renderer.getDrawingBufferSize(size); if (!still || still.image.width !== size.x || still.image.height !== size.y) { still?.dispose(); still = new T.FramebufferTexture(size.x, size.y); still.minFilter = still.magFilter = T.LinearFilter; } renderer.copyFramebufferToTexture(still); u.map.value = still; u.ar.value = size.x / size.y; const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(scene, cam); renderer.autoClear = auto; } };
}

/** Rain that can be told to stop. */
export function makeRain(T, scene, count = 900) {
    const g = new T.InstancedBufferGeometry(), b = new T.SphereGeometry(.5, 10, 8); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: count * 4 }, (_, i) => dice(i + 1))), 4)); g.instanceCount = count;
    const u = { fell: { value: 0 }, fast: { value: 1 }, show: { value: 0 }, tint: { value: new T.Color('#fff') }, origin: { value: new T.Vector3() } }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: 'attribute vec4 seed;uniform float fell,fast,show;uniform vec3 origin;void main(){float a=seed.x*6.283,r=.55+sqrt(seed.y)*5.;float y=4.6-mod(seed.z*4.6+fell*(.85+.3*seed.w),4.6);vec3 p=position*vec3(mix(.030,.011,fast),mix(.034,.34,fast),mix(.030,.011,fast))*(.7+.6*seed.w)*step(seed.w,show);vec3 mid=vec3(cos(a)*r,y,sin(a)*r)+origin;float away=smoothstep(1.6,2.8,-(viewMatrix*vec4(mid,1.)).z);vec4 q=viewMatrix*vec4(p*away+mid,1.);gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform vec3 tint;void main(){gl_FragColor=vec4(tint,1.);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.visible = false; scene.add(m);
    return { mesh: m, u };
}
export { clamp, sm, out, dice };
