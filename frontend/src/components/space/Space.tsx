import React, { useMemo, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ReinhardToneMapping } from "three";
import { CinemaEffects, Effects, FilmContext, PersonalPlayback } from "../cinema/effects";
import Cinema from "../cinema/Cinema";
import { Navigation, usePassage } from "../passage/Navigation";
import Experience from "./Experience";
import { getBackgroundColor } from "@/utils/environments";
import { initialWeather } from "@/data/initial-weather";
import { localWeather, skies, timeOfDay, Weather } from "@/utils/weather";

// Keep the sky picker available for later experiments.
const showSkyPicker = false;

type Props = {
    setIsLocked: React.Dispatch<React.SetStateAction<boolean>>;
    isLocked: boolean;
    watching: boolean;
    setWatching: (value: boolean) => void;
};

function Space({ setIsLocked, isLocked, watching, setWatching }: Props) {
    const { navigation, prompt, city } = usePassage(watching, isLocked, setIsLocked);
    const film = useState<HTMLVideoElement | null>(null);
    const [personal, setPersonal] = useState<boolean>();
    const fx = useMemo(() => new CinemaEffects(), []);
    useEffect(() => () => { void fx.audio?.close(); }, [fx]);
    const surface = useRef<HTMLDivElement>(null);
    const display = useRef<HTMLDivElement>(null);
    const [near, setNear] = useState(false);
    const [weather, setWeather] = useState<Weather>(initialWeather);
    const [enabled, setEnabled] = useState(false);
    const [status, setStatus] = useState("");
    const [now, setNow] = useState(() => new Date());
    const controller = useRef<AbortController | null>(null);

    useEffect(() => {
        const config = new AbortController();
        if (showSkyPicker) fetch("/get-weather", { signal: config.signal, cache: "no-store" })
            .then(res => res.ok ? res.json() : null)
            .then(data => setEnabled(data?.enabled === true))
            .catch(() => { /* Offline presets remain available. */ });
        const tick = window.setInterval(() => setNow(new Date()), 30000);
        return () => {
            config.abort();
            clearInterval(tick);
            controller.current?.abort();
        };
    }, []);

    async function useLocation() {
        controller.current?.abort();
        const request = new AbortController();
        controller.current = request;
        const timeout = window.setTimeout(() => request.abort(), 14000);
        setStatus("取得中…");
        try {
            setWeather(await localWeather(request.signal));
            setStatus("現地の天気を反映しました");
        } catch {
            setWeather(initialWeather);
            setStatus("天気を取得できないため既定の空を表示しています");
        } finally {
            clearTimeout(timeout);
        }
    }

    const timePoint = timeOfDay(now, weather.sys);
    return (
        <Effects.Provider value={fx}>
            <FilmContext.Provider value={film}>
                {prompt}
                <Cinema onPersonalChange={setPersonal} near={near} walking={isLocked} watching={watching} display={display} surface={surface}
                    setWatching={setWatching} setIsLocked={setIsLocked} />
                {showSkyPicker && !watching && !isLocked && <aside className="weather-choice">
                    <label>空の設定
                        <select className="form-select form-select-sm d-inline-block w-auto ms-2"
                            disabled={status === "取得中…"}
                            value={Object.keys(skies).find(name => skies[name] === weather) ?? ""}
                            onChange={event => { setWeather(skies[event.target.value]); setStatus(""); }}>
                            {Object.keys(skies).map(name => <option key={name}>{name}</option>)}
                            {enabled && <option value="" disabled>現在地</option>}
                        </select>
                    </label>
                    {enabled && <>
                        <span>緯度・経度を小数1桁に丸め、当サイト経由で OpenWeather に送ります。</span>
                        <button onClick={useLocation} disabled={status === "取得中…"}
                            className="btn btn-sm btn-outline-light mx-2">現在地の天気を使う</button>
                        <span aria-live="polite">{status}</span>
                    </>}
                </aside>}
                <div className="fixed-top vw-100 vh-100 z-n1">
                    <Canvas shadows dpr={[1, 2]} gl={{ antialias: true, toneMapping: ReinhardToneMapping }}
                        camera={{ fov: 45, near: 0.01, far: 400 }}
                        style={{ background: getBackgroundColor(timePoint) }}>
                        <PersonalPlayback.Provider value={personal}>
                            <Navigation.Provider value={navigation}>
                                <Experience city={city && !watching} display={display} surface={surface} setNear={setNear} watching={watching} active={isLocked} weatherData={weather} timePoint={timePoint} setIsLocked={setIsLocked} />
                            </Navigation.Provider>
                        </PersonalPlayback.Provider>
                    </Canvas>
                </div>
            </FilmContext.Provider>
        </Effects.Provider>
    );
}

export default React.memo(Space);
