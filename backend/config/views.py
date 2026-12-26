import json

import requests
from django.conf import settings
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods


def number(value, lower, upper):
    return type(value) in (int, float) and lower <= value <= upper


def weather_fields(data):
    humidity = data["main"]["humidity"]
    clouds = data["clouds"]["all"]
    description = data["weather"][0]["description"]
    sun = {k: data["sys"][k] for k in ("sunrise", "sunset")}
    if not (number(humidity, 0, 100) and number(clouds, 0, 100)
            and isinstance(description, str) and 0 < len(description) <= 100
            and all(number(t, 1, 10**10) for t in sun.values())):
        raise ValueError
    return {"main": {"humidity": humidity}, "clouds": {"all": clouds},
            "weather": [{"description": description}], "sys": sun}


@never_cache
@require_http_methods(["GET", "POST"])
def get_weather(request):
    if request.method == "GET":
        return JsonResponse({"csrf": get_token(request),
                             "enabled": bool(settings.OPEN_WEATHER_MAP_API_KEY)})
    if not settings.OPEN_WEATHER_MAP_API_KEY:
        return JsonResponse({"error": "Weather disabled"}, status=503)
    try:
        data = json.loads(request.body)
        if not (number(data["lat"], -90, 90) and number(data["lon"], -180, 180)):
            raise ValueError
    except (ValueError, TypeError, KeyError, RecursionError):
        return JsonResponse({"error": "Invalid location"}, status=400)

    try:
        response = requests.get(
            "https://api.openweathermap.org/data/2.5/weather",
            params={"lat": round(data["lat"], 1), "lon": round(data["lon"], 1),
                    "appid": settings.OPEN_WEATHER_MAP_API_KEY},
            timeout=(2, 4), allow_redirects=False,
        )
        if response.status_code != 200:
            raise ValueError
        return JsonResponse(weather_fields(response.json()))
    except (requests.RequestException, ValueError, TypeError, KeyError, IndexError):
        return JsonResponse({"error": "Weather unavailable"}, status=502)
