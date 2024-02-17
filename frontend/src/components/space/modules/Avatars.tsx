import React, { useRef, useEffect, useContext, useState } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations, useKeyboardControls, Html } from "@react-three/drei";
import { RigidBody, useRapier } from "@react-three/rapier";
import * as THREE from "three";
import { VisitorContext } from "@/App";
import { avatarInitialState } from "@/data/avatar-initial-state";
import { materials } from "@/data/avatar-materials";

type Visitor = {
    channel_name: string;
    id: string;
    position: { x: number, y: number, z: number };
    rotation: { x: number, y: number, z: number };
}
type SendJsonMessage = any;
type AvatarProps = {
   visitor: Visitor
};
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

    useFrame(() => {
        if (avatorRef) {
            const avator = avatorRef.current as THREE.Group;
            avator.rotation.y = visitor?.rotation.y;
            console.log(visitor?.rotation)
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
    for (const key in materials) {
        materials[key].envMap = environment;
    }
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

    // 小数点第2位までを切り捨てる
    const truncateToThirdDecimalPlace = (num: number): number => {
        return Math.floor(num * 1000) / 1000;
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

    // 最後のカメラ位置を保存し、数値パラメータを小数点第3位まで切り捨てる
    let lastCameraPosition: THREE.Vector3 = new THREE.Vector3();
    lastCameraPosition.copy(camera.position);
    lastCameraPosition.x = truncateToThirdDecimalPlace(lastCameraPosition.x);
    lastCameraPosition.y = truncateToThirdDecimalPlace(lastCameraPosition.y);
    lastCameraPosition.z = truncateToThirdDecimalPlace(lastCameraPosition.z);
    // 最後のカメラアングルを保存し、数値パラメータを小数点第3位まで切り捨てる
    let lastCameraRotation: THREE.Euler = new THREE.Euler();
    lastCameraRotation.copy(camera.rotation);
    lastCameraRotation.x = truncateToThirdDecimalPlace(lastCameraPosition.x);
    lastCameraRotation.y = truncateToThirdDecimalPlace(lastCameraPosition.y);
    lastCameraRotation.z = truncateToThirdDecimalPlace(lastCameraPosition.z);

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
            const quaternion = new THREE.Quaternion();
            quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
            body.setRotation(quaternion, true);
            impulse.applyQuaternion(quaternion);
            body.applyImpulse(impulse);
            // 現在のカメラ位置を取得し、数値パラメータを小数点第3位まで切り捨てる
            const currentCameraPosition = new THREE.Vector3();
            currentCameraPosition.copy(camera.position);
            currentCameraPosition.x = truncateToThirdDecimalPlace(currentCameraPosition.x);
            currentCameraPosition.y = truncateToThirdDecimalPlace(currentCameraPosition.y);
            currentCameraPosition.z = truncateToThirdDecimalPlace(currentCameraPosition.z);
            // 現在のカメラアングルを取得し、数値パラメータを小数点第3位まで切り捨てる
            const currentCameraRotation = new THREE.Euler();
            currentCameraRotation.copy(camera.rotation);
            currentCameraRotation.x = truncateToThirdDecimalPlace(currentCameraRotation.x);
            currentCameraRotation.y = truncateToThirdDecimalPlace(currentCameraRotation.y);
            currentCameraRotation.z = truncateToThirdDecimalPlace(currentCameraRotation.z);
            // カメラ位置が更新された場合、最新のカメラ位置を送信
            if (
                currentCameraPosition.x !== lastCameraPosition.x ||
                currentCameraPosition.y !== lastCameraPosition.y ||
                currentCameraPosition.z !== lastCameraPosition.z ||
                currentCameraRotation.x !== lastCameraRotation.x ||
                currentCameraRotation.y !== lastCameraRotation.y ||
                currentCameraRotation.z !== lastCameraRotation.z
            ) {
                sendJsonMessage({
                    channel_name: visitor?.channel_name,
                    position: currentCameraPosition,
                    rotation: {
                        x: currentCameraRotation.x, y: currentCameraRotation.y, z: currentCameraRotation.z
                    }
                });
                lastCameraPosition = currentCameraPosition;
                lastCameraRotation = currentCameraRotation;
            }
            // console.log(currentCameraRotation)
            // console.log(body.rotation())
            // console.log(camera.rotation)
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

    // useEffect(() => {
    //     actions["up_down"]?.play();
    // }, [actions]);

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
                rotation={[avatarInitialState.rotation.x, avatarInitialState.rotation.y, avatarInitialState.rotation.z]}
            >
                <primitive object={model?.scene} ref={modelRef} name="my avatar" scale={0.1} />
            </RigidBody>
        </group>
    );
}

export default Avatars;