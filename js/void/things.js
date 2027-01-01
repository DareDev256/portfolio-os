/* What hangs in the void besides the people: the sign of his studio, the gold record, a dark screen, and what rises off him. */
import { hangGold } from '../studio/gold.js';
import { SIGN } from './tdots.js';

/** The sign of TdotsSolutionsz as a solid, one wide, its middle in the middle. */
export function makeSign(T, stone) {
    const at = (list) => Array.from({ length: list.length / 2 }, (_, i) => new T.Vector2(list[i * 2] / 1000 - .5, .539 - list[i * 2 + 1] / 1000));
    const shapes = SIGN.map(([edge, ...holes]) => { const shape = new T.Shape(at(edge)); shape.holes = holes.map((hole) => new T.Path(at(hole))); return shape; });
    const body = new T.ExtrudeGeometry(shapes, { depth: .05, bevelEnabled: true, bevelSize: .0035, bevelThickness: .006, bevelSegments: 1, curveSegments: 1 });
    body.translate(0, 0, -.025);
    return new T.Mesh(body, stone);
}

/** The plaque itself, as it hangs in his studio: gold bars, the real plaque photographed flat, the record raised off it. */
export function makeGold(T) {
    const all = new T.Group();
    hangGold(T, { scene: all, hits: [], hitMat: new T.MeshBasicMaterial({ visible: false }), z: 0 });
    const [inner] = all.children, back = new T.Mesh(new T.PlaneGeometry(1.1, 1.36), new T.MeshBasicMaterial({ color: '#0b0614', side: T.BackSide }));
    inner.position.set(0, 0, 0);
    back.position.z = -.01;
    inner.add(back);
    return all;
}

/** A slab with something on. From far away it is one line of light round the edge and a cursor that waits. */
export function makeSlab(T) {
    const all = new T.Group(), time = { value: 0 }, near = { value: 0 };
    const body = new T.Mesh(new T.BoxGeometry(1, 1.5, .09), new T.MeshBasicMaterial({ color: '#05020c' }));
    const face = new T.Mesh(new T.PlaneGeometry(1, 1.5), new T.ShaderMaterial({ uniforms: { time, near },
        vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 at;uniform float time,near;void main(){
            vec2 p=vec2(at.x,at.y*1.5);float e=min(min(p.x,1.-p.x),min(p.y,1.5-p.y));
            float line=smoothstep(.016,.006,abs(e-.045)),glow=exp(-e*13.)*.28,scan=.5+.5*sin(p.y*260.);
            float cursor=step(.17,p.x)*step(p.x,.29)*step(1.20,p.y)*step(p.y,1.26)*step(.5,fract(time*.9));
            float ghost=step(.17,p.x)*step(p.x,.17+.5*fract(sin(floor(p.y*11.)*78.2)*437.5))*step(.45,fract(p.y*11.))*step(p.y,1.12)*step(.3,p.y);
            vec3 c=vec3(.018,.004,.05)+vec3(.45,.16,1.)*(line*.9+glow)+vec3(.9,.8,1.)*cursor+vec3(.30,.10,.75)*ghost*(.18+.5*near)*(.6+.4*scan);
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
        }` }));
    face.position.z = .047;
    all.add(body, face);
    return { object: all, time, near };
}

/** What rises off him: his own darkness, with light only where it ends. `power` is how much of it. */
export function makeAura(T) {
    const u = { time: { value: 0 }, power: { value: 0 } };
    const one = new T.Mesh(new T.PlaneGeometry(2.5, 3.0), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 at;uniform float time,power;
            float dice(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
            float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dice(i),dice(i+vec2(1,0)),f.x),mix(dice(i+vec2(0,1)),dice(i+vec2(1,1)),f.x),f.y);}
            float smoke(vec2 p){return noise(p)*.55+noise(p*2.1+3.7)*.29+noise(p*4.3+9.1)*.16;}
            void main(){
                vec2 p=vec2((at.x-.5)*2.5,at.y*3.0);
                float n=smoke(vec2(p.x*2.1,p.y*1.5-time*1.25)),m=smoke(vec2(p.x*4.2+7.,p.y*2.6-time*2.1));
                // Round his body, thinner and higher over his head.
                float wide=mix(.40,.30,smoothstep(.2,1.3,p.y))*(1.-smoothstep(1.35,2.75,p.y)*.95);
                float d=abs(p.x+(n-.5)*.34*smoothstep(.3,2.,p.y))-wide-(n-.42)*.62*power;
                float body=smoothstep(.06,-.10,d)*smoothstep(0.,.22,p.y)*(1.-smoothstep(1.9,2.85,p.y+(.5-m)*.9));
                float rim=body*smoothstep(-.26,-.01,d)*(.55+.9*m);
                vec3 c=vec3(.035,.006,.085)*body+vec3(.42,.12,1.)*rim*rim*1.25+vec3(.85,.66,1.)*pow(rim,6.)*.5;
                gl_FragColor=vec4(c*power,body*.86*min(1.,power));
                #include <colorspace_fragment>
            }` }));
    one.position.set(0, 1.42, -.34);
    return { object: one, u };
}
