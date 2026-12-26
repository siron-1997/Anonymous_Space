import { initialWeather } from "@/data/initial-weather";
import { TimePoint } from "@/types/weather";

export type Weather = Pick<typeof initialWeather, "sys" | "main" | "clouds"> & {
    weather: { description: string }[];
};

export const skies: Record<string, Weather> = {
    "標準": initialWeather,
    "晴れ": { ...initialWeather, weather: [{ description: "clear sky" }] },
    "曇り": { ...initialWeather, weather: [{ description: "overcast clouds" }],
        main: { humidity: 72 }, clouds: { all: 95 } },
    "霧": { ...initialWeather, weather: [{ description: "mist" }],
        main: { humidity: 98 }, clouds: { all: 80 } },
};

const minutes = (date: Date) => date.getHours() * 60 + date.getMinutes();

export function timeOfDay(date: Date, sys: Weather["sys"]): TimePoint {
    const now = minutes(date);
    const rise = sys.sunrise ? minutes(new Date(sys.sunrise * 1000)) : 6 * 60;
    const set = sys.sunset ? minutes(new Date(sys.sunset * 1000)) : 18 * 60;
    const sinceRise = (now - rise + 1440) % 1440;
    const daylight = (set - rise + 1440) % 1440;
    if (sinceRise >= 45 && sinceRise < daylight - 180) return "lunch";
    if (sinceRise < daylight + 45 || sinceRise >= 1440 - 180) return "evening";
    return "night";
}

export async function localWeather(signal: AbortSignal): Promise<Weather> {
    const config = await fetch("/get-weather", { signal, cache: "no-store" });
    if (!config.ok) throw Error();
    const { csrf, enabled } = await config.json();
    if (!enabled || !csrf || !navigator.geolocation) throw Error();
    const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 6000 })
    );
    const res = await fetch("/get-weather", {
        method: "POST", signal,
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
        body: JSON.stringify({
            lat: Number(coords.latitude.toFixed(1)), lon: Number(coords.longitude.toFixed(1)),
        }),
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (!Number.isFinite(data?.sys?.sunrise) || !Number.isFinite(data?.sys?.sunset)
        || !Number.isFinite(data?.main?.humidity) || !Number.isFinite(data?.clouds?.all)
        || typeof data?.weather?.[0]?.description !== "string") throw Error();
    return data;
}
