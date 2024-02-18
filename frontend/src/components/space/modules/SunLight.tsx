import React, { useRef, useEffect } from "react"
import { useHelper } from "@react-three/drei";
import { DirectionalLightHelper, DirectionalLight } from "three";
import { getSunIntensity, getSunLightColor } from "@/utils/environments";
import { TimePoint } from "@/types/weather";

type Props = {
    description: string;
    timePoint: TimePoint;
}

const SunLight: React.FC<Props> = ({ description, timePoint }) => {
    const sunLightRef = useRef<DirectionalLight>(new DirectionalLight());
    const sunLightHelper = useHelper(sunLightRef, DirectionalLightHelper, 1);

    const mapSize: number = 512,
          halfSize: number = 20;

    const color: string = getSunLightColor(description, timePoint),
          intensity: number = getSunIntensity(description, timePoint);

    useEffect(() => {
        if (sunLightHelper.current !== undefined) {
            sunLightHelper.current.visible = false;
        }
    }, [sunLightHelper]);

    return (
        <directionalLight
            ref={sunLightRef}
            castShadow
            color={color}
            intensity={intensity}
            position={[50, 50, 50]}
            shadow-mapSize={[mapSize, mapSize]}
            shadow-camera-near={1}
            shadow-camera-far={100}
            shadow-camera-left={- halfSize}
            shadow-camera-right={halfSize}
            shadow-camera-top={halfSize}
            shadow-camera-bottom={- halfSize}
            shadow-radius={10}
            shadow-normalBias={0.11}
        />
    );
}

export default React.memo(SunLight);