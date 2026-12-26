import asyncio
import json
import os
import uuid
from unittest.mock import patch

import requests
from channels.testing import WebsocketCommunicator
from django.conf import settings
from django.test import Client, SimpleTestCase, override_settings
from redis.asyncio import Redis

from config.asgi import application
from room import dial
from room.cinema import at_time, validate
from room.consumers import Room, SPAWN, parse_pose


class RoomTests(SimpleTestCase):
    def test_pose(self):
        self.assertEqual(parse_pose(json.dumps(SPAWN)), SPAWN)
        for value in [None, "", "x"*513, "[]", "{}",
                      json.dumps(dict(SPAWN, position={"x": 501, "y": 0, "z": 0})),
                      json.dumps(dict(SPAWN, position={"x": True, "y": 0, "z": 0})),
                      json.dumps(dict(SPAWN, quaternion=dict(x=0, y=0, z=0, w=0)))]:
            with self.assertRaises(ValueError):
                parse_pose(value)

    def test_screen_validation_and_clock(self):
        load = dict(type="cinema", action="load", revision=None, video="123456789_-")
        validate(load)
        validate(dict(load, video="/media/lake_01.mp4"))
        validate(dict(load, video="/media/test.webm"))
        for invalid in ("/media/../file.mp4", "/media/a.js", "/media/a.mp4?token=x",
                        "//example.org/video.mp4", "/media/a/b.webm", "file:///a.mp4"):
            with self.assertRaises(ValueError):
                validate(dict(load, video=invalid))
        for bad in [dict(load, video="https://example.org"), dict(load, video="x"*12),
                    dict(load, revision=42), dict(load, url="anything"),
                    dict(load, action="play"), dict(load, action="unknown")]:
            with self.assertRaises(ValueError):
                validate(bad)
        for position in (True, -1, 86401, float("nan"), "60"):
            with self.assertRaises(ValueError):
                validate(dict(type="cinema", action="seek", revision=None, position=position))
        state = dict(video=load["video"], playing=True, at=100, position=3, revision="x")
        self.assertEqual(at_time(state, 120)["position"], 23)
        self.assertEqual(at_time(dict(state, playing=False), 120)["position"], 3)

    async def test_origin(self):
        for headers in ([], [(b"origin", b"https://other.invalid")]):
            client = WebsocketCommunicator(application, "/ws", headers=headers)
            self.assertFalse((await client.connect())[0])
            await client.disconnect()

    async def test_workers(self):
        key = "test:" + uuid.uuid4().hex
        if os.getenv("TEST_REDIS_URL"):
            db = Redis.from_url(os.environ["TEST_REDIS_URL"], decode_responses=True)
        else:
            from fakeredis import FakeAsyncRedis
            db = FakeAsyncRedis(version=(8, 0), decode_responses=True)

        a, b = Room(db, key), Room(db, key)
        clients = []

        async def join(store, expected_video=None, door=False):
            # Two independent worker caches, one shared Redis hash.
            with patch("room.consumers.room", store):
                ws = WebsocketCommunicator(application, "/ws", headers=[
                    (b"origin", settings.WS_ORIGINS[0].encode())])
                self.assertTrue((await ws.connect())[0])
                clients.append(ws)
                first = await ws.receive_json_from()
                self.assertEqual(first["type"], "snapshot")
                self.assertNotIn("channel_name", str(first))
                self.assertEqual((first["cinema"] or {}).get("video"), expected_video)
                self.assertEqual(first["doors"], [door, False, False])
                return ws, first["my_id"]

        async def until(ws, predicate):
            async with asyncio.timeout(4):
                while True:
                    message = await ws.receive_json_from(timeout=3)
                    if predicate(message):
                        return message

        try:
            # Even an old, persistent open flag must not survive an empty room.
            await db.set(a.door_keys[0], "open")
            first, first_id = await join(a)
            self.assertIsNone(await db.get(a.door_keys[0]))
            second, second_id = await join(b)
            third, third_id = await join(a)
            await until(first, lambda m: third_id in [x["id"] for x in m["changed"]])
            await until(second, lambda m: third_id in [x["id"] for x in m["changed"]])
            self.assertEqual(set((await b.read(True))), {first_id, second_id, third_id})
            for x in (1, 2, 3):
                await second.send_json_to(dict(SPAWN, position={"x": x, "y": 0.3, "z": 10}))
            for ws in (first, third):
                await until(ws, lambda m: any(v["id"] == second_id and v["position"]["x"] == 3
                                              for v in m["changed"]))
            async def screen(ws):
                return (await until(ws, lambda m: m["type"] == "cinema"))["cinema"]

            load = dict(type="cinema", action="load", video="123456789_-", revision=None)
            await first.send_json_to(load)
            playing = await screen(second)
            self.assertTrue(playing["playing"])
            self.assertGreater(await db.ttl(a.screen_key), 0)
            await screen(third)
            await screen(first)
            await second.send_json_to(dict(type="cinema", action="pause", revision=playing["revision"]))
            paused = await screen(third)
            self.assertFalse(paused["playing"])
            await screen(first)
            await third.send_json_to(dict(type="cinema", action="seek", position=42,
                                          revision=paused["revision"]))
            sought = await screen(first)
            self.assertEqual(sought["position"], 42)
            fourth, _ = await join(b, load["video"])
            await fourth.send_json_to(dict(type="cinema", action="play", revision=sought["revision"]))
            resumed = await screen(first)
            self.assertTrue(resumed["playing"])
            self.assertGreaterEqual(resumed["position"], 42)
            await asyncio.sleep(0.26)
            await first.send_json_to(dict(type="cinema", action="clear", revision=paused["revision"]))
            await until(first, lambda m: m["type"] == "cinema_busy")
            await second.send_json_to(dict(type="cinema", action="clear", revision=resumed["revision"]))
            self.assertIsNone(await screen(first))
            # Visitors must be near a door. Either side controls the same leaf.
            await first.send_json_to(dict(type="door", open=True))
            await first.send_json_to(dict(SPAWN, position=dict(x=-2.4, y=.15, z=10.6)))
            self.assertFalse((await until(second, lambda m: any(
                v["id"] == first_id for v in m.get("changed", []))))["doors"][0])
            await first.send_json_to(dict(type="door", open=True))
            await until(second, lambda m: m.get("doors") == [True, False, False])
            late, _ = await join(b, door=True)
            await late.send_json_to(dict(SPAWN, position=dict(x=140, y=.15, z=5)))
            await late.send_json_to(dict(type="door", open=False))
            await until(first, lambda m: m.get("doors") == [False, False, False])
            await second.send_json_to(dict(SPAWN, position=dict(x=147, y=.15, z=-1.82)))
            await second.send_json_to(dict(type="door", gate=1, open=True))
            await until(first, lambda m: m.get("doors") == [False, True, False])
            await third.send_json_to(dict(SPAWN, position=dict(x=380, y=.15, z=3)))
            await third.send_json_to(dict(type="door", gate=2, open=True))
            await until(first, lambda m: m.get("doors") == [False, True, True])
            # Moving away does not shut a door on somebody at its other end.
            await late.send_json_to(dict(SPAWN, position=dict(x=260, y=.15, z=2)))
            await until(first, lambda m: any(v["position"]["x"] == 260 for v in m.get("changed", [])))
            await second.send_json_to(dict(SPAWN, position=dict(x=142, y=.15, z=-1.82)))
            kept = await until(first, lambda m: any(v["position"]["x"] == 142 for v in m.get("changed", [])))
            self.assertEqual(kept["doors"], [False, True, True])
            await late.send_json_to(dict(SPAWN, position=dict(x=260, y=.15, z=-.4)))
            await until(first, lambda m: m.get("doors") == [False, False, True])
            await third.send_json_to(SPAWN)
            await until(first, lambda m: m.get("doors") == [False, False, False])
            # The dial and the door share one atomic state across workers.
            home = dict(SPAWN, position=dict(x=-5.25, y=.15, z=9.4))
            away = dict(SPAWN, position=dict(x=258, y=.15, z=1.5))
            async def operate(pose, target, **options):
                return await dial.operate(db, a.dial_key, key, dict(destination=target, **options), pose)

            self.assertFalse(await operate(SPAWN, 2))
            self.assertFalse(await operate(away, 2))
            with self.assertRaises(ValueError):
                await operate(home, 4)
            await first.send_json_to(home)
            await first.send_json_to(dict(type="dial", destination=2))
            await until(second, lambda m: m.get("dial", {}).get("destination") == 2)
            self.assertFalse(await operate(home, 1, open=True))
            self.assertTrue(await operate(home, 2, open=True))
            await until(second, lambda m: m.get("dial", {}).get("open"))
            self.assertFalse(await operate(home, 3))
            self.assertFalse(await operate(away, 2, open=False))
            self.assertTrue(await operate(home, 2, open=False))
            self.assertFalse(await operate(home, 3))
            await until(second, lambda m: m.get("dial", {}).get("closing"))
            await until(second, lambda m: m.get("dial", {}).get("closing") is False)
            self.assertTrue(await operate(home, 3))
            self.assertTrue(await operate(home, 3, open=True))
            # Arriving on the island must not hold the lake arch open.
            await first.send_json_to(dict(SPAWN, position=dict(x=378, y=.15, z=2.25)))
            await until(second, lambda m: m.get("dial", {}).get("destination") == 3
                        and not m["dial"]["open"])
            await late.disconnect()
            clients.remove(late)
            await fourth.disconnect()
            clients.remove(fourth)
            await second.disconnect()
            clients.remove(second)
            for ws in (first, third):
                await until(ws, lambda m: second_id in m.get("left", []))
            self.assertEqual(await db.hlen(key), 2)
            await a.put("expired", SPAWN)
            self.assertGreater((await db.httl(key, "expired"))[0], 0)
            await db.hexpire(key, 0, "expired")
            self.assertNotIn("expired", await b.read(True))
            await first.send_json_to({})
            self.assertEqual((await first.receive_output())["type"], "websocket.close")
            await until(third, lambda m: first_id in m.get("left", []))
        finally:
            for ws in clients:
                await ws.disconnect()
            remaining = await db.hlen(key)
            await db.delete(key, a.screen_key, a.dial_key, *a.door_keys)
            await db.aclose()
        self.assertEqual(remaining, 0)


@override_settings(ALLOWED_HOSTS=["testserver"], OPEN_WEATHER_MAP_API_KEY="test-only")
class WeatherTests(SimpleTestCase):
    def setUp(self):
        self.browser = Client(enforce_csrf_checks=True)
        self.token = self.browser.get("/get-weather", secure=True).json()["csrf"]

    def post(self, **body):
        return self.browser.post("/get-weather", body, content_type="application/json",
                                 secure=True, HTTP_X_CSRFTOKEN=self.token,
                                 HTTP_ORIGIN="https://testserver")

    @patch("config.views.requests.get")
    def test_weather(self, get):
        self.assertEqual(self.browser.post("/get-weather", secure=True).status_code, 403)
        self.assertEqual(self.post(lat=100, lon=0).status_code, 400)
        get.assert_not_called()
        get.return_value.status_code = 200
        get.return_value.json.return_value = {
            "coord": {}, "weather": [{"description": "clear sky"}],
            "main": {"humidity": 20}, "clouds": {"all": 0},
            "sys": {"sunrise": 10, "sunset": 20},
        }
        response = self.post(lat=12.345, lon=45.678)
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("coord", response.json())
        self.assertTrue(get.call_args.args[0].startswith("https://"))
        self.assertEqual(get.call_args.kwargs["params"]["lat"], 12.3)
        get.return_value.json.return_value = {}
        self.assertEqual(self.post(lat=0, lon=0).status_code, 502)
        get.return_value.status_code = 429
        self.assertEqual(self.post(lat=0, lon=0).status_code, 502)
        get.side_effect = requests.Timeout
        self.assertEqual(self.post(lat=0, lon=0).status_code, 502)

    @override_settings(OPEN_WEATHER_MAP_API_KEY="")
    def test_no_key(self):
        self.assertEqual(self.post(lat=0, lon=0).status_code, 503)
