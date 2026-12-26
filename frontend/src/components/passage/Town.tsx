import { Fragment } from "react";
import { BackSide } from "three";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { StreetLight } from "./StreetLight";
import { Model } from "./Scenery";
import { blocks, cars, district, lamps, trees } from "./district";
import { cityX } from "./travel";

const sky = `
    varying vec3 direction;
    void main(){
        vec3 d=normalize(direction);
        vec3 tint=mix(vec3(.49,.14,.29),vec3(.035,.042,.19),smoothstep(.0,.46,d.y));
        tint=mix(tint,vec3(.005,.008,.046),smoothstep(.33,.91,d.y));
        float r=distance(d,normalize(vec3(.105,.422,-1.)));
        tint+=vec3(1.,.79,.46)*(1.-smoothstep(.036,.038,r)+.5*exp(-r*18.));
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
    }`;

export function Town() {
    return <>
        <group position={[cityX,0,0]}>
            <mesh>
                <sphereGeometry args={[42,32,16]} />
                <shaderMaterial side={BackSide} depthWrite={false} fragmentShader={sky}
                    vertexShader={`varying vec3 direction;
                        void main(){
                            direction=position+modelMatrix[3].xyz-cameraPosition;
                            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
                        }`} />
            </mesh>
            <Model make={district} />
            <StreetLight />
        </group>
        <RigidBody type="fixed" colliders={false} position={[cityX,0,0]}>
            <CuboidCollider args={[11,.1,11]} position={[0,-.1,0]} />
            {blocks.map(({x,h,z,side},i)=>
                <CuboidCollider key={i} args={[1.8,h/2,1.41]} position={[x-side*.2,h/2,z]} />)}
            {cars.map(([x,z],i)=>
                <CuboidCollider key={i} args={[.285,.27,.6]} position={[x,.27,z]} />)}
            {[-1,1].map(side=><Fragment key={side}>
                <CuboidCollider args={[.1,4,11]} position={[side*9.15,4,0]} />
                <CuboidCollider args={[10,4,.1]} position={[0,4,side>0?10.14:-10.21]} />
                {lamps.map(z=><CuboidCollider key={z} args={[.055,.8,.055]} position={[side*1.74,.8,z]} />)}
                {trees.map(z=><CuboidCollider key={z} args={[.52,.65,.43]} position={[side*7.76,.65,z]} />)}
            </Fragment>)}
        </RigidBody>
    </>;
}
