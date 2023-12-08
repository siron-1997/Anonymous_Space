from django.http import JsonResponse
from config.settings import OPEN_WEATHER_MAP_API_KEY
import requests
import json

def get_weather(request):
    if request.method == 'POST':
        location: dict = json.loads(request.body)
        url = f'http://api.openweathermap.org/data/2.5/weather?lat={location["lat"]}&lon={location["lon"]}&appid={OPEN_WEATHER_MAP_API_KEY}'
        weather_response = requests.get(url)
        weather_data = weather_response.json()
        return JsonResponse(weather_data, safe=False)
    else:
        return JsonResponse({'error': 'Invalid request method'}, status=400)