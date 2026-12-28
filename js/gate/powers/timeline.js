// His editing timeline, in the air. It stands on its own: any three.js page can place it, with or without the rest of the kit.
//   const tl = makeTimeline(T, { map, cols: 12, rows: 8, films: [[0, 48], [48, 48]] }); scene.add(tl.group);
//   tl.play(t, angle);   // the whole act; `angle` is where his fingertip is round him, 0 straight ahead, plus to his left
//   tl.set({ ... });     // or every part by hand
// `video` (a VideoTexture) puts a playing video on the big screen; tl.live = false goes back to the frames, for scrubbing.
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, out = (x) => 1 - (1 - clamp(x)) ** 3;
/** When things happen in `play`, in seconds. moves.js keeps his arms to the same times. */
export const BEATS = { touch: .56, screen: 1.05, swap: 4.34, cut: 6.50, gone: 7.63 };
/** How far round him the playhead goes, from the first frame to the last. */
export const REACH = [-.40, .36];

const LIB = `#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D map,map2;uniform vec2 grid,grid2,src;uniform vec4 films;uniform vec4 cut;uniform float half_,time;varying vec2 u;varying vec3 w_;
float dice(float n){return fract(sin(n*91.3458)*47453.5453);}
vec3 frame(float film,float at,vec2 q,float lod){vec2 f=film<.5?films.xy:films.zw;float k=f.x+floor(clamp(at,0.,.9999)*f.y);q=clamp(q,.02,.98);if((film<.5?src.x:src.y)>.5)return textureLod(map2,vec2((mod(k,grid2.x)+q.x)/grid2.x,1.-(floor(k/grid2.x)+1.-q.y)/grid2.y),lod).rgb;return textureLod(map,vec2((mod(k,grid.x)+q.x)/grid.x,1.-(floor(k/grid.x)+1.-q.y)/grid.y),lod).rgb;}`;
// Between two frames it blends, so a fast scrub is a dissolve and never a flicker.
const SOFT = `vec3 soft(float film,float at,vec2 q){float n=film<.5?films.y:films.w,k=clamp(at,0.,.9999)*n-.5,a=max(floor(k),0.),m=smoothstep(.25,.75,fract(k));return mix(frame(film,(a+.5)/n,q,0.),frame(film,min((a+1.5)/n,.9999),q,0.),m);}`;
const END = '\n#include <colorspace_fragment>\n}';

/** All his films, over one or two pictures. `add(map, ...)` brings the second one in when it has loaded, so a page can open with the first alone. `pair(a, b)` gives a band two of them. */
export function makeReel(T, { map, cols = 12, rows = 8, films = [[0, 48], [48, 48]] }) {
    const ready = (m) => { m.colorSpace = T.SRGBColorSpace; m.generateMipmaps = true; m.minFilter = T.LinearMipmapLinearFilter; m.anisotropy = 4; return m; }, list = films.map((f) => [...f, 0]), pairs = [], shared = { map: { value: ready(map) }, map2: { value: map }, grid: { value: new T.Vector2(cols, rows) }, grid2: { value: new T.Vector2(1, 1) }, time: { value: 0 } };
    const set = (p) => { const [a, b] = p.ids.map((i) => list[i % list.length]); p.films.value.set(a[0], a[1], b[0], b[1]); p.src.value.set(a[2], b[2]); };
    return { shared, list, get count() { return list.length; }, pair(a, b) { const p = { ids: [a, b], films: { value: new T.Vector4() }, src: { value: new T.Vector2() } }; pairs.push(p); set(p); return p; }, give(p, i, id) { p.ids[i] = id; set(p); }, add(more, { cols, rows, films }) { shared.map2.value = ready(more); shared.grid2.value.set(cols, rows); list.push(...films.map((f) => [...f, 1])); pairs.forEach(set); } };
}

/** One band of tracks, bent round him. `inside` is for the ones behind him, seen from within. */
export function makeBand(T, shared, { radius = .60, arc = 2.5, high = .46, inside = false, scroll = 0, film = false, pair = null } = {}) {
    const g = new T.PlaneGeometry(1, 1, 96, 1), group = new T.Group(), u = { ...shared, ...(pair && { films: pair.films, src: pair.src }), radius: { value: radius }, arc: { value: arc }, high: { value: high }, side: { value: inside ? -1 : 1 }, scroll: { value: scroll }, only: { value: film ? 1 : 0 }, dim: { value: .66 }, glass: { value: .62 }, span: { value: new T.Vector2(0, 1) }, at: { value: .5 }, open: { value: 0 }, head: { value: -1 }, eat: { value: 0 }, sel: { value: 0 }, cut: { value: new T.Vector4(1, 0, 0, 0) }, off: { value: new T.Vector3() } };
    for (const h of [-1, 1]) { const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { ...u, half_: { value: h } },
        vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nuniform float radius,arc,high,side,half_;uniform vec3 off;varying vec2 u;varying vec3 w_;void main(){u=uv;float a=(uv.x-.5)*arc;vec4 w=modelMatrix*vec4(sin(a)*radius,(uv.y-.5)*high,cos(a)*radius*side,1.);w_=w.xyz;w.xyz+=off*half_;gl_Position=projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
        fragmentShader: LIB + `uniform float radius,arc,high,scroll,at,open,head,eat,sel,only;uniform vec2 span;uniform float dim,glass;
void main(){
#include <logdepthbuf_fragment>
float d=dot(w_,cut.xyz)-cut.w;if(d*half_<0.)discard;float far=max(at,1.-at),r=abs(u.x-at)/far;if(r>open||r<eat)discard;
float L=radius*arc,s=u.x*L+scroll,y=(1.-u.y)*high,px=fwidth(y);vec3 c=vec3(.010,.008,.014);float al=glass;
if(only>.5){float W=high*1.7778,x=fract(s/W),n=floor(s/W),ln=max(px*.8,high*.004);vec3 p=frame(mod(n,2.),dice(n*3.+floor(scroll*.0+radius*40.)),vec2(x,1.-(1.-u.y)),1.2);float e=min(min(x,1.-x)*W,min(y,high-y));p*=dim;c=mix(vec3(0.),p,smoothstep(.010,.014,e));al=mix(.90,1.,smoothstep(.010,.014,e));}else{float T1=high*.17,H=high*.27,W=H*1.7778,ln=max(px*1.2,high*.006);
if(y<high*.13){float k=abs(fract(s/(W*.25))-.5)*2.,big=step(.5,abs(fract(s/W)-.5)*2.);float tick=step(1.-ln*2.6/(W*.25),k)*step(high*(big>.5&&abs(fract(s/W)-.5)*W>W*.5-ln*3.?.02:.07),y);c=mix(c,vec3(1.),tick*.9);}
for(int i=0;i<2;i++){float f=float(i),y0=T1+f*(H+high*.035),v=(y-y0)/H;if(v<0.||v>1.)continue;float n=floor(s/W),x=fract(s/W),mid=(n+.5)*W-scroll;vec3 p=frame(f,clamp((mid/L-span.x)/(span.y-span.x),0.,.999),vec2(x,1.-v),1.6);float on=1.-abs(sel-f);p=mix(vec3(dot(p,vec3(.3,.59,.11)))*.42,p*1.08,on);float e=min(min(x,1.-x)*W,min(v,1.-v)*H);c=mix(p,mix(vec3(.30),vec3(1.),on),1.-smoothstep(ln*.6,ln*1.5,e));al=mix(max(.86,glass),1.,on);}
float a0=T1+2.*H+high*.10,ah=high*.115;for(int i=0;i<2;i++){float f=float(i),q=(y-(a0+f*ah))/(ah*.5);float b=floor(s/(high*.020)),v=(.18+.82*dice(b+f*37.))*(.35+.65*abs(sin(b*.19+f*2.)));float bar=step(abs(q),v)*step(.25,fract(s/(high*.020)));c=mix(c,mix(vec3(.45),vec3(1.),1.-abs(sel-f)),bar*.9);al=max(al,bar);}
}float ln=max(px*1.2,high*.006);float edge=min(min(y,high-y),1.)+only;float rim=1.-smoothstep(ln*.7,ln*1.6,edge);c=mix(c,vec3(1.),rim);al=max(al,rim);
if(head>=0.){float h=abs(u.x-head)*L,tri=step(y,high*.11)*step(h,(high*.11-y)*.62),l=1.-smoothstep(ln*1.1,ln*2.,h);c=mix(c,vec3(1.),max(tri,l));al=max(al,max(tri,l));}
float grow=(1.-smoothstep(0.,.035,open-r))*step(open,.999);float bite=(1.-smoothstep(0.,.03,r-eat))*step(.001,eat);c=mix(c,vec3(1.),max(grow,bite));al=max(al,max(grow,bite));
float sl=(1.-smoothstep(ln*.5,ln*1.6,abs(d)))*step(.0001,abs(off_));c=mix(c,vec3(1.),sl);gl_FragColor=vec4(c,al);`.replace('uniform float radius', 'uniform float off_;uniform float radius') + END })); m.material.uniforms.off_ = shared.off_ ?? (shared.off_ = { value: 0 }); m.frustumCulled = false; m.renderOrder = 4; group.add(m); }
    group.visible = false; return { group, u, L: radius * arc };
}

/** All the other timelines, behind him from the floor up. `set({ age, head, scrub, gone })`: seconds since they came, playhead 0 to 1, how far he has scrubbed, and 0 to 1 for leaving. */
export function makeWall(T, { map, cols = 12, rows = 8, films = [[0, 48], [48, 48]], reel = makeReel(T, { map, cols, rows, films }), count = 9, radius = 1.75, high = .47, arc = 3.5, floor = .20 } = {}) {
    const group = new T.Group(), { shared } = reel, inv = new T.Matrix4();
    const bands = Array.from({ length: count }, (_, i) => { const pair = reel.pair(i * 2 % 10, (i * 2 + 1) % 10), b = makeBand(T, shared, { pair, radius: radius + (i % 3) * .28 + i * .05, arc, high, inside: true, film: true, scroll: i * 1.37 }); b.pair = pair; b.base = floor + i * high * 1.128; b.way = i % 2 ? 1 : -1; b.u.sel.value = i % 2; b.group.children.forEach((m) => { m.renderOrder = 1; }); group.add(b.group); return b; });
    /** Which film is under this ray, or -1. */
    const hit = (r) => { let best = -1, near = 1e9; for (const b of bands) { if (!b.group.visible) continue; const q = r.ray.clone().applyMatrix4(inv.copy(b.group.matrixWorld).invert()), { origin: o, direction: d } = q, R = b.u.radius.value, A = d.x * d.x + d.z * d.z, B = o.x * d.x + o.z * d.z, D = B * B - A * (o.x * o.x + o.z * o.z - R * R); if (D < 0) continue; const k = (-B + Math.sqrt(D)) / A, y = (o.y + d.y * k) / high, a = Math.atan2(o.x + d.x * k, -(o.z + d.z * k)); if (k < 0 || Math.abs(y) > .5 || Math.abs(a) > arc / 2 || k > near) continue; near = k; const n = Math.floor(((a / arc + .5) * R * arc + b.u.scroll.value) / (high * 1.7778)); best = b.pair.ids[((n % 2) + 2) % 2] % reel.count; } return best; };
    return { group, bands, reel, hit, set({ age = 9, head = .5, scrub = 0, gone = 0, dim = .26 }) { bands.forEach((b, i) => { b.u.dim.value = dim; const s = age - i * .05; b.group.visible = s > 0 && gone < 1; b.group.position.set(0, b.base, 0); b.group.rotation.set(0, 0, 0); b.u.at.value = .5; b.u.open.value = out(s / .7) * 1.001; b.u.head.value = head; b.u.eat.value = sm(gone * 1.4 - i * .04); b.u.off.value.set(0, 0, 0); b.u.scroll.value = i * 1.37 + b.way * scrub; }); }, off() { bands.forEach((b) => { b.group.visible = false; }); } };
}

/** Hands on: a visitor drags the playhead and picks a track. Put a finger on the timeline and the playhead comes to it; drag anywhere else and it moves along; tap the other track, or the big picture, for the other film.
 *  Leave `element` out (null) if the page has its own pointer code, and call `hit`, `drag`, `end` yourself. `calm` is for reduced motion: nothing moves by itself and films change at once.
 *  `reach` is how far round him the playhead may go. Call `step(dt)` every frame, read `angle`, `shown`, `film`, `next`, `change`. `frac` is the playhead; `shown` is the picture, which comes after it slowly enough that fast scrubbing never flashes: give that one to `set({ frac })`. Until somebody touches it, it moves by itself. */
export function makeHands(T, tl, element, camera, { reach = [-.6, .6], film = 0, calm = false, wall = null, onFilm = () => {} } = {}) {
    const ray = new T.Raycaster(), at = new T.Vector2(), inv = new T.Matrix4(), b = tl.band.u, wide = reach[1] - reach[0], mid = (a) => .5 + a / b.arc.value; b.span.value.set(mid(reach[0]), mid(reach[1])); let from = null, age = 0, want = .06, on = [];
    const h = { frac: .06, shown: .06,  film, next: film, change: 0, touched: false, get want() { return want; }, get angle() { return reach[0] + wide * h.frac; }, pick(n) { h.touched = true; if (n === h.film && !h.change || n === h.next && h.change) return; if (h.change) h.film = h.next; h.next = n; if (calm) h.film = n; else h.change = .001; onFilm(n, tl.pair.ids[n]); },
        /** Any film of the reel, by number: it goes on the track that is not showing, and that track comes up. */
        bring(id) { const { ids } = tl.pair, now = h.change ? h.next : h.film; if (id === ids[now]) return; if (id !== ids[1 - now]) { if (h.change) { h.film = h.next; h.change = 0; } tl.reel.give(tl.pair, 1 - now, id); } h.pick(1 - now); },
        step(dt) { age += dt; if (!h.touched && !calm) want = .5 - .44 * Math.cos(Math.max(0, age - 1.6) * .8); const d = want - h.frac, most = dt * .95; h.frac += Math.max(-most, Math.min(most, d * (1 - Math.exp(-dt * 12)))); const e = h.frac - h.shown; h.shown += Math.max(-dt * .28, Math.min(dt * .28, e)); if (h.change) { h.change = Math.min(1, h.change + dt / .80); if (h.change === 1) { h.film = h.next; h.change = 0; } } },
        off() { for (const [n, f] of on) element.removeEventListener(n, f); b.span.value.set(0, 1); } };
    const look = (r) => { const q = r.ray.clone().applyMatrix4(inv.copy(tl.band.group.matrixWorld).invert()), { origin: o, direction: d } = q, R = b.radius.value, A = d.x * d.x + d.z * d.z, B = o.x * d.x + o.z * d.z, C = o.x * o.x + o.z * o.z - R * R, D = B * B - A * C; if (D > 0) { const k = (-B - Math.sqrt(D)) / A, x = o.x + d.x * k, y = (o.y + d.y * k) / b.high.value, z = o.z + d.z * k, a = Math.atan2(x, z); if (Math.abs(y) < .62 && Math.abs(a) < b.arc.value / 2) return { angle: a, y: .5 - y }; } if (r.intersectObject(tl.wall, true).length) return { big: true }; const id = wall ? wall.hit(r) : -1; return id < 0 ? null : { id }; };
    const to = (a) => { want = clamp((a - reach[0]) / wide, .01, .99); h.touched = true; };
    Object.assign(h, {
        /** A finger comes down, or moves while it is down. Give it your Raycaster; false means it is not on the timeline or the big picture. */
        hit(r) { const p = look(r); if (!from) from = { p, want, moved: false, dx: 0 }; if (p?.angle !== undefined && from.p?.angle !== undefined) to(p.angle); return !!p; },
        /** It moved this far sideways since the last call, as a share of the page's width. Only needed when it did not start on the timeline. */
        drag(dx) { if (!from) from = { p: null, want, moved: false, dx: 0 }; from.dx += dx; if (Math.abs(from.dx) > .015) from.moved = true; if (from.moved && from.p?.angle === undefined) { want = clamp(from.want + from.dx * 1.25, .01, .99); h.touched = true; } },
        /** It went up. A tap on the other track, or on the big picture, changes the film. */
        end() { if (from && !from.moved) { const { p } = from, now = h.change ? h.next : h.film; if (p?.id !== undefined) h.bring(p.id); else if (p?.big) h.pick(1 - now); else if (p?.y > .16 && p.y < .46) h.pick(0); else if (p?.y >= .46 && p.y < .76) h.pick(1); } from = null; },
        /** -1 or 1 along the film; for the arrow keys. */
        nudge(n) { want = clamp(want + n * .05, .01, .99); h.touched = true; } });
    const aim = (e) => { const r = element.getBoundingClientRect(); at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); camera.updateMatrixWorld(); ray.setFromCamera(at, camera); return ray; }; let x = null;
    if (element) on = Object.entries({
        pointerdown(e) { if (e.target.closest?.('button,a')) return; x = e.clientX; from = null; element.setPointerCapture?.(e.pointerId); h.hit(aim(e)); },
        pointermove(e) { if (x === null) return; h.drag((e.clientX - x) / Math.min(element.clientWidth, 700)); x = e.clientX; if (from.moved) h.hit(aim(e)); },
        pointerup() { if (x !== null) h.end(); x = null; }, pointercancel() { x = from = null; },
        keydown(e) { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) h.nudge(k); else if (e.key === 'ArrowUp') h.pick(0); else if (e.key === 'ArrowDown') h.pick(1); else return; e.preventDefault(); } });
    for (const [n, f] of on) element.addEventListener(n, f); return h;
}

export function makeTimeline(T, { map, cols = 12, rows = 8, films = [[0, 48], [48, 48]], reel = makeReel(T, { map, cols, rows, films }), radius = .80, arc = 2.35, high = .60, height = .80, depth = -.44, screen = [2.40, 1.35], place = [0, 2.02, -.75], video = null } = {}) {
    const pair = reel.pair(0, 1), shared = { ...reel.shared, films: pair.films, src: pair.src }, group = new T.Group(), band = makeBand(T, shared, { radius, arc, high }); band.group.position.set(0, height, depth); group.add(band.group);
    const s = { ...shared, video: { value: video ?? reel.shared.map.value }, live: { value: video ? 1 : 0 }, gain: { value: 1 }, raw: { value: video?.isVideoTexture ? 1 : 0 }, // three.js does not decode a video's colour for a shader of our own
        open: { value: 0 }, rise: { value: 0 }, eat: { value: 0 }, film: { value: 0 }, next: { value: 0 }, change: { value: 0 }, frac: { value: 0 }, off: { value: new T.Vector3() }, big: { value: new T.Vector2(...screen) } }, wall = new T.Group(); wall.position.set(...place); group.add(wall);
    for (const h of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(...screen), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, uniforms: { ...s, cut: { value: new T.Vector4() }, half_: { value: h } }, vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nuniform vec3 off;uniform float half_;varying vec2 u;varying vec3 w_;void main(){u=uv;vec4 w=modelMatrix*vec4(position,1.);w_=w.xyz;w.xyz+=off*half_;gl_Position=projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
        fragmentShader: LIB + SOFT + `uniform float open,rise,eat,film,next,change,frac,live,raw,gain;uniform vec2 big;uniform sampler2D video;
void main(){
#include <logdepthbuf_fragment>
float x=u.x-.5;if(x*half_<0.)discard;float d=abs(x)*2.,line=.006;if(abs(u.y-.5)*2.>rise||d>max(open,line)||d<eat)discard;
float n=floor(u.x*64.),near=(1.-smoothstep(0.,.30,open-d))*step(open,.999);vec2 q=vec2(u.x,u.y+(dice(n)-.5)*.55*near*near);vec3 a=soft(film,frac,q),b=soft(next,frac,vec2(u.x,u.y+(dice(n+9.)-.5)*.5*(1.-smoothstep(0.,.25,change-d))));if(live>.5){a=texture2D(video,clamp(q,0.,1.)).rgb;if(raw>.5)a=mix(a/12.92,pow((a+.055)/1.055,vec3(2.4)),step(.04045,a));}vec3 c=(d<change?b:a)*gain;
c=mix(c,vec3(dot(c,vec3(.33)))*1.2+.10,near*.8);float wipe=(1.-smoothstep(0.,.012,abs(d-change)))*step(.001,change)*step(change,.999),lead=(1.-smoothstep(0.,.014,open-d))*step(open,.999),bite=(1.-smoothstep(0.,.014,d-eat))*step(.001,eat);
vec2 e=min(u,1.-u)*big;float rim=1.-smoothstep(.008,.013,min(e.x,e.y));c=mix(c,vec3(1.),max(max(rim,wipe),max(lead,bite)));gl_FragColor=vec4(c,1.);` + END })); m.frustumCulled = false; wall.add(m); }
    const X = new T.Vector3(), P = new T.Vector3(), q = new T.Quaternion();
    const tl = { reel, pair, group, band, wall, screen: s, depth, live: !!video,
        /** Every part by hand. Numbers from 0 to 1 except `angle` (radians round him) and `film` (0 or 1). */
        set({ open = 1, angle = 0, frac = 0, film = 0, next = film, change = 0, rise = 1, screen: wide = 1, apart = 0, eat = 0 }) {
            const b = band.u, at = clamp(.5 + angle / arc); b.at.value = at; b.head.value = at; b.open.value = open * 1.001; b.sel.value = film + (next - film) * sm(change * 1.6); b.eat.value = eat; band.group.visible = open > .001 && eat < 1; wall.visible = rise > .001 && eat < 1;
            s.live.value = tl.live && video && (!video.isVideoTexture || video.version > 0) ? 1 : 0; // the still frames until the video has one of its own
            Object.assign(s.open, { value: wide * 1.001 }); s.rise.value = rise; s.frac.value = frac; s.film.value = film; s.next.value = next; s.change.value = change; s.eat.value = eat;
            group.updateMatrixWorld(true); group.getWorldQuaternion(q); X.set(1, 0, 0).applyQuaternion(q); P.set(Math.sin(angle) * radius, 0, depth).applyMatrix4(group.matrixWorld); b.cut.value.set(X.x, X.y, X.z, X.dot(P)); b.off.value.copy(X).multiplyScalar(apart * .30); s.off.value.copy(X).multiplyScalar(apart * .42);
        },
        /** The whole act at time `t`: he touches the air, scrubs one film, rewinds, brings up the other, cuts. */
        play(t, angle, reach = REACH) { const B = BEATS, p = clamp((angle - reach[0]) / (reach[1] - reach[0])), ch = out((t - B.swap) / .55); if (t < B.cut) tl.last = { angle, frac: .04 + p * (t < B.swap ? .56 : .66) }; const { angle: a, frac } = tl.last ?? { angle, frac: p }; group.visible = t > B.touch && t < B.gone;
            tl.set({ open: out((t - B.touch) / .60), angle: a, frac, film: ch >= 1 ? 1 : 0, next: 1, change: ch >= 1 ? 0 : ch, rise: out((t - B.screen) / .22), screen: out((t - B.screen - .20) / .60), apart: out((t - B.cut) / .8), eat: sm((t - B.cut - .42) / .68) }); },
        off() { group.visible = false; tl.last = null; } };
    group.visible = false; return tl;
}
