import { useContext } from "react";
import { VisitorContext } from "@/App";
import { Float, Html, useTexture } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { SRGBColorSpace } from "three";
import type { TimePoint } from "@/types/weather";
import { isLocalVideo } from "@/types/cinema";
import { FilmContext, PersonalPlayback } from "./effects";
import { ScreenLight } from "./ScreenLight";
import { filmSize, screen, screenPoint, terminal } from "./projection";

const scale = screen.width / 9.6;

type Triple = [number, number, number];
function Panel({ at, size, color }: { at: Triple; size: Triple; color: string }) {
    return <mesh position={at}>
        <boxGeometry args={size} />
        <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>;
}

export function StageScreen({ timePoint, watching, away }: { away:boolean; timePoint: TimePoint; watching: boolean }) {
    const personal = useContext(PersonalPlayback);
    const [film] = useContext(FilmContext);
    const video = watching ? null : film;
    const size = video && filmSize(video.videoWidth, video.videoHeight);
    const showing = useContext(VisitorContext).lastMessageData.cinema;
    const [poster, consoleFace] = useTexture(["/cinema.svg", "/terminal.svg"]);
    poster.colorSpace = consoleFace.colorSpace = SRGBColorSpace;
    const light = personal !== undefined || showing ? "#ffb473" : "#68f1db";
    return <>
        <ScreenLight timePoint={timePoint} playing={personal ?? showing?.playing} />
        {!away && personal === undefined && (!showing || !isLocalVideo(showing.video)) &&
            <group position={[screen.x, screen.y + (watching ? 1.32 : 1.43), screen.z]}>
                <Float speed={1.7} rotationIntensity={0} floatIntensity={0.12}>
                    <Html center distanceFactor={6.3} zIndexRange={[3, 1]} style={{pointerEvents:"none"}}>
                        <div className="lake-light-note">YouTube などの外部動画は、映像の色を照明に反映できません</div>
                    </Html>
                </Float>
            </group>}
        <group position={[screen.x, screen.y, screen.z]} rotation={[0, screen.yaw, 0]} scale={scale}>
            <Panel at={[0, 0, -0.16]} size={[10, 5.8, 0.28]} color="#111423" />
            <Panel at={[0, 0, -0.025]} size={[9.66, 5.46, 0.04]} color="#67738a" />
            <mesh>
                <planeGeometry args={[9.6, 5.4]} />
                <meshBasicMaterial map={video ? null : poster} color={video ? "black" : "white"} toneMapped={false} />
            </mesh>
            {/* The depth buffer clips the picture against trees, the terminal and other avatars. */}
            {video && size && <mesh position={[0, 0, 0.003]}>
                <planeGeometry args={size} />
                <meshBasicMaterial toneMapped={false} fog={false}>
                    <videoTexture attach="map" args={[video]} colorSpace={SRGBColorSpace}
                        onUpdate={texture => { texture.needsUpdate = true; }} />
                </meshBasicMaterial>
            </mesh>}
            {[-1, 1].map(side => <group key={side}>
                <Panel at={[side*4.42, -3.32, -0.14]} size={[0.22, 2, 0.24]} color="#25243b" />
                <Panel at={[side*4.91, 0, -0.01]} size={[0.035, 4.9, 0.05]} color={light} />
                <Panel at={[side*4.42, -3.24, 0]} size={[0.12, 0.46, 0.04]} color={light} />
            </group>)}
            <Panel at={[0, -2.82, 0]} size={[1.2, 0.045, 0.04]} color={light} />
        </group>
        <RigidBody type="fixed" colliders={false}>
            <CuboidCollider position={screenPoint(0, 0, -0.07)} rotation={[0, screen.yaw, 0]} args={[5 * scale, 2.9 * scale, 0.065]} />
            <CuboidCollider position={[terminal.x, terminal.y + 0.16, terminal.z]} rotation={[0, terminal.yaw, 0]} args={[0.215, 0.16, 0.165]} />
            <CuboidCollider position={[terminal.x, terminal.y + 0.56 * 0.78, terminal.z]}
                rotation={[-0.25, terminal.yaw, 0, "YXZ"]} args={[0.281, 0.152, 0.052]} />
        </RigidBody>
        <group visible={!watching} position={[terminal.x, terminal.y, terminal.z]} rotation={[0, terminal.yaw, 0]} scale={0.78}>
            <Panel at={[0, 0.04, 0]} size={[0.55, 0.08, 0.42]} color="#141828" />
            <Panel at={[0, 0.225, 0]} size={[0.28, 0.34, 0.14]} color="#2d3446" />
            <Panel at={[0, 0.215, 0.075]} size={[0.025, 0.24, 0.01]} color={light} />
            <group position={[0, 0.56, 0]} rotation={[-0.25, 0, 0]}>
                <Panel at={[0, 0, 0]} size={[0.72, 0.39, 0.12]} color="#0d1322" />
                <Panel at={[0, 0, 0.061]} size={[0.68, 0.35, 0.005]} color={light} />
                <mesh position={[0, 0, 0.066]}>
                    <planeGeometry args={[0.67, 0.34]} />
                    <meshBasicMaterial map={consoleFace} toneMapped={false} />
                </mesh>
            </group>
        </group>
    </>;
}
