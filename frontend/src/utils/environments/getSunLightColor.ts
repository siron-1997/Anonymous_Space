import { envColors } from "../../data/env-colors";

type WeatherColor = {
    thickCloud: string;
    thinCloud: string;
    clearSky: string;
}
type TimePoint = "evening" | "night" | "lunch";

const setCurrentWeatherColor = (description: String, timePointColor: WeatherColor) => {
    let color: string = "";

    switch (description) {
        // 雨、雨雲、霧
        case "light rain":
        case "moderate rain":
        case "heavy intensity rain":
        case "very heavy rain":
        case "extreme rain":
        case "freezing rain":
        case "light intensity shower rain":                  
        case "shower rain":
        case "heavy intensity shower rain":
        case "ragged shower rain":
        case "thunderstorm with light rain":
        case "thunderstorm with rain":
        case "thunderstorm with heavy rain":
        case "thunderstorm with light drizzle":
        case "thunderstorm with drizzle":
        case "thunderstorm with heavy drizzle":
        case "light thunderstorm":
        case "thunderstorm":
        case "heavy thunderstorm":
        case "ragged thunderstorm":
        case "overcast clouds":
        case "mist":
            color = timePointColor.thickCloud;
            break
        // 曇り
        case "few clouds":
        case "scattered clouds":
        case "broken clouds":
            color = timePointColor.thinCloud;
            break
        // 快晴
        case "clear sky":
            color = timePointColor.clearSky;
            break
        default:
            break
    }

    return color;
}

const getSunLightColor = (description: String, timePoint: TimePoint) => {
    let sunLightColor: string = "";

    switch (timePoint) {
        case "evening":
            sunLightColor = setCurrentWeatherColor(description, envColors.evening);
            break
        case "night":
            sunLightColor = setCurrentWeatherColor(description, envColors.night);
            break
        case "lunch":
            sunLightColor = setCurrentWeatherColor(description, envColors.lunch);
            break
        default:
            break
    }

    return sunLightColor;
}

export default getSunLightColor;