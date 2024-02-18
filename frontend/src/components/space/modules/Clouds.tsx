import React from "react";
import { useThree } from "@react-three/fiber";
import { RepeatWrapping, MathUtils, Vector3, FrontSide ,DoubleSide } from "three";
import { useTexture } from "@react-three/drei";
import { TimePoint } from "@/types/weather";
import { useIsIos, useWindowSize } from "@/hooks";
import { getEnvMapIntensity, setCloudsVisible } from "@/utils/environments";
import { BREAK_POINT_MB } from "@/data/break-points";

type Props = {
    amount: number;
    description: string;
    timePoint: TimePoint;
}

const Clouds: React.FC<Props> = ({ amount, description, timePoint }) => {
    const isIos = useIsIos();
    const { width } = useWindowSize();
    const { scene } = useThree();
    const { thin, thick } = setCloudsVisible(description); // 圧雲と薄雲テクスチャーの表示切り替え
    const envMapIntensity = getEnvMapIntensity(description, timePoint, "cloud"); // 環境光の輝度を取得

    const clouds = {
        thin: { // 薄雲
            texture: useTexture(
                "/images/textures/thin_cloud.png",
                (texture: any) => {
                    texture.wrapS = texture.wrapT = RepeatWrapping;
                    texture.repeat.x = texture.repeat.y = 1;
                }
            ),
            scale: width > BREAK_POINT_MB ? 1 : 0.9, // デバイスに応じてスケールを切り替え
            position: width > BREAK_POINT_MB ? new Vector3(0, 7.5, - 20) : new Vector3(- 5, 18, 10), // デバイスに応じて位置を切り替え
            rotation: width > BREAK_POINT_MB ?
                [MathUtils.degToRad(90), 0, 0] as [number, number, number]
            :
                [MathUtils.degToRad(90), 0, MathUtils.degToRad(180)] as [number, number, number] // デバイスに応じて角度を切り替え
        },
        thick: { // 厚雲
            texture: useTexture(
                "/images/textures/thick_cloud.png",
                (texture: any) => {
                    texture.wrapS = texture.wrapT = RepeatWrapping;
                    texture.repeat.x = texture.repeat.y = 7;
                }
            ),
            scale: width > BREAK_POINT_MB ? 1.3 : 2, // デバイスに応じてスケールを切り替え
            position: new Vector3(0, 5.3, - 10),
            rotation: [MathUtils.degToRad(90), 0, MathUtils.degToRad(- 90)] as [number, number, number]
        }
    }

    return (
        <group name="clouds">
            {/* 薄雲 */}
            <mesh
                frustumCulled={false}
                scale={clouds.thin.scale}
                position={clouds.thin.position}
                rotation={clouds.thin.rotation}
                visible={thin}
                name="thin cloud"
            >
                <planeGeometry args={[95, 95]} />
                <meshStandardMaterial
                    map={clouds.thin.texture}
                    side={DoubleSide}
                    transparent={true}
                    opacity={isIos ? amount / 100 : amount / 100}
                    envMap={scene.environment}
                    envMapIntensity={width > BREAK_POINT_MB ? envMapIntensity : envMapIntensity + 20}
                    // depthTest={true}
                    // depthWrite={true}
                />
            </mesh>
            {/* 厚雲 */}
            <mesh
                frustumCulled={false}
                scale={clouds.thick.scale}
                position={clouds.thick.position}
                rotation={clouds.thick.rotation}
                visible={thick}
                name="thick cloud"
            >
                <planeGeometry args={[100, 100]} />
                <meshStandardMaterial
                    map={clouds.thick.texture}
                    side={FrontSide}
                    transparent={true}
                    opacity={isIos ? amount : amount / 110}
                    envMap={scene.environment}
                    envMapIntensity={envMapIntensity}
                    depthTest={true}
                    depthWrite={true}
                />
            </mesh>
        </group>
    );
}

export default React.memo(Clouds);