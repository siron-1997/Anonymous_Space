import { ReactNode, useContext, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useFBO } from "@react-three/drei";
import { DoubleSide, Group, Mesh, PerspectiveCamera, Plane, ShaderMaterial, UnsignedByteType } from "three";
import { OtherAvatars } from "../space/modules/Avatars";
import { Navigation } from "./Navigation";
import { Door } from "./Door";
import { Outpost } from "./Outpost";
import { Town } from "./Town";
import { exitOf, frameGate, gateOf, gates, height, makeScissor, previewSize, width, worldOf } from "./travel";

const vertex = `
    varying vec4 clipPosition;
    void main() {
        clipPosition = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position = clipPosition;
    }`;
const fragment = `
    uniform sampler2D image;
    varying vec4 clipPosition;
    void main() {
        vec2 uv = clipPosition.xy / clipPosition.w * .5 + .5;
        gl_FragColor = vec4(texture2D(image, uv).rgb, 1.);
        #include <colorspace_fragment>
    }`;

export function Passage({ watching, children }: { watching:boolean; children:ReactNode }) {
    const travel = useContext(Navigation);
    const worlds = useRef<Group[]>([]);
    const frames = useRef<Group[]>([]);
    const openings = useRef<Mesh[]>([]);
    const size = useThree(state=>state.size);
    const dpr = useThree(state=>state.viewport.dpr);
    const [w,h] = previewSize(size.width*dpr,size.height*dpr);
    // The closest visible opening gets the full resolution buffer. At most
    // two other doors can be seen from the city, both several streets away.
    const main = useFBO(w,h,{type:UnsignedByteType, samples:2});
    const small = useFBO(Math.ceil(w/3),Math.ceil(h/3),{type:UnsignedByteType});
    const distant = useFBO(Math.ceil(w/3),Math.ceil(h/3),{type:UnsignedByteType});
    const view = useMemo(() => ({
        camera:new PerspectiveCamera(45,1,.01,400), planes:[new Plane()],
        scissor:makeScissor(), buffers:[main,small,distant],
        uniforms:gates.map(()=>({image:{value:main.texture}}))
    }), [main,small,distant]);

    function show(world:number, withDoors:boolean) {
        worlds.current.forEach((group,i)=>{ group.visible=i===world; });
        frames.current.forEach((group,i)=>{ group.visible=withDoors && gates[i].world===world; });
    }

    useFrame(({gl,scene,camera})=>{
        const world=worldOf(camera.position);
        show(world,!watching);
        if (watching) return;
        camera.updateMatrixWorld();
        const closest=gateOf(camera.position);
        const saved=gl.getRenderTarget();
        const planes=gl.clippingPlanes;
        const shadows=gl.shadowMap;
        const {autoUpdate,needsUpdate}=shadows;
        let extra=1;
        try {
            for (let i=0;i<gates.length;i++) {
                const gate=gates[i], opening=openings.current[i];
                if (gate.world!==world) continue;
                opening.visible=false;
                if (travel.progress[gate.id]<=0 || camera.position.distanceToSquared(opening.position)>24**2) continue;
                const target=view.buffers[gate===closest ? 0 : extra++];
                if (!view.scissor(camera,gate,target.width,target.height,target.scissor)) continue;
                target.scissorTest=true;
                frameGate(view.camera,camera,gate,view.planes[0]);
                show(exitOf(gate).world,false);
                shadows.autoUpdate=shadows.needsUpdate=false;
                gl.clippingPlanes=view.planes;
                gl.setRenderTarget(target);
                gl.render(scene,view.camera);
                (opening.material as ShaderMaterial).uniforms.image.value=target.texture;
                opening.visible=true;
            }
        } finally {
            shadows.autoUpdate=autoUpdate;
            shadows.needsUpdate=needsUpdate;
            gl.clippingPlanes=planes;
            gl.setRenderTarget(saved);
            show(world,true);
        }
    });

    return <>
        {[children,<Town key="town" />,<Outpost key="lava" hot />,<Outpost key="sea" hot={false} />].map((content,i)=>
            <group key={i} ref={node=>{if(node) worlds.current[i]=node;}}>
                {content}<OtherAvatars world={i} />
            </group>)}
        {gates.map((gate,i)=>
            <group key={i} ref={node=>{if(node) frames.current[i]=node;}}>
                <Door gate={gate} />
                <mesh ref={node=>{if(node) openings.current[i]=node;}}
                    position={[gate.x,gate.y+height/2,gate.z]} rotation-y={gate.yaw}>
                    <planeGeometry args={[width,height]} />
                    <shaderMaterial uniforms={view.uniforms[i]} vertexShader={vertex} fragmentShader={fragment}
                        side={DoubleSide} toneMapped={false} />
                </mesh>
            </group>)}
    </>;
}
