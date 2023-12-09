import React, { lazy, Suspense, useEffect, useState, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { BakeShadows } from "@react-three/drei";
import { ReinhardToneMapping } from "three";
import { ModelViewerLoading } from "../etc";
import { Clouds, Controls, Fog, Ghost, Lightning, Ocean, Rain, Stage, Star, SunLight, WeatherEnvironment } from "./modules";
import axios from "axios";
import "bootstrap/dist/css/bootstrap.min.css";

// type Props = {
//     setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
// }
type Points = {
    lunch: boolean;
    evening: boolean;
    night: boolean;
}
type TimePoint = "evening" | "night" | "lunch";

const Space: React.FC = () => {
    const [data, setData] = useState<any>(null);
    const [timePoint, setTimePoint] = useState<TimePoint>("night");
    const [currentWeathers, setCurrentWeathers] = useState<any>([]);
    const [isViewerLoading, setIsViewerLoading] = useState<boolean>(false);

    const currentData: any = data !== null;

    const getCurrentWeather = async (lat: number, lon: number) => {
        try {
            const res = await axios.post(`${process.env.REACT_APP_BACKEND_DOMAIN_NAME}/get-weather`, {
                lat: lat,
                lon: lon,
            });
            setData(res?.data);
        } catch (error) {
            setData("default");
            console.log("current weather data error", error);
        }
    }

    useEffect(() => {
        if ("geolocation" in navigator) {
            navigator.permissions.query({ name: "geolocation" }).then(async permissionStatus => {
                if (permissionStatus.state === "granted") { // 位置情報の取得が許可
                    if (navigator.geolocation) {
                        navigator.geolocation.getCurrentPosition(async position => {
                            let lat: number = position.coords.latitude, // 緯度
                                lon: number = position.coords.longitude // 経度
                            await getCurrentWeather(lat, lon);
                        });
                    }
                } else { // 位置情報の取得がブロック
                    await getCurrentWeather(35.06472449733225, 135.8277975469669);
                }
            });
        }
    }, [currentData]);

    useEffect(() => {
        if (data) {
            const currentTime: Date = new Date(),
                  currentHour: number = currentTime.getHours(),
                  currentMinute: number = currentTime.getMinutes() / 100;
            const currentPoint = currentHour + currentMinute;
    
            const areaMinute: number = 45 / 100;
    
            let startSunrise: number = 3, // 日の入り開始
                endSunrise: number = 6 + areaMinute; // 日の入り終了
    
            let startSunset: number = 15, // 日没開始
                endSunset: number = 18 + areaMinute; // 日没終了
    
            if (data?.sys?.sunrise) {
                const sunriseTime: Date = new Date(data.sys.sunrise * 1000),
                      sunriseHour: number = sunriseTime.getHours(),
                      sunriseMinute: number = sunriseTime.getMinutes() / 100;
                endSunrise = (sunriseHour + sunriseMinute) + areaMinute; // 日の入り終了
            }
    
            if (data?.sys?.sunset) {
                const sunsetTime: Date = new Date(data.sys.sunset * 1000),
                      sunsetHour: number = sunsetTime.getHours(),
                      sunsetMinute: number = sunsetTime.getMinutes() / 100;
                endSunset = (sunsetHour + sunsetMinute) + areaMinute; // 日没ポイント後
            }
    
            const points: Points = {
                lunch: currentPoint > endSunrise && currentPoint < startSunset,
                evening: (currentPoint > startSunrise && currentPoint < endSunrise) || (currentPoint > startSunset && currentPoint < endSunset),
                night: currentPoint > endSunset || currentPoint < startSunrise
            }
    
            setTimePoint(points.lunch ? "lunch" : points.evening ? "evening" : "night");
            setCurrentWeathers(data?.weather ? data?.weather : [{ main: "Clear", description: "clear sky" }]);
            setIsViewerLoading(true);

            console.log(timePoint)
        }
    }, [data, currentWeathers]);

    return (
        <Suspense fallback={<ModelViewerLoading isLoading={true} />}>
            <div className="fixed-top vw-100 vh-100">
                <Canvas
                    shadows
                    dpr={[1, 2]}
                    gl={{
                        antialias: true,
                        toneMapping: ReinhardToneMapping
                    }}
                    camera={{ fov: 45, near: 0.01, far: 200 }}
                    className="w-100 h-100"
                >
                    {/* 薄曇、散在雲、切雲、厚雲のとき追加。曇り度によって透明度を制御 */}
                    <WeatherEnvironment timePoint={timePoint} />
                    {/* 霧 */}
                    <Fog humidity={data?.main?.humidity} timePoint={timePoint} />
                    {/* 太陽 */}
                    <SunLight currentWeathers={currentWeathers} timePoint={timePoint} />
                    {/* 雨の時、シーンに追加 */}
                    <Ocean visible={data?.rain !== undefined ? true : true} />
                    {/* 星 */}
                    <Star opacity={data?.clouds?.all} timePoint={timePoint} />
                    {/* 薄曇、散在雲、切雲のときはBrokenCloudでそれ以外はCloud */}
                    <Clouds cloudsAll={data?.clouds?.all} currentWeathers={currentWeathers} timePoint={timePoint} />
                    {/* 雷 */}
                    <Lightning currentWeathers={currentWeathers} />
                    {/* アバター */}
                    <Ghost />
                    {/* ステージ */}
                    <Stage currentWeathers={currentWeathers} timePoint={timePoint} />
                    {/* シャドウベイク */}
                    <BakeShadows />
                    {/* 開発用コントローラー */}
                    <Controls />
                </Canvas>
                {/* <Rain data={data} currentWeathers={currentWeathers} /> */}
            </div>
        </Suspense>
    );
}

export default Space;