import React, { useRef } from "react";
import { useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { RigidBody } from "@react-three/rapier";
import { Mesh, Color, Texture, MeshStandardMaterial } from "three";
import { materials } from "@/data/mountain-materials";
import { getEnvMapIntensity } from "@/utils/environments";
import { TimePoint } from "@/types/weather";

type Props = {
    description: string;
    timePoint: TimePoint;
}

const Stage: React.FC<Props> = ({ description, timePoint }) => {
    const groupRef = useRef(null);
    const model = useGLTF("models/gltf/mountain.glb");
    model.scene.name = "mountain";
    const children = [...model.scene.children];
    const { scene } = useThree();
    const environment: any = scene.environment;
    const envMapIntensity = getEnvMapIntensity(description, timePoint, "model");

    // 環境マップと環境光を設定
    for (const key in materials) {
        materials[key].envMap = environment;
        materials[key].envMapIntensity = envMapIntensity;
    }

    /* マテリアル作成 */
    const createMaterial = (color: Color, environment: Texture, name: string) => {
        const material: MeshStandardMaterial = new MeshStandardMaterial({
            color: color,
            envMap: environment,
            envMapIntensity: envMapIntensity,
            roughness: 0.4,
            name: name
        });
        return material;
    }

    children.forEach(child => {
        if (child instanceof Mesh) { // 木および葉
            switch (child.material.name) {
                case materials.leavesMat_1.name:
                    materials.leavesMat_1.color = child.material.color;
                    materials.leavesMat_1.needsUpdate = true;
                    child.material = materials.leavesMat_1;
                    break
                case materials.leavesMat_2.name:
                    materials.leavesMat_2.color = child.material.color;
                    materials.leavesMat_2.needsUpdate = true;
                    child.material = materials.leavesMat_2;
                    break
                case materials.leavesMat_3.name:
                    materials.leavesMat_3.color = child.material.color;
                    materials.leavesMat_3.needsUpdate = true;
                    child.material = materials.leavesMat_3;
                    break
                case materials.leavesMat_4.name:
                    materials.leavesMat_4.color = child.material.color;
                    materials.leavesMat_4.needsUpdate = true;
                    child.material = materials.leavesMat_4;
                    break
                case materials.leavesMat_5.name:
                    materials.leavesMat_5.color = child.material.color;
                    materials.leavesMat_5.needsUpdate = true;
                    child.material = materials.leavesMat_5;
                    break
                case materials.leavesMat_6.name:
                    materials.leavesMat_6.color = child.material.color;
                    materials.leavesMat_6.needsUpdate = true;
                    child.material = materials.leavesMat_6;
                    break
                default:
                    break
            }
            child.material.needsUpdate = true;
            child.castShadow = true;
            child.receiveShadow = true;
        } else { // グラウンド
            child.children.forEach(mesh => {
                if (mesh instanceof Mesh) {
                    mesh.material = createMaterial(mesh.material.color, environment, mesh.material.name)
                    mesh.material.needsUpdate = true;
                    mesh.castShadow = true;
                    mesh.receiveShadow = true;
                }
            });
        }
    });

    return (
        <group name="mountain" ref={groupRef}>
            {timePoint === "night" && <hemisphereLight args={["#c4d7ff", "#977fae", .58]} />}
            <RigidBody
                colliders="trimesh"
                type="kinematicPosition"
                position={[ 0, 0, 0 ]}
                restitution={0.2}
                friction={0}
            >
                <primitive object={model.scene} />
            </RigidBody>
        </group>
    );
}

export default React.memo(Stage);
