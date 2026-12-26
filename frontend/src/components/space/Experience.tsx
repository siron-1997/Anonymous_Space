import React from "react";
import { Weather } from "@/utils/weather";
import { BakeShadows } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import {
    Avatars,
    Controls,
    Clouds,
    Fog,
    Lightning,
    Ocean,
    Section,
    Stage,
    Star,
    SunLight,
    WeatherEnvironment
} from "./modules";
import { DisplayedAvatars } from "./modules/Avatars";
import { Passage } from "../passage/Passage";
import { StageScreen } from "../cinema/StageScreen";
import { TimePoint } from "@/types/weather";

type Props = {
    active: boolean;
    surface: React.RefObject<HTMLDivElement | null>;
    display: React.RefObject<HTMLDivElement | null>;
    setNear: (value: boolean) => void;
    watching: boolean;
    city: boolean;
    weatherData: Weather;
    timePoint: TimePoint;
    setIsLocked: React.Dispatch<React.SetStateAction<boolean>>;
}

const Experience: React.FC<Props> = ({ city, weatherData, timePoint, setIsLocked, active, display, surface, setNear, watching }) => {

    return (
        <DisplayedAvatars>
            {/* 物理演算 */}
            <Physics debug={false}>
                {/* 薄曇、散在雲、切雲、厚雲のとき追加。曇り度によって透明度を制御 */}
                <WeatherEnvironment timePoint={timePoint} />
                {/* 霧 */}
                <Fog humidity={weatherData.main.humidity} timePoint={timePoint} />
                {/* 太陽 */}
                <SunLight description={weatherData.weather[0].description} timePoint={timePoint} />
                <Avatars active={active} display={display} surface={surface} setNear={setNear} />
                <Passage watching={watching}>
                    {/* 雨の時、シーンに追加 */}
                    <Ocean />
                    {/* 星 */}
                    <Star amount={weatherData.clouds.all} timePoint={timePoint} />
                    {/* 薄曇、散在雲、切雲のときはBrokenCloudでそれ以外はCloud */}
                    <Clouds amount={weatherData.clouds.all} description={weatherData.weather[0].description} timePoint={timePoint} />
                    {/* 雷 */}
                    <Lightning description={weatherData.weather[0].description} />
                    {/* セクション */}
                    {!watching && <Section />}
                    <StageScreen away={city} timePoint={timePoint} watching={watching} />
                    {/* ステージ */}
                    <Stage description={weatherData.weather[0].description} timePoint={timePoint} />
                </Passage>
                {/* シャドウベイク */}
                <BakeShadows />
            </Physics>
            {/* コントローラー */}
            {!watching && <Controls active={active} setActive={setIsLocked} />}
        </DisplayedAvatars>
    );
}

export default Experience;
