from django.urls import path
from . import consumers

websocket_urlpatterns = [
    # path を指定 127.0.0.1:8000/ws に繋げる
    path('ws', consumers.RoomConsumer.as_asgi()),
]