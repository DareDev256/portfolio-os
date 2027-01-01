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
    const u = { time: { value: 0 }, power: { value: 0 }, surge: { value: 0 } };
    const one = new T.Mesh(new T.PlaneGeometry(4.2, 4.6), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 at;uniform float time,power,surge;
            float dice(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
            float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dice(i),dice(i+vec2(1,0)),f.x),mix(dice(i+vec2(0,1)),dice(i+vec2(1,1)),f.x),f.y);}
            float smoke(vec2 p){return noise(p)*.55+noise(p*2.1+3.7)*.29+noise(p*4.3+9.1)*.16;}
            void main(){
                vec2 p=vec2((at.x-.5)*4.2,at.y*4.6);float more=min(surge,2.8);
                float n=smoke(vec2(p.x*2.0,p.y*1.3-time*1.7)),m=smoke(vec2(p.x*4.6+7.,p.y*2.3-time*3.1));
                // Round his body, in tongues that get thinner and higher over his head.
                float top=3.3+more*.35,wide=mix(.50,.36,smoothstep(.2,1.4,p.y))*(1.-smoothstep(1.5,top,p.y)*.96)+more*.10;
                float d=abs(p.x+(n-.5)*.50*smoothstep(.3,2.2,p.y))-wide-(n-.40)*(.80+more*.25);
                float ends=smoothstep(.02,.50,p.y+(n-.5)*.55)*(1.-smoothstep(top-1.1,top,p.y+(.5-m)*1.3))*smoothstep(2.1,1.5,abs(p.x));
                float body=smoothstep(.07,-.10,d)*ends,rim=body*smoothstep(-.30,-.01,d)*(.5+m);
                // A second skin of it further out, only its edge.
                float d2=d-.20-.10*more+(m-.5)*.35,far=smoothstep(.05,0.,abs(d2))*ends*smoothstep(.45,.75,m);
                vec3 c=vec3(.0035,.0006,.0100)*body+vec3(.42,.10,1.)*rim*rim*(1.5+more*.7)+vec3(.90,.72,1.)*pow(rim,5.)*(.8+more*.5)+vec3(.34,.08,.95)*far*.55;
                // Lightning: three at most, each for a blink, more of them when he lets it out.
                float bolt=0.;
                for(int i=0;i<3;i++){
                    float k=float(i),beat=floor(time*(7.+k*2.)+k*31.),on=step(.70-more*.22,dice(vec2(beat,k)));
                    float side=dice(vec2(k,beat))*2.-1.,low=dice(vec2(beat+3.,k))*1.5,x=side*(.42+.25*more)+(noise(vec2(p.y*3.2+beat*7.,k))-.5)*.75+(noise(vec2(p.y*11.+beat*3.,k+5.))-.5)*.20;
                    float off=abs(p.x-x),span=smoothstep(low,low+.10,p.y)*smoothstep(low+1.1+more*.4,low+.8,p.y);
                    bolt+=(.007/(off+.007))*on*span;
                }
                bolt=max(0.,bolt-.06);
                c+=vec3(.66,.40,1.)*bolt*1.1;
                gl_FragColor=vec4(c*power,min(1.,body*.90+bolt*.4)*power);
                #include <colorspace_fragment>
            }` }));
    one.position.set(0, 1.90, -.34);
    one.layers.set(1);
    return { object: one, u };
}
