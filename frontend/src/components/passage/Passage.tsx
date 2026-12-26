import { ReactNode, useContext, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useFBO } from "@react-three/drei";
import { DoubleSide, Group, Mesh, PerspectiveCamera, Plane, UnsignedByteType } from "three";
import { OtherAvatars } from "../space/modules/Avatars";
import { Navigation } from "./Navigation";
import { Door } from "./Door";
import { Town } from "./Town";
import { cityGate, frameGate, gateOf, height, lakeGate, makeScissor, previewSize, width } from "./travel";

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
    const lake = useRef<Group>(null!);
    const town = useRef<Group>(null!);
    const lakeFrame = useRef<Group>(null!);
    const cityFrame = useRef<Group>(null!);
    const frames = useRef<Group>(null!);
    const opening = useRef<Mesh>(null!);
    const size = useThree(state=>state.size);
    const dpr = useThree(state=>state.viewport.dpr);
    const [w,h] = previewSize(size.width*dpr,size.height*dpr);
    const target = useFBO(w,h,{type:UnsignedByteType, samples:2});
    const view = useMemo(() => ({
        camera:new PerspectiveCamera(45,1,.01,400), planes:[new Plane()],
        scissor:makeScissor(), uniforms:{image:{value:target.texture}}
    }), [target]);

    // Runs after the first-person camera. Render the opposite world once,
    // excluding both doors so the texture never samples itself.
    useFrame(({gl,scene,camera})=>{
        const gate = gateOf(camera.position);
        const city = gate === cityGate;
        lake.current.visible = !city;
        town.current.visible = city;
        lakeFrame.current.visible = !city;
        cityFrame.current.visible = city;
        frames.current.visible = !watching;
        if (watching) return;
        camera.updateMatrixWorld();
        opening.current.position.set(gate.x,gate.y+height/2,gate.z);
        opening.current.rotation.y = gate.yaw;
        opening.current.visible = travel.progress > 0 && camera.position.distanceToSquared(opening.current.position) < 24**2
            && view.scissor(camera,gate,w,h,target.scissor);
        if (!opening.current.visible) return;
        target.scissorTest = true;
        frameGate(view.camera,camera,gate,view.planes[0]);
        const saved = gl.getRenderTarget();
        const planes = gl.clippingPlanes;
        // Leave the lake's one-time shadow bake for the main render.
        const shadows = gl.shadowMap;
        const { autoUpdate, needsUpdate } = shadows;
        try {
            lake.current.visible = city;
            town.current.visible = !city;
            frames.current.visible = false;
            shadows.autoUpdate = shadows.needsUpdate = false;
            gl.clippingPlanes = view.planes;
            gl.setRenderTarget(target);
            gl.render(scene,view.camera);
        } finally {
            shadows.autoUpdate = autoUpdate;
            shadows.needsUpdate = needsUpdate;
            gl.clippingPlanes = planes;
            gl.setRenderTarget(saved);
            frames.current.visible = true;
            lake.current.visible = !city;
            town.current.visible = city;
        }
    });

    return <>
        <group ref={lake}>{children}<OtherAvatars city={false} /></group>
        <group ref={town}><Town /><OtherAvatars city /></group>
        <group ref={frames}>
            <group ref={lakeFrame}><Door gate={lakeGate} /></group>
            <group ref={cityFrame}><Door gate={cityGate} /></group>
            <mesh ref={opening}>
                <planeGeometry args={[width,height]} />
                <shaderMaterial uniforms={view.uniforms} vertexShader={vertex} fragmentShader={fragment}
                    side={DoubleSide} toneMapped={false} />
            </mesh>
        </group>
    </>;
}
