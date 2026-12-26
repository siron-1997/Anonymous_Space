import { ReactNode, useContext, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useFBO } from "@react-three/drei";
import { Camera, DoubleSide, Group, Mesh, PerspectiveCamera, Plane, ShaderMaterial, UnsignedByteType } from "three";
import { OtherAvatars } from "../space/modules/Avatars";
import { Navigation } from "./Navigation";
import { Door } from "./Door";
import { Outpost } from "./Outpost";
import { Town } from "./Town";
import { doorsBeyond, doorsIn, exitOf, Gate, frameGate, gateOf, gates, height, makeScissor, previewSize, width, worldOf } from "./travel";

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
    // The two smaller buffers serve the other city doors, whether viewed
    // directly from the street or through an entrance into the city.
    const main = useFBO(w,h,{type:UnsignedByteType, samples:2});
    const small = useFBO(Math.ceil(w/3),Math.ceil(h/3),{type:UnsignedByteType});
    const distant = useFBO(Math.ceil(w/3),Math.ceil(h/3),{type:UnsignedByteType});
    const view = useMemo(() => ({
        passes:[0,1].map(()=>({camera:new PerspectiveCamera(45,1,.01,400), planes:[new Plane()]})),
        scissor:makeScissor(), buffers:[main,small,distant],
        uniforms:gates.map(()=>({image:{value:main.texture}}))
    }), [main,small,distant]);

    function show(world:number, doors:Gate[]) {
        worlds.current.forEach((group,i)=>{ group.visible=i===world; });
        frames.current.forEach((group,i)=>{ group.visible=doors.includes(gates[i]); });
    }

    useFrame(({gl,scene,camera})=>{
        const world=worldOf(camera.position);
        if (watching) return show(world,[]);
        const doors=doorsIn(world);
        camera.updateMatrixWorld();
        const closest=gateOf(camera.position);
        const saved=gl.getRenderTarget();
        const planes=gl.clippingPlanes;
        const shadows=gl.shadowMap;
        const {autoUpdate,needsUpdate}=shadows;
        let extra=1;
        function renderOpening(gate:Gate, viewer:Camera, depth:number) {
            const opening=openings.current[gates.indexOf(gate)];
            opening.visible=false;
            if (travel.progress[gate.id]<=0 || viewer.position.distanceToSquared(opening.position)>24**2) return;
            const target=view.buffers[gate===closest ? 0 : extra++];
            if (!target || !view.scissor(viewer,gate,target.width,target.height,target.scissor)) return;
            target.scissorTest=true;
            const pass=view.passes[depth];
            frameGate(pass.camera,viewer,gate,pass.planes[0]);
            const destination=exitOf(gate).world;
            const onward=doorsBeyond(gate);
            // Draw through a second open door first. Never sample the texture
            // currently being rendered or recurse back through the arrival door.
            for (const other of onward) {
                if (depth+1<view.passes.length) renderOpening(other,pass.camera,depth+1);
                else openings.current[gates.indexOf(other)].visible=false;
            }
            show(destination,onward);
            gl.clippingPlanes=pass.planes;
            gl.setRenderTarget(target);
            gl.render(scene,pass.camera);
            (opening.material as ShaderMaterial).uniforms.image.value=target.texture;
            opening.visible=true;
        }
        try {
            shadows.autoUpdate=shadows.needsUpdate=false;
            for (const gate of doors) renderOpening(gate,camera,0);
        } finally {
            shadows.autoUpdate=autoUpdate;
            shadows.needsUpdate=needsUpdate;
            gl.clippingPlanes=planes;
            gl.setRenderTarget(saved);
            show(world,doors);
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
