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
            args={[color, width > BREAK_POINT_MB ? 4 : 5, (width > BREAK_POINT_MB ? 140 : 160) - humidity]}
        />
    );
}

export default React.memo(Fog);
