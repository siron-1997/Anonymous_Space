import os

from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import OriginValidator
from django.conf import settings
from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
http = get_asgi_application()

from room.routing import websocket_urlpatterns

application = ProtocolTypeRouter({
    "http": http,
    "websocket": OriginValidator(URLRouter(websocket_urlpatterns), settings.WS_ORIGINS),
})
