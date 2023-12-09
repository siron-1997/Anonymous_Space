import React, { useRef, useEffect, Children } from "react";
import { useThree } from "@react-three/fiber";
import { useGLTF, useAnimations } from "@react-three/drei";
import { Mesh, Color, Texture, MeshStandardMaterial } from "three";
import { materials } from "../../../data/ghost-materials";

// type Props = {
//     currentWeathers: any;
//     timePoint: "evening" | "night" | "lunch";
// }

const Ghost: React.FC = () => {
    const groupRef = useRef<any>(null);
    const { scene } = useThree();
    // modelの設定
    const model = useGLTF("models/gltf/ghost.glb");
    const children = [...model.scene.children];
    const { actions } = useAnimations(model?.animations, groupRef);
    // 日時に応じた環境光の輝度情報を取得
    const environment = scene.environment;
    // 環境光と環境マップを設定
    for (const key in materials) {
        materials[key].envMap = environment;
    }

    children.forEach(child => {
        child.children.forEach(c => {
            if (c instanceof Mesh) {
                switch (c.material.name) {
                    case materials.white.name:
                        // materials.white.color = c.material.color;
                        // materials.white.needsUpdate = true;
                        c.material = materials.white;
                        break
                    case materials.black.name:
                        // materials.black.color = c.material.color;
                        // materials.black.needsUpdate = true;
                        c.material = materials.black;
                        break
                    default:
                        break
                }
                c.material.needsUpdate = true;
                c.castShadow = true;
                c.receiveShadow = true;
            }
        });
    });

    useEffect(() => {
        actions["up_down"]?.play();
    }, [actions]);

    useEffect(() => {
        console.log(groupRef.current)
    }, []);

    return (
        <group
            ref={groupRef}
            name="ghost-container"
            position={[0, 0.3, 10]}
            scale={[0.1, 0.1, 0.1]}
        >
            <primitive object={model?.scene} />
        </group>
    );
}

export default Ghost;