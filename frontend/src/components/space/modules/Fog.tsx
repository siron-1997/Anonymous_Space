import React from "react";
import { getFogColor } from "@/utils/environments";
import { useWindowSize } from "@/hooks";
import { BREAK_POINT_MB } from "@/data/break-points";
import { TimePoint } from "@/types/weather";

type Props = {
    humidity: number;
    timePoint: TimePoint;
}

const Fog: React.FC<Props> = ({ humidity, timePoint }) => {
    const { width } = useWindowSize();
    const color = getFogColor(timePoint);

    return (
        <fog
            attach="fog"
            color={color}
            near={width > BREAK_POINT_MB ? 4 : 5} // 湿度に応じて霧の最少距離を制御
            far={width > BREAK_POINT_MB ? 140 - humidity : 160 - humidity} // 湿度に応じて霧の最大距離を制御
        />
    );
}

export default React.memo(Fog);