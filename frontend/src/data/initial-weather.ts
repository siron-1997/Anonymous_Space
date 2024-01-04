type InitialWeather = {
    coord: {
        lon: number;
        lat: number;
    };
    weather: [
        {
            main: string;
            description: string;
        }
    ];
    main: {
        humidity: number;
    };
    wind: {
        speed: number;
    };
    clouds: {
        all: number;
    };
    sys: {
        sunrise: number;
        sunset: number;
    };
};

export const initialWeather: InitialWeather = {
    coord: { lon: 0, lat: 0 }, // 経緯度
    weather: [
        { main: "Clouds", description: "broken clouds" } // 天候状態に関する説明 (プライマリのみ取得)
    ],
    main: {
        humidity: 0 // 湿度 (%)
    },
    wind: { speed: 0 }, // 風速 (m/s)
    clouds: { all: 0 }, // 雲量 (%)
    sys: { sunrise: 0, sunset: 0 } // 日の入り・日没時間
}