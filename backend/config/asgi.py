"""
ASGI config for config project.

It exposes the ASGI callable as a module-level variable named ``application``.

For more information on this file, see
https://docs.djangoproject.com/en/4.2/howto/deployment/asgi/
"""

import os
from channels.auth import AuthMiddlewareStack
from channels.routing import ProtocolTypeRouter, URLRouter
from django.core.asgi import get_asgi_application
from django.urls import path
import consumers

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

websocket_urlpatterns: list = [
    path(r'ws/chat/(?p<room_name>\w+)/$'),
    consumers.SomeConsumer.as_asgi()
]

application = ProtocolTypeRouter({
    "http": get_asgi_application(),
     #ここでWebSocketサーバーのルーティングを登録( ws/chat/(?P<room_name>\w+)/ でconsumerを呼び出す )
     "websocket": AuthMiddlewareStack(
         URLRouter(
             websocket_urlpatterns
         )
     )
})

# application = get_asgi_application()
