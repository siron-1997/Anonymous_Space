import React, { useRef, useEffect, useContext } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations, useKeyboardControls } from "@react-three/drei";
import { RigidBody, useRapier } from "@react-three/rapier";
import * as THREE from "three";
import { VisitorContext } from "../../../App";
import { materials } from "../../../data/avatar-materials";

type MyId = string;
type Visitor = {
    channel_name: string;
    id: string;
    position: { x: number, y: number, z: number };
    rotation: { x: number, y: number, z: number };
}
type VisitorInfo = Visitor[];
type LastMessageData = {
    my_id: MyId;
    visitor_info: VisitorInfo;
}
type SendJsonMessage = any;
type AvatorProps = {
    visitor: Visitor;
}
type MyAvatarProps = {
    id: MyId;
    visitor: Visitor;
    sendJsonMessage: SendJsonMessage;
}

const Avatars: React.FC = () => {
    const { lastMessage, sendJsonMessage } = useContext(VisitorContext);
    const data: LastMessageData = lastMessage.data;

    return (
        <>
            {data?.visitor_info.map((visitor, i) => {
                data.my_id !== visitor?.id ? (
                    <Avatar key={i} visitor={visitor} />
                ) : (
                    <MyAvatar
                        key={i}
                        id={data.my_id}
                        visitor={visitor}
                        sendJsonMessage={sendJsonMessage}
                    />
                )
            })}
        </>
    );
}

const Avatar: React.FC<AvatorProps> = ({ visitor }) => {
    const { scene } = useThree();
    // modelの設定
    const model = useGLTF("models/gltf/ghost.glb");
    // 日時に応じた環境光の輝度情報を取得
    const environment = scene.environment;
    // 環境光と環境マップを設定
    for (const key in materials) {
        materials[key].envMap = environment;
    }

    return (
        <group
            name={visitor?.id}
            position={[visitor?.position?.x, visitor?.position?.y, visitor?.position?.z]}
            rotation={[visitor?.rotation?.x, visitor?.rotation?.y, visitor?.rotation?.z]}
        >
            <primitive object={model?.scene} scale={0.1} />
        </group>
    );
}

const MyAvatar: React.FC<MyAvatarProps> = ({ id, visitor, sendJsonMessage }) => {
    const bodyRef = useRef<any>(null);
    const { scene } = useThree();
    // modelの設定
    const model = useGLTF("models/gltf/ghost.glb");
    const children = [...model.scene.children];
    // const { actions } = useAnimations(model?.animations, groupRef);
    const [subscribeKeys, getKeys] = useKeyboardControls()
    const { rapier, world } = useRapier();
    // 日時に応じた環境光の輝度情報を取得
    const environment = scene.environment;
    // 環境光と環境マップを設定
    for (const key in materials) {
        materials[key].envMap = environment;
    }

    const jump = () => {
        const origin = bodyRef.current.translation();
        origin.y -= 0.1;
        const direction = { x: 0, y: 0.2, z: 0 };
        const ray = new rapier.Ray(origin, direction);
        const hit: any = world.castRay(ray, 0.3, true);
        if (hit.toi < 0.4) {
            bodyRef.current.applyImpulse({ x: 0, y: 0.13, z: 0 });
        }
    }

    useFrame((state, delta) => {
        if (bodyRef.current) {
            const body = bodyRef.current;
            const bodyPosition = body.current.translation();
            const cameraPosition = new THREE.Vector3();
            cameraPosition.copy(bodyPosition);
            cameraPosition.y += 0.35;
            cameraPosition.z -= 0.15;
            // カメラ位置を更新
            state.camera.position.copy(cameraPosition);
            // カメラの位置を取得
            const direction = new THREE.Vector3();
            state.camera.getWorldDirection(direction);
            // X軸（上下）の成分を除去
            direction.y = 0;
            direction.normalize();
            // カメラの回転に-90度を加える
            const angle = Math.atan2(direction.x, direction.z) - THREE.MathUtils.degToRad(90);
            // コントローラー
            const { forward, backward, leftward, rightward } = getKeys();
            const impulse = new THREE.Vector3(0, 0, 0);
            const impulseStrength = 0.2 * delta;
            if (forward) {
                impulse.x += impulseStrength;
            }
            if (backward) {
                impulse.x -= impulseStrength;
            }
            if (leftward) {
                impulse.z -= impulseStrength;
            }
            if (rightward) {
                impulse.z += impulseStrength;
            }
            // メッシュのローカル座標系にインパルスを適用
            // RigidBodyの向きをカメラの向きに設定
            const quaternion = new THREE.Quaternion();
            quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
            body.current.setRotation(quaternion, true);
            impulse.applyQuaternion(quaternion);
            body.current.applyImpulse(impulse);
        }
    });

    useEffect(() => {
        const unsubscribeJump = subscribeKeys(
            (state) => state.jump,
            (value) => {
                if (value) jump()
            }
        );
        return () => {
            unsubscribeJump()
        }
    }, []);

    // children.forEach(child => {
    //     child.children.forEach(c => {
    //         if (c instanceof Mesh) {
    //             switch (c.material.name) {
    //                 case materials.white.name:
    //                     // materials.white.color = c.material.color;
    //                     // materials.white.needsUpdate = true;
    //                     c.material = materials.white;
    //                     break
    //                 case materials.black.name:
    //                     // materials.black.color = c.material.color;
    //                     // materials.black.needsUpdate = true;
    //                     c.material = materials.black;
    //                     break
    //                 default:
    //                     break
    //             }
    //             c.material.needsUpdate = true;
    //             c.castShadow = true;
    //             c.receiveShadow = true;
    //         }
    //     });
    // });

    // useEffect(() => {
    //     actions["up_down"]?.play();
    // }, [actions]);

    return (
        <group>
            <RigidBody
                ref={bodyRef}
                colliders="cuboid"
                canSleep={false}
                name={id}
                restitution={0}
                friction={5}
                linearDamping={0}
                angularDamping={0}
                position={[visitor?.position?.x, visitor?.position?.y, visitor?.position?.z]}
                rotation={[visitor?.rotation?.x, visitor?.rotation?.y, visitor?.rotation?.z]}
            >
                <primitive object={model?.scene} scale={0.1} />
            </RigidBody>
        </group>
    );
}

export default Avatars;