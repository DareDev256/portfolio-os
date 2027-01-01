/* His shadows. When he lets it out they come up out of the light on the ground behind him, stand there, and go back down. They are him, as
 * dark as he is, with two lights in the hood; worked out once from his own shape, with far fewer corners, and drawn in one go. */
const CELL = .021, smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** Him as he stands now, in one piece. Corners that share a cell of a couple of centimetres become one. */
function cast(T, { man, skin, under = [] }) {
    const cells = new Map(), place = [], inside = [], index = [], at = new T.Vector3(), base = new T.Matrix4();
    man.updateMatrixWorld(true);
    base.copy(man.matrixWorld).invert();
    man.traverse((part) => {
        if (!part.isSkinnedMesh || !part.visible || !part.material.isMeshToonMaterial || (part !== skin && under.includes(part))) return;
        // In the hood there is only dark, and the two lights in it.
        const dark = part === skin ? 1 : 0;
        const { attributes: { position }, index: order } = part.geometry, of = new Int32Array(position.count);
        for (let i = 0; i < position.count; i++) {
            part.getVertexPosition(i, at).applyMatrix4(part.matrixWorld).applyMatrix4(base);
            const key = `${dark},${Math.round(at.x / CELL)},${Math.round(at.y / CELL)},${Math.round(at.z / CELL)}`;
            let n = cells.get(key);
            if (n === undefined) { n = place.length; cells.set(key, n); place.push([0, 0, 0, 0]); inside.push(dark); }
            const p = place[n]; p[0] += at.x; p[1] += at.y; p[2] += at.z; p[3]++;
            of[i] = n;
        }
        const count = order ? order.count : position.count, corner = (i) => of[order ? order.getX(i) : i];
        for (let i = 0; i < count; i += 3) { const a = corner(i), b = corner(i + 1), c = corner(i + 2); if (a !== b && b !== c && a !== c) index.push(a, b, c); }
    });
    const shape = new T.InstancedBufferGeometry();
    shape.setAttribute('position', new T.Float32BufferAttribute(place.flatMap(([x, y, z, n]) => [x / n, y / n, z / n]), 3));
    shape.setIndex(index);
    shape.setAttribute('inside', new T.Float32BufferAttribute(inside, 1));
    shape.computeVertexNormals();
    // His jacket has a lining, and where the two meet the light does not know which way it faces: outwards, and the same as its neighbours.
    const { position: p, normal } = shape.attributes, n = normal.array, sum = new Float32Array(n.length);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), from = y < .62 ? Math.sign(x) * .12 : 0; if (n[i * 3] * (x - from) + n[i * 3 + 2] * p.getZ(i) < 0) for (let j = 0; j < 3; j++) n[i * 3 + j] *= -1; }
    for (let round = 0; round < 3; round++) {
        sum.set(n);
        for (let i = 0; i < index.length; i += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) for (let j = 0; j < 3; j++) sum[index[i + a] * 3 + j] += n[index[i + b] * 3 + j];
        n.set(sum); shape.normalizeNormals();
    }
    return shape;
}

/** `spots` are [x, z, size] on his ground: he is at 0, and they are behind him. `eyes` is how high the lights in the hood are. */
export function makeArmy(T, figure, spots, eyes = 1.315) {
    const shape = cast(T, figure), n = spots.length, u = { time: { value: 0 }, up: { value: 0 }, down: { value: 0 } }, all = new T.Group();
    const spot = new T.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x, z, size], i) => [x, z, size, i / n])), 4);
    shape.setAttribute('spot', spot);
    shape.instanceCount = n;
    const RISE = 'attribute vec4 spot;uniform float up,down,time;float rise(){return smoothstep(0.,1.,clamp(up*1.7-spot.w*.7,0.,1.))*(1.-smoothstep(0.,1.,clamp(down*1.5-(1.-spot.w)*.5,0.,1.)));}';
    const men = new T.Mesh(shape, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide,
        vertexShader: `${RISE}attribute float inside;varying vec3 n_,e_,at;varying float up_,far_,in_;void main(){
            in_=inside;up_=rise();at=position;float seed=spot.w*40.;
            vec3 p=position;p.x+=sin(time*.9+seed+p.y*1.4)*.012*p.y;
            p.y-=1.78*(1.-up_);p.x+=sin(p.y*21.+time*9.+seed)*.05*(1.-up_);
            p*=spot.z;p.x+=spot.x;p.z+=spot.y;far_=p.y;
            vec4 q=modelViewMatrix*vec4(p,1.);n_=normalMatrix*normal;e_=-q.xyz;gl_Position=projectionMatrix*q;}`,
        fragmentShader: `varying vec3 n_,e_,at;varying float up_,far_,in_;uniform float time;void main(){
            if(far_<0.||up_<.01)discard;
            float edge=pow(1.-abs(dot(normalize(n_),normalize(e_))),4.2);
            vec3 c=vec3(.011,.004,.026)*(.5+at.y*.6)+vec3(.24,.065,.66)*edge*(.6+.4*sin(at.y*7.-time*3.));
            c*=1.-in_;
            // It is still wet with light where it has just come out of the ground.
            c+=vec3(.55,.22,1.)*exp(-far_*9.)*.55*(1.-in_);
            vec2 eye=vec2(abs(at.x)-.060,at.y-${eyes.toFixed(3)});eye=vec2(eye.x*.96+eye.y*-.26,eye.x*.26+eye.y*.96);
            float front=step(.02,at.z),lid=length(eye/vec2(.034,.0115));
            c+=(vec3(.95,.86,1.)*smoothstep(1.15,.75,lid)+vec3(.46,.13,1.)*exp(-length(eye)*26.)*.85)*front*smoothstep(.75,1.,up_);
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
        }` }));
    // The light they come out of.
    const disc = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2));
    disc.setAttribute('spot', spot); disc.instanceCount = n;
    const pools = new T.Mesh(disc, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: `${RISE}varying vec2 at;varying float up_;void main(){up_=rise();at=position.xz/.75;vec3 p=position*spot.z;p.x+=spot.x;p.z+=spot.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader: `varying vec2 at;varying float up_;uniform float time;void main(){
            float d=length(at),open=smoothstep(0.,.35,up_),r=.62*open,ring=smoothstep(.045,.0,abs(d-r)),wave=smoothstep(.05,0.,abs(d-r*fract(time*.7)));
            gl_FragColor=vec4((vec3(.48,.17,1.)*(ring+wave*.35)+vec3(.30,.08,.85)*smoothstep(r,0.,d)*.55)*open*smoothstep(1.,.9,d),1.);
            #include <colorspace_fragment>
        }` }));
    men.frustumCulled = pools.frustumCulled = false;
    all.add(pools, men);
    all.visible = false;
    let t = 0, hold = 0;
    return {
        object: all,
        /** Up, for `long` seconds once they are all there. Asked again while they stand, they stay longer. */
        call(long = 3) { if (all.visible && u.down.value === 0) { hold = Math.max(hold, t + long); return; } t = 0; hold = 1.5 + long; u.up.value = u.down.value = 0; all.visible = true; },
        drop() { if (all.visible) hold = Math.min(hold, t); },
        clear() { all.visible = false; },
        update(dt) {
            if (!all.visible) return;
            t += dt; u.time.value += dt;
            u.up.value = smooth(t / 1.5); u.down.value = Math.max(0, (t - hold) / 1.0);
            if (u.down.value >= 1) all.visible = false;
        },
        get up() { return all.visible; },
        corners: shape.attributes.position.count,
    };
}
