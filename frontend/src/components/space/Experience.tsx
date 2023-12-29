import React from "react";
import {
    Avatars,
    Clouds,
    Fog,
    Lightning,
    Ocean,
    Stage,
    Star,
    SunLight,
    WeatherEnvironment
} from "./modules";
import { BakeShadows, PointerLockControls } from "@react-three/drei";
import { Physics } from "@react-three/rapier";

type Props = {
    weatherData: any;
    timePoint: "evening" | "night" | "lunch";
}

const Experience: React.FC<Props> = ({ weatherData, timePoint }) => {
    return (
        <>
            {/* コントローラー */}
            <PointerLockControls makeDefault />
            {/* 物理演算 */}
            <Physics debug={false}>
                {/* 薄曇、散在雲、切雲、厚雲のとき追加。曇り度によって透明度を制御 */}
                <WeatherEnvironment timePoint={timePoint} />
                {/* 霧 */}
                <Fog humidity={weatherData.main.humidity} timePoint={timePoint} />
                {/* 太陽 */}
                <SunLight description={weatherData.weather[0].description} timePoint={timePoint} />
                {/* 雨の時、シーンに追加 */}
                <Ocean />
                {/* 星 */}
                <Star amount={weatherData.clouds.all} timePoint={timePoint} />
                {/* 薄曇、散在雲、切雲のときはBrokenCloudでそれ以外はCloud */}
                <Clouds amount={weatherData.clouds.all} description={weatherData.weather[0].description} timePoint={timePoint} />
                {/* 雷 */}
                <Lightning description={weatherData.weather[0].description} />
                {/* アバター */}
                <Avatars />
                {/* ステージ */}
                <Stage description={weatherData.weather[0].description} timePoint={timePoint} />
                {/* シャドウベイク */}
                <BakeShadows />
            </Physics>
        </>
    );
}

export default Experience;