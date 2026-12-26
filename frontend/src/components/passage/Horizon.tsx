import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BackSide } from "three";

// Both skies and the water/lava use local coordinates independent of the
// lake's weather. One animated surface covers the entire horizon.
const vertex = `
    varying vec3 v;
    void main() {
        v=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
const sky = `
    varying vec3 v;
    uniform bool hot;
    void main() {
        vec3 d=normalize(v);
        float y=max(d.y,0.);
        vec3 c;
        if(hot){
            c=mix(vec3(1.,.25,.055),vec3(.64,.026,.019),smoothstep(.0,.28,y));
            c=mix(c,vec3(.095,.008,.032),smoothstep(.17,.73,y));
            float glow=distance(d,normalize(vec3(0.,.4,-1.)));
            c+=vec3(.92,.18,.015)*exp(-glow*4.);
        }else{
            c=mix(vec3(1.,.57,.16),vec3(1.,.16,.13),smoothstep(.0,.175,y));
            c=mix(c,vec3(.24,.082,.39),smoothstep(.15,.49,y));
            c=mix(c,vec3(.027,.042,.18),smoothstep(.44,.92,y));
            float r=distance(d,normalize(vec3(.034,.087,-1.)));
            c+=vec3(.8,.47,.09)*exp(-r*8.);
            c=mix(c,vec3(1.,.968,.68),1.-smoothstep(.057,.059,r));
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
    }`;

const surface = `
    varying vec3 v;
    uniform float time;
    uniform bool hot;
    uniform float center;
    float hash(vec2 p) {
        vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
        v+=dot(v,v.yxz+33.33);
        return fract((v.x+v.y)*v.z);
    }
    float noise(vec2 p){
        vec2 grid=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(grid),hash(grid+vec2(1,0)),u.x),
                   mix(hash(grid+vec2(0,1)),hash(grid+vec2(1)),u.x),u.y);
    }
    void main(){
        vec2 p=vec2(v.x,-v.y);
        vec3 eye=cameraPosition-vec3(center,0.,0.);
        vec3 d=normalize(vec3(p.x,-.18,p.y)-eye);
        float r=length(p);
        vec3 c;
        if(hot){
            vec2 q=p*vec2(1.4,.83)-vec2(0.,time*.56);
            q+=noise(q*.7+time*.14)*.88;
            float f=noise(q)+.26*noise(q*3.+time*.23);
            float fire=abs(f-.62);
            c=mix(vec3(1.,.72,.085),vec3(1.,.069,.002),smoothstep(.0,.095,fire));
            c=mix(c,vec3(.104,.006,.011),smoothstep(.11,.195,fire));
            c+=vec3(.57,.019,.002)*exp(-abs(r-5.48)*3.);
            c=mix(c,vec3(.86,.087,.012),smoothstep(9.,33.,r));
        }else{
            float n=noise(p*vec2(1.4,12.)+vec2(time*.31,time*.9));
            float swell=noise(p*vec2(.65,3.)-time*.37);
            float w=n*.75+swell*.4;
            c=mix(vec3(.013,.104,.24),vec3(.055,.45,.54),smoothstep(.0,.96,w));
            c=mix(c,vec3(.22,.088,.32),smoothstep(5.,12.,r)*.78);
            c=mix(c,vec3(.89,.27,.185),smoothstep(10.,50.,r));
            float glint=smoothstep(.58,.68,w);
            float band=abs(d.x-.034+(n-.5)*.16);
            float sun=step(d.z,0.)*exp(-band*10.);
            c=mix(c,vec3(1.,.41,.09),sun*.91);
            c+=vec3(1.,.84,.35)*glint*sun*2.7;
            c+=vec3(.33,.25,.31)*smoothstep(.78,.84,w);
            float foam=abs(r-5.8-.12*sin(time*1.65+r*.22)-.24*swell);
            c=mix(c,vec3(.91,.94,.86),1.-smoothstep(.025,.115,foam));
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
    }`;

export function Horizon({hot,center}:{hot:boolean;center:number}) {
    const uniforms=useMemo(()=>({hot:{value:hot},center:{value:center},time:{value:0}}),[hot,center]);
    useFrame(({clock})=>{uniforms.time.value=clock.elapsedTime;});
    return <>
        <mesh>
            <sphereGeometry args={[84,36,24]} />
            <shaderMaterial side={BackSide} depthWrite={false} uniforms={uniforms}
                vertexShader={vertex} fragmentShader={sky} />
        </mesh>
        <mesh rotation-x={-Math.PI/2} position-y={-.18}>
            <planeGeometry args={[112,112]} />
            <shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={surface} />
        </mesh>
    </>;
}
