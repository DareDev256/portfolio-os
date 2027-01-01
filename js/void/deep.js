/* What is behind everybody, and it has one direction more than it should. Two things: a wall of pis that goes inwards without end, each
 * drawn as the slice of a thicker one that happens to be passing through here, and one pi with four dimensions that turns through the
 * fourth, so it keeps going inside itself and coming out again. */
import { distance } from './pi.js';

const HALF = .075, GRID = 128;
/** Screen filling, in front of nothing: the whole page is one triangle. */
export function sheet(T, uniforms, fragmentShader, options = {}) {
    const shape = new T.BufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const one = new T.Mesh(shape, new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, ...options, vertexShader: 'varying vec2 page;void main(){page=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader }));
    one.frustumCulled = false;
    return one;
}

export function makeDeep(T, points) {
    let left = 1, right = -1, low = 1, high = -1;
    for (const [x, y] of points) { left = Math.min(left, x); right = Math.max(right, x); low = Math.min(low, y); high = Math.max(high, y); }
    const mx = (left + right) / 2, my = (low + high) / 2, data = new Uint16Array(GRID * GRID);
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) data[j * GRID + i] = T.DataUtils.toHalfFloat(distance(mx + ((i + .5) / GRID * 2 - 1) * HALF, my + ((j + .5) / GRID * 2 - 1) * HALF) / HALF);
    const field = new T.DataTexture(data, GRID, GRID, T.RedFormat, T.HalfFloatType);
    field.minFilter = field.magFilter = T.LinearFilter;
    field.needsUpdate = true;
    const u = { field: { value: field }, ar: { value: 1 }, tall: { value: 900 }, time: { value: 0 }, roll: { value: 0 }, bend: { value: 0 }, bright: { value: 1 }, heart: { value: 1 }, wide: { value: 1 }, shift: { value: new T.Vector2() } };
    const wall = sheet(T, u, `varying vec2 page;uniform sampler2D field;uniform float ar,tall,time,roll,bend,bright,wide,heart;uniform vec2 shift;
        float dice(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        void main(){
            vec2 p=vec2(page.x*ar,page.y)-shift;
            float r=length(p)+1e-4,a=atan(p.y,p.x),L=log(r);
            a+=roll+bend*.9*exp(-r*.9)+.10*sin(L*2.5-time*.35);
            // Inwards becomes along, so a step to the next ring is a step to a smaller world. 10 and 4 are whole, so it closes round the back.
            const vec2 m=vec2(10.,4.);const float turn=6.2831853;
            vec2 q=vec2(m.x*L-m.y*a,m.x*a+m.y*L)/turn;
            q.x-=time*.085+bend*.6;
            vec2 id=floor(q),f=q-id-.5;
            float grain=length(m)/(turn*r)*2./tall;
            vec2 e=normalize(m);f=vec2(dot(f,vec2(e.x,e.y)),dot(f,vec2(-e.y,e.x)));
            vec2 g=vec2(-f.y,f.x);
            float d=texture2D(field,g/.84*.5*1.02+.5).r;
            // Where in the fourth direction this one is being cut.
            float cut=sin(time*.45+dice(vec2(id.x,mod(id.y,10.)))*6.283+L*1.6);
            float o=mix(-.13,.05,cut*.5+.5),px=grain*2.6,ink=0.;
            for(int i=0;i<3;i++){float k=float(i);ink+=(1.-smoothstep(px*.5,px*1.6,abs(d-o-k*.065)))*(1.-k*.38);}
            ink*=smoothstep(.5,.40,max(abs(g.x),abs(g.y)))*smoothstep(-1.,-.55,cut);
            float body=(1.-smoothstep(o-px,o,d))*smoothstep(-1.,-.4,cut);
            vec3 c=mix(vec3(.10,.02,.36),vec3(.25,.08,.72),cut*.5+.5)*ink*.42+vec3(.014,.003,.048)*body;
            c*=smoothstep(.30*heart,1.25*heart,r)*mix(2.6,.60,heart)*(1.-smoothstep(1.9,3.,r)*.5);
            // The corners with words stay black.
            vec2 w=wide>.5?vec2(smoothstep(-.42,-.78,page.x)*smoothstep(.55,.80,page.y),smoothstep(-.70,-.88,page.y)):vec2(smoothstep(.66,.80,page.y),smoothstep(-.64,-.76,page.y));
            c*=1.-max(w.x,w.y)*.94;
            gl_FragColor=vec4(c*bright,1.);
            #include <colorspace_fragment>
        }`);
    wall.renderOrder = -10;

    // The pi with four dimensions: its outline, twice along z and twice along the fourth, and the edges between.
    const n = points.length, every = Math.max(1, Math.round(n / 150)), ring = points.filter((_, i) => i % every === 0), at = [];
    const corner = (i, z, w) => { const [x, y] = ring[i % ring.length]; return [(x - mx) / HALF, (y - my) / HALF, z, w]; };
    for (let i = 0; i < ring.length; i++) {
        for (const z of [-1, 1]) for (const w of [-1, 1]) at.push(...corner(i, z, w), ...corner(i + 1, z, w));
        if (i % 15 === 0) for (const k of [-1, 1]) at.push(...corner(i, -1, k), ...corner(i, 1, k), ...corner(i, k, -1), ...corner(i, k, 1));
    }
    const shape = new T.BufferGeometry(), v = { one: { value: 0 }, two: { value: 0 }, show: { value: 0 }, size: { value: 5.6 } };
    shape.setAttribute('place', new T.Float32BufferAttribute(at, 4));
    shape.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(at.length / 4 * 3), 3));
    const hyper = new T.LineSegments(shape, new T.ShaderMaterial({ uniforms: v, transparent: false, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
        vertexShader: `attribute vec4 place;uniform float one,two,size;varying float w;
            void main(){vec4 p=place*vec4(1.,1.,.34,.62);float c=cos(one),s=sin(one);p.xw=vec2(c*p.x-s*p.w,s*p.x+c*p.w);c=cos(two);s=sin(two);p.zw=vec2(c*p.z-s*p.w,s*p.z+c*p.w);
            w=p.w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p.xyz*size/(2.1-p.w)*1.6,1.);}`,
        fragmentShader: `uniform float show;varying float w;void main(){float near=smoothstep(-1.3,1.3,w);gl_FragColor=vec4(mix(vec3(.10,.02,.40),vec3(.34,.12,.90),near)*(.14+.60*near)*show,1.);
            #include <colorspace_fragment>
        }` }));
    hyper.frustumCulled = false;
    // Behind everybody: lines over a face are only scratches.
    hyper.renderOrder = -5;
    return { wall, hyper, u, v };
}

/** The world he comes from: a picture of his first site. He cuts it, and the halves move apart with the void between them; one of them turns
 *  out to be only lines. When he clicks his fingers it comes off in squares. */
export function makeBefore(T) {
    const u = { map: { value: null }, pic: { value: 1.6 }, ar: { value: 1 }, born: { value: 0 }, gap: { value: 0 }, fall: { value: 0 }, near: { value: 1 }, at: { value: new T.Vector2() } };
    const one = sheet(T, u, `varying vec2 page;uniform sampler2D map;uniform float pic,ar,born,gap,fall,near;uniform vec2 at;
        float dice(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        vec2 on(vec2 p){vec2 k=ar>pic?vec2(1.,pic/ar):vec2(ar/pic,1.);return p/near*k*.5+.5;}
        float grey(vec2 p){return dot(texture2D(map,on(p)).rgb,vec3(.3,.59,.11));}
        void main(){
            float lean=.10,x=(page.x-at.x)*ar-(page.y-at.y)*lean,side=x<0.?-1.:1.,off=abs(x)-gap;
            vec2 p=vec2(page.x-side*gap/ar,page.y);
            // It comes on from the small pi outwards.
            float ring=born*2.4-length(vec2(page.x*ar,page.y));
            if(ring<0.)discard;
            vec3 c=texture2D(map,on(p)).rgb;
            float e=.0032,lines=smoothstep(.02,.16,length(vec2(grey(p+vec2(e,0.))-grey(p-vec2(e,0.)),grey(p+vec2(0.,e*ar))-grey(p-vec2(0.,e*ar)))));
            float turned=step(0.,side)*smoothstep(.0,.16,gap-off*.05);
            c=mix(c,mix(vec3(.012,.003,.035),vec3(.52,.22,1.),lines),turned);
            if(gap>0.){if(off<-.006)discard;c=mix(vec3(1.),c,smoothstep(.0,.006,abs(off)));}
            c=mix(vec3(.85,.7,1.),c,smoothstep(0.,.05,ring));
            if(fall>0.){
                vec2 cell=vec2(floor(9.*ar),9.),q=(page*.5+.5)*cell,id=floor(q),f=abs(fract(q)-.5)*2.;
                float t=clamp(fall*2.3-dice(id)*.55-length((id/cell-.5)*vec2(ar,1.))*.55,0.,1.),open=1.-t*t;
                if(max(f.x/max(.001,1.-t*1.3),f.y)>1.||t>=1.)discard;
                c=mix(c,vec3(.50,.20,1.),smoothstep(.0,.35,t));
            }
            gl_FragColor=vec4(c,1.);
        }`, { transparent: false });
    const scene = new T.Scene(), camera = new T.Camera();
    scene.add(one);
    const loader = new T.TextureLoader();
    return {
        u,
        load: (file) => loader.loadAsync(file).then((map) => { map.minFilter = T.LinearFilter; map.generateMipmaps = false; u.map.value = map; u.pic.value = map.image.width / map.image.height; }, () => {}),
        draw: (renderer) => { if (u.map.value && u.born.value > 0) renderer.render(scene, camera); },
        free() { u.map.value?.dispose(); u.map.value = null; },
    };
}

/** Space gives way: a ring runs out from a point and the picture bends where it passes. It costs nothing while nothing bends. */
export function makeLens(T) {
    const u = { map: { value: null }, ar: { value: 1 }, rings: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4()] }, split: { value: 0 }, along: { value: 0 } }, live = [], size = new T.Vector2();
    let still = null, next = 0;
    const one = sheet(T, u, `varying vec2 page;uniform sampler2D map;uniform float ar,split,along;uniform vec4 rings[3];
        void main(){
            vec2 go=vec2(0.);
            for(int i=0;i<3;i++){vec4 k=rings[i];if(k.w<=0.)continue;vec2 p=vec2((page.x-k.x)*ar,page.y-k.y);float r=length(p)+1e-4,d=(r-k.z)/(.10+k.z*.16);go-=p/r*vec2(1./ar,1.)*k.w*d*exp(-d*d)*1.6;}
            float x=(page.x-along)*ar-page.y*.35;vec2 at=page*.5+.5;if(split>0.)at-=sign(x)*split*vec2(.5/ar,.17);vec3 c=vec3(texture2D(map,clamp(at+go*.5*1.12,.001,.999)).r,texture2D(map,clamp(at+go*.5,.001,.999)).g,texture2D(map,clamp(at+go*.5*.88,.001,.999)).b);
            if(split>0.){float d=abs(x)-split;c=mix(vec3(0.),c,step(0.,d));c=mix(vec3(1.),c,smoothstep(.0,.008,abs(d)));}
            gl_FragColor=vec4(c,1.);
        }`);
    const scene = new T.Scene(), camera = new T.Camera();
    scene.add(one);
    return {
        u,
        /** From a place on the page (-1 to 1), this strong, this long, this far. */
        ring(x, y, hard, life = .9, wide = 1.1) { live[next++ % 3] = { x, y, hard, life, wide, t: 0 }; },
        update(dt) {
            for (let i = 0; i < 3; i++) {
                const k = live[i];
                if (k && (k.t += dt) < k.life) { const s = k.t / k.life; u.rings.value[i].set(k.x, k.y, k.wide * (1 - (1 - s) ** 2.2), k.hard * (1 - s) ** 1.3); } else { live[i] = null; u.rings.value[i].w = 0; }
            }
        },
        draw(renderer) {
            if (!live.some(Boolean) && u.split.value <= 0) return;
            renderer.getDrawingBufferSize(size);
            if (!still || still.image.width !== size.x || still.image.height !== size.y) { still?.dispose(); still = new T.FramebufferTexture(size.x, size.y); still.minFilter = still.magFilter = T.LinearFilter; }
            renderer.copyFramebufferToTexture(still);
            u.map.value = still;
            renderer.render(scene, camera);
        },
    };
}
