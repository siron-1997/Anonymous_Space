import React, { useRef, useEffect, useContext } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import { useGLTF, useKeyboardControls, Html } from "@react-three/drei";
import { RigidBody, useRapier } from "@react-three/rapier";
import * as THREE from "three";
import { VisitorContext } from "@/App";
import { avatarInitialState } from "@/data/avatar-initial-state";
import { materials } from "@/data/avatar-materials";
import { Visitor, SendJsonMessage } from "@/types/websocket";

type AvatarProps = {
    visitor: Visitor;
}
type MyAvatarProps = {
    visitor: Visitor;
    sendJsonMessage: SendJsonMessage;
}

const Avatars: React.FC = () => {
    const { lastMessageData, sendJsonMessage } = useContext(VisitorContext);

    return (
        <>
            {lastMessageData?.visitor_info?.map((visitor, i) => {
                if (lastMessageData?.my_id !== visitor?.id) {
                    return (
                        <Avatar key={i} visitor={visitor} />
                    );
                } else {
                    return (
                        <MyAvatar key={i} visitor={visitor} sendJsonMessage={sendJsonMessage} />
                    );
                }
            })}
        </>
    );
}

const Avatar: React.FC<AvatarProps> = ({ visitor }) => {
    const avatorRef = useRef<any>(null);
    const { scene } = useThree();
    // modelの設定
    const model = useGLTF("models/gltf/ghost_other.glb");
    // 日時に応じた環境光の輝度情報を取得
    const environment = scene.environment;
    // 環境光と環境マップを設定
    for (const key in materials) {
        materials[key].envMap = environment;
    }
    // アバターの回転を設定
    const quaternion = new THREE.Quaternion(visitor?.quaternion?.x, visitor?.quaternion?.y, visitor?.quaternion?.z, visitor?.quaternion?.w);

    useFrame(() => {
        if (avatorRef) {
            const avator = avatorRef.current as THREE.Group;
            quaternion.set(visitor?.quaternion?.x, visitor?.quaternion?.y, visitor?.quaternion?.z, visitor?.quaternion?.w);
            avator.quaternion.copy(quaternion);
        }
    });

    return (
        <group
            name={visitor?.id}
            position={[visitor?.position?.x, visitor?.position?.y, visitor?.position?.z]}
        >
            <Html
                position={[0, 0.5, 0]}
                center
                className="d-flex gap-1 fs-4 fw-bolder"
            >
                <span className="text-primary">ID:</span>
                <span className="text-success">{visitor?.id}</span>
            </Html>
            <primitive object={model?.scene} scale={0.1} ref={avatorRef} name="ghost"  />
        </group>
    );
}

const MyAvatar: React.FC<MyAvatarProps> = ({ visitor, sendJsonMessage }) => {
    const bodyRef = useRef<any>(null);
    const modelRef = useRef<any>(null);
    const { scene, camera } = useThree();
    // modelの設定
    const model = useGLTF("models/gltf/ghost_me.glb");
    const children = [...model.scene.children];
    // const { actions } = useAnimations(model?.animations, groupRef);
    const [subscribeKeys, getKeys] = useKeyboardControls();
    const { rapier, world } = useRapier();
    // 日時に応じた環境光の輝度情報を取得
    const environment = scene.environment;
    // 環境光と環境マップを設定
    for (const key in materials) materials[key].envMap = environment;
    // アバターを非表示
    children.forEach(child => {
        child.children.forEach(c => {
            if (c instanceof THREE.Mesh) {
                c.name = visitor?.id;
                if (c.name === visitor?.id) {
                    c.material.transparent = true;
                    c.material.opacity = 0;
                    c.material.needsUpdate = true;
                }
            }
        });
    });

    // 小数点第2以下を切捨てたカメラ位置を返却
    const cameraPositionTruncateDecimal = (position: THREE.Vector3): THREE.Vector3 => {
        const x = Math.floor(position.x * 1000) / 1000,
              y = Math.floor(position.y * 1000) / 1000,
              z = Math.floor(position.z * 1000) / 1000;
        return new THREE.Vector3(x, y, z);
    }

    // ジャンプ
    const jump = (): void => {
        const origin = bodyRef.current.translation();
        origin.y -= 0.1;
        const direction = { x: 0, y: 0.2, z: 0 };
        const ray = new rapier.Ray(origin, direction);
        const hit: any = world.castRay(ray, 0.3, true);
        if (hit.toi < 0.4) {
            bodyRef.current.applyImpulse({ x: 0, y: 0.13, z: 0 });
        }
    }

    // 最後のカメラ位置を保存
    let lastCameraPosition: THREE.Vector3 = new THREE.Vector3();
    lastCameraPosition.copy(cameraPositionTruncateDecimal(camera.position));
    // カメラ向き設定用
    const quaternion = new THREE.Quaternion();

    useFrame((state, delta) => {
        if (bodyRef.current) {
            const body = bodyRef.current;
            const bodyPosition = body.translation();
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
            quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
            body.setRotation(quaternion, true);
            impulse.applyQuaternion(quaternion);
            body.applyImpulse(impulse);
            // 現在のカメラ位置を取得
            const currentCameraPosition = new THREE.Vector3();
            currentCameraPosition.copy(cameraPositionTruncateDecimal(camera.position));
            // カメラ位置が更新された場合、最新のカメラ位置を送信
            if (currentCameraPosition.x !== lastCameraPosition.x || currentCameraPosition.y !== lastCameraPosition.y || currentCameraPosition.z !== lastCameraPosition.z) {
                sendJsonMessage({
                    channel_name: visitor?.channel_name,
                    position: currentCameraPosition,
                    quaternion: { x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w }
                });
                lastCameraPosition = currentCameraPosition;
            }
        }
    });

    useEffect(() => {
        const unsubscribeJump = subscribeKeys(
            (state) => state.jump,
            (value) => {
                if (value) jump();
            }
        );
        return () => {
            unsubscribeJump();
        }
    }, []);

    return (
        <group>
            <RigidBody
                ref={bodyRef}
                colliders="cuboid"
                canSleep={false}
                name={visitor?.id}
                restitution={0}
                friction={5}
                linearDamping={0}
                angularDamping={0}
                position={[avatarInitialState.position.x, avatarInitialState.position.y, avatarInitialState.position.z]}
                quaternion={[avatarInitialState.quaternion.x, avatarInitialState.quaternion.y, avatarInitialState.quaternion.z, avatarInitialState.quaternion.w]}
            >
                <primitive object={model?.scene} ref={modelRef} name="my avatar" scale={0.1} />
            </RigidBody>
        </group>
    );
}

export default Avatars;