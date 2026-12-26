import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import { AdditiveBlending, DoubleSide, ShaderMaterial } from "three";
import { Horizon } from "./Horizon";
import { caldera, island, palms, vents } from "./landscape";
import { Model } from "./Scenery";
import { islandX, volcanoX } from "./travel";

// One faceted cone. The channels narrow uphill and carry moving, bright
// streaks in the downhill direction, independent of frame rate.
const cone = `
    varying vec3 p;
    varying vec2 slope;
    void main(){
        float t=uv.y;
        float a=uv.x*6.2831853;
        float ridge=sin(a*11.)*.34+sin(a*17.)*.19;
        float radius=1.06+6.75*pow(1.-t,1.44)+ridge*(1.-.68*t);
        p=vec3(sin(a)*radius,6.54*t-.37+ridge*t*.42,cos(a)*radius);
        slope=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`;
const magma = `
    uniform float time;
    varying vec3 p;
    varying vec2 slope;
    void main(){
        float h=slope.y;
        float u=slope.x*13.+.18*sin(h*9.+slope.x*43.982297)+.051*sin(h*33.+slope.x*87.964594);
        float dist=abs(fract(u+.5)-.5);
        // Positive time on ascending UVs moves the bright bands downhill.
        float stream=h*37.+time*2.9+sin(u*65.)*.9;
        float heat=.5+.5*sin(stream+sin(stream*.42)*1.3+.24*sin(stream*1.8+u*41.));
        float width=.024+.054*h+.023*heat+.012*sin(u*19.);
        vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
        vec3 base=vec3(.038,.006,.014)+vec3(.21,.025,.016)*max(0.,dot(normal,normalize(vec3(.8,.4,.2))));
        base+=vec3(.44,.014,.002)*exp(-dist*10.);
        float fill=max(1.-smoothstep(width,width+.016,dist),smoothstep(.95,.985,h));
        vec3 lava=mix(vec3(1.,.038,.001),vec3(1.,.77,.088),heat*(1.-smoothstep(.0,width,dist)));
        gl_FragColor=vec4(mix(base,lava,fill),1.);
        #include <colorspace_fragment>
    }`;
const embers = `
    uniform float time;
    varying float heat;
    void main(){
        float t=fract(position.y+time*(.14+.094*position.x));
        float plume=step(.43,position.y);
        float spread=mix(6.,.72+1.99*t,plume);
        vec3 p=vec3(position.x*spread+sin(8.*t+position.y*97.)*.32,
            mix(-.25+t*3.,6.+t*4.,plume),position.z*spread+mix(0.,-17.5,plume));
        heat=(1.-t*t)*(.69+.31*sin(position.z*88.+t*27.));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(38.*heat/max(.2,-eye.z),1.,6.);
    }`;

function Volcano() {
    const time=useMemo(()=>({time:{value:0}}),[]);
    const lava=useRef<ShaderMaterial>(null!);
    const ash=useRef<ShaderMaterial>(null!);
    useFrame(({clock})=>{
        lava.current.uniforms.time.value=clock.elapsedTime;
        ash.current.uniforms.time.value=clock.elapsedTime;
    },-1);
    const sparks=useMemo(()=>Float32Array.from({length:3*390},(_,i)=>
        i%3===1 ? (i%389)/389 : Math.sin(i*873.37)),[]);
    return <group position-z={-17.5}>
        <mesh frustumCulled={false}>
            <cylinderGeometry args={[1,1,1,52,16,true]} />
            <shaderMaterial ref={lava} uniforms={time} side={DoubleSide} vertexShader={cone} fragmentShader={magma} />
        </mesh>
        <mesh position-y={6.06}>
            <cylinderGeometry args={[1.13,1.2,.09,28]} />
            <meshBasicMaterial color="#fff198" toneMapped={false} fog={false} />
        </mesh>
        <points position-z={17.5} frustumCulled={false}>
            <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[sparks,3]} />
            </bufferGeometry>
            <shaderMaterial ref={ash} uniforms={time} vertexShader={embers} transparent depthWrite={false}
                blending={AdditiveBlending} fragmentShader={`
                varying float heat;
                void main(){gl_FragColor=vec4(1.,.48,.069,heat);}`} />
        </points>
    </group>;
}

export function Outpost({hot}:{hot:boolean}) {
    const center=hot?volcanoX:islandX;
    return <>
        <group position-x={center}>
            <Horizon hot={hot} center={center} />
            <Model make={hot?caldera:island} />
            {hot && <Volcano />}
        </group>
        <RigidBody type="fixed" colliders={false} position={[center,0,0]}>
            <CylinderCollider args={[.12,5.13]} position={[0,-.12,0]} />
            {Array.from({length:24},(_,i)=>{
                const a=i*Math.PI/12;
                return <CuboidCollider key={i} args={[.69,.9,.045]}
                    position={[Math.sin(a)*4.98,.9,Math.cos(a)*4.98]} rotation={[0,a,0]} />;
            })}
            {(hot?vents:palms).map(([x,z,r],i)=>
                <CylinderCollider key={i} args={[1,hot?r:.105]} position={[x,1,z]} />)}
            {!hot && <CylinderCollider args={[.62,.04]} position={[1.88,.62,-.2]} />}
        </RigidBody>
    </>;
}
