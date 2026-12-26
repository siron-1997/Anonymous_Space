import { ReactNode, useContext, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useFBO } from "@react-three/drei";
import { Camera, DoubleSide, Group, Mesh, PerspectiveCamera, Plane, ShaderMaterial, UnsignedByteType } from "three";
import { OtherAvatars } from "../space/modules/Avatars";
import { Navigation } from "./Navigation";
import { Arch, aperture } from "./Arch";
import { Door } from "./Door";
import { Outpost } from "./Outpost";
import { Town } from "./Town";
import { dialId, doorsBeyond, doorsIn, exitOf, Gate, frameGate, gateOf, gates, height, linked, makeScissor, previewSize, rise, width, worldOf } from "./travel";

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
    // A maximum of four doors per world. Reuse a separate low-resolution
    // set for the doors seen through each opening, including circular routes.
    const main = useFBO(w,h,{type:UnsignedByteType, samples:2});
    const small = useFBO(Math.ceil(w/3),Math.ceil(h/3),{type:UnsignedByteType});
    const distant = useFBO(Math.ceil(w/3),Math.ceil(h/3),{type:UnsignedByteType});
    const fourth = useFBO(Math.ceil(w/3),Math.ceil(h/3),{type:UnsignedByteType});
    const inner1 = useFBO(Math.ceil(w/5),Math.ceil(h/5),{type:UnsignedByteType});
    const inner2 = useFBO(Math.ceil(w/5),Math.ceil(h/5),{type:UnsignedByteType});
    const inner3 = useFBO(Math.ceil(w/5),Math.ceil(h/5),{type:UnsignedByteType});
    const view = useMemo(() => ({
        passes:[0,1].map(()=>({camera:new PerspectiveCamera(45,1,.01,400), planes:[new Plane()]})),
        scissor:makeScissor(), buffers:[[main,small,distant,fourth],[inner1,inner2,inner3]],
        images:[new Map<Gate,typeof main.texture>(),new Map<Gate,typeof main.texture>()],
        uniforms:gates.map(()=>({image:{value:main.texture}}))
    }), [main,small,distant,fourth,inner1,inner2,inner3]);

    function show(world:number, doors:Gate[],depth=0) {
        worlds.current.forEach((group,i)=>{ group.visible=i===world; });
        frames.current.forEach((group,i)=>{
            const gate=gates[i];
            group.visible=doors.includes(gate);
            if (!group.visible) return;
            const image=view.images[depth]?.get(gate);
            const opening=openings.current[i];
            opening.visible=!!image;
            if (image) (opening.material as ShaderMaterial).uniforms.image.value=image;
        });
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
        view.images[0].clear();
        let extra=1;
        function renderOpening(gate:Gate, viewer:Camera, depth:number) {
            const opening=openings.current[gates.indexOf(gate)];
            if (!linked(gate,travel.destination) || travel.progress[gate.id]<=0 || viewer.position.distanceToSquared(opening.position)>24**2) return;
            const target=depth===0 ? view.buffers[0][gate===closest ? 0 : extra++] : view.buffers[1][view.images[1].size];
            if (!target || !view.scissor(viewer,gate,target.width,target.height,target.scissor)) return;
            target.scissorTest=true;
            const pass=view.passes[depth];
            frameGate(pass.camera,viewer,gate,pass.planes[0],travel.destination);
            const destination=exitOf(gate,travel.destination).world;
            const onward=doorsBeyond(gate,travel.destination);
            // Draw through a second open door first. Never sample the texture
            // currently being rendered or recurse back through the arrival door.
            if (depth===0) {
                view.images[1].clear();
                for (const other of onward) renderOpening(other,pass.camera,1);
            }
            show(destination,onward,depth+1);
            gl.clippingPlanes=pass.planes;
            gl.setRenderTarget(target);
            gl.render(scene,pass.camera);
            view.images[depth].set(gate,target.texture);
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
                {gate.id===dialId ? <Arch gate={gate}/> : <Door gate={gate} />}
                <mesh ref={node=>{if(node) openings.current[i]=node;}}
                    position={[gate.x,gate.y+(gate.id===dialId ? 0 : rise(gate)/2),gate.z]} rotation-y={gate.yaw}>
                    {gate.id===dialId ? <shapeGeometry args={[aperture,16]} /> : <planeGeometry args={[width,height]} />}
                    <shaderMaterial uniforms={view.uniforms[i]} vertexShader={vertex} fragmentShader={fragment}
                        side={DoubleSide} toneMapped={false} />
                </mesh>
            </group>)}
    </>;
}
