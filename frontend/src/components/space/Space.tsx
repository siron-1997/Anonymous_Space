import React, { lazy, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ReinhardToneMapping } from "three";
import axios from "axios";
import Experience from "./Experience";
import { TimePoint } from "@/types/weather";
import { getBackgroundColor } from "@/utils/environments";
import { initialWeather } from "@/data/initial-weather";

type Props = {
    setIsLocked: React.Dispatch<React.SetStateAction<boolean>>;
}

const Space: React.FC<Props> = ({ setIsLocked }) => {
    const [weatherData, setWeatherData] = useState<any>(initialWeather);
    const [timePoint, setTimePoint] = useState<TimePoint>("night");
    /**
     * Open Weather Map API の Current Weather Data 情報を取得
     * 取得に失敗した際は、デフォルトデータを挿入
     */
    const getCurrentWeather = async (lat: number, lon: number) => {
        try {
            const res = await axios.post(`${process.env.REACT_APP_BACKEND_DOMAIN_NAME}/get-weather`, {
                lat: lat,
                lon: lon,
            });
            setWeatherData(res?.data);
        } catch (error) {
            initialWeather.coord.lon = lon;
            initialWeather.coord.lat = lat;
            setWeatherData(initialWeather);
            console.error("現在の気象情報データの取得に失敗しました。", error);
        }
    }

    useEffect(() => {
        if ("geolocation" in navigator) {
            navigator.permissions.query({ name: "geolocation" }).then(async permissionStatus => {
                // 位置情報の取得許可を得た場合、ユーザーの経緯度を設定
                if (permissionStatus.state === "granted") {
                    if (navigator.geolocation) {
                        navigator.geolocation.getCurrentPosition(async position => {
                            let lat: number = position.coords.latitude, // 緯度
                                lon: number = position.coords.longitude // 経度
                            await getCurrentWeather(lat, lon);
                        });
                    }
                // 位置情報の取得を拒否された場合、固定の経緯度を設定
                } else {
                    await getCurrentWeather(35.06472449733225, 135.8277975469669);
                }
            });
        }
    }, []);

    useEffect(() => {
        // 現在時刻を取得（時、分）
        const currentTime: Date = new Date(),
              currentHour: number = currentTime.getHours(),
              currentMinute: number = currentTime.getMinutes() / 100;
        // 現在時刻のポイントとエリア周辺の分を設定
        const currentPoint: number = currentHour + currentMinute;
        const areaMinute: number = 45 / 100;
        // 日の入りの開始・終了ポイントを設定
        let startSunrise: number = 3,
            endSunrise: number = 6 + areaMinute;
        // 日没の開始・終了ポイントを設定
        let startSunset: number = 15,
            endSunset: number = 18 + areaMinute;

        // 日の入り情報が含まれている場合、日の入り終了ポイントを更新
        if (weatherData.sys.sunrise) {
            const sunriseTime: Date = new Date(weatherData.sys.sunrise * 1000),
                  sunriseHour: number = sunriseTime.getHours(),
                  sunriseMinute: number = sunriseTime.getMinutes() / 100;
            endSunrise = (sunriseHour + sunriseMinute) + areaMinute;
        }
        // 日没情報が含まれている場合、日没終了ポイントを更新
        if (weatherData.sys.sunset) {
            const sunsetTime: Date = new Date(weatherData.sys.sunset * 1000),
                  sunsetHour: number = sunsetTime.getHours(),
                  sunsetMinute: number = sunsetTime.getMinutes() / 100;
            endSunset = (sunsetHour + sunsetMinute) + areaMinute;
        }

        // 現在時刻のポイントが朝昼に位置
        if ((currentPoint > endSunrise) && (currentPoint < startSunrise)) {
            setTimePoint("lunch");
        // 現在時刻のポイントが日の入り or 日没に位置
        } else if (((currentPoint > startSunrise) && (currentPoint < endSunrise)) || ((currentPoint > startSunset) && (currentPoint < endSunset))) {
            setTimePoint("evening");
        // 現在時刻のポイントが朝昼、日の入り or 日没に位置せず夜間に位置
        } else {
            setTimePoint("night");
        }
    }, [weatherData]);

    return (
        <div className="fixed-top vw-100 vh-100 z-n1">
            <Canvas
                shadows
                dpr={[1, 2]}
                gl={{
                    antialias: true,
                    toneMapping: ReinhardToneMapping
                }}
                camera={{ fov: 45, near: 0.01, far: 400 }}
                className="w-100 h-100"
                style={{ background: getBackgroundColor(timePoint) }}
            >
                <Experience weatherData={weatherData} timePoint={timePoint} setIsLocked={setIsLocked} />
            </Canvas>
        </div>
    );
}

export default Space;