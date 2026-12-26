import asyncio
import json
import logging
import math
import time
import uuid
from contextlib import suppress

from channels.generic.websocket import AsyncWebsocketConsumer
from django.conf import settings
from redis.asyncio import Redis
from redis.exceptions import RedisError, WatchError

from . import dial
from .cinema import at_time, update_screen

log = logging.getLogger(__name__)
INTERVAL = 0.1
LEASE = 30
SPAWN = {
    "position": {"x": -1.9, "y": 0.3, "z": 7.75},
    "quaternion": {"x": 0, "y": 0, "z": 0, "w": 1},
}


def parse_message(text):
    if not text or len(text.encode("utf-8")) > 512:
        raise ValueError
    return json.loads(text)


def parse_pose(text):
    return validate_pose(parse_message(text))


def validate_pose(pose):
    if not isinstance(pose, dict) or pose.keys() != {"position", "quaternion"}:
        raise ValueError
    for name, axes, limit in (("position", "xyz", 500), ("quaternion", "xyzw", 1)):
        vector = pose[name]
        if not isinstance(vector, dict) or vector.keys() != set(axes):
            raise ValueError
        for n in vector.values():
            if type(n) not in (int, float) or not (-limit <= n <= limit):
                raise ValueError
    if not math.isclose(sum(n*n for n in pose["quaternion"].values()), 1, abs_tol=0.001):
        raise ValueError
    return pose


# Indexed in the same order as the paired openings in passage/travel.ts.
DOORS = (
    ((-2.4, 11.42), (140, 6)),
    ((147, -1.82), (260, 3)),
    ((133, -1.82), (380, 3)),
)


# Leave enough room for the 0.48s swing before the next door can become
# the nearest one (5.25 units from the threshold on the shortest route).
AUTO_CLOSE_DISTANCE = 3.25


def near_door(pose, gate, radius=1.9):
    p = pose["position"]
    return any(math.hypot(p["x"] - x, p["z"] - z) <= radius and -0.3 < p["y"] < 1.5
               for x, z in DOORS[gate])


class Room:
    """Redis owns membership. One short-lived read cache per ASGI worker."""
    def __init__(self, db, key="anonymous:v2:visitors"):
        self.db = db
        self.key = key
        self.lock = asyncio.Lock()
        self.until = 0
        self.snapshot = {}
        self.screen_key = key + ":screen"
        self.screen = None
        self.door_keys = [key + ":door", key + ":volcano", key + ":island"]
        self.dial_key = key + ":dial"
        self.dial = dial.state(None)
        self.doors = [False] * len(DOORS)

    async def put(self, visitor_id, pose):
        # Redis 8 HSETEX writes pose and expiration atomically.
        await self.db.hsetex(self.key, visitor_id, json.dumps(pose), ex=LEASE)

    async def leave(self, visitor_id):
        await self.db.hdel(self.key, visitor_id)
        self.until = 0
        await self.read_room(fresh=True)

    async def close_if_empty(self, gate):
        # Recheck both ends atomically with respect to concurrent movement
        # or a new open command on another worker. Retry on the next sync.
        key = self.door_keys[gate]
        async with self.db.pipeline() as pipe:
            try:
                await pipe.watch(self.key, key)
                poses = await pipe.hvals(self.key)
                if any(near_door(json.loads(p), gate, AUTO_CLOSE_DISTANCE) for p in poses):
                    return False
                pipe.multi()
                pipe.delete(key)
                await pipe.execute()
                return True
            except WatchError:
                return False

    async def read(self, fresh=False):
        visitors, _, _, _ = await self.read_room(fresh)
        return visitors

    async def read_room(self, fresh=False):
        async with self.lock:
            if fresh or time.monotonic() >= self.until:
                async with self.db.pipeline(transaction=False) as pipe:
                    pipe.hgetall(self.key).get(self.screen_key).mget([*self.door_keys, self.dial_key])
                    raw, screen, doors = await pipe.execute()
                self.dial = dial.state(doors.pop())
                self.doors = [state == "open" for state in doors]
                self.screen = json.loads(screen) if screen else None
                self.snapshot = {uid: {"id": uid, **json.loads(data)} for uid, data in raw.items()}
                for gate, opened in enumerate(self.doors):
                    if opened and not any(near_door(p, gate, AUTO_CLOSE_DISTANCE)
                                          for p in self.snapshot.values()):
                        if await self.close_if_empty(gate):
                            self.doors[gate] = False
                selected = self.dial["destination"]
                if self.dial["open"] and not any(dial.near(p, selected, AUTO_CLOSE_DISTANCE)
                                                 for p in self.snapshot.values()):
                    if await dial.operate(self.db, self.dial_key, self.key,
                                          {"destination": selected, "open": False}, auto=True):
                        self.dial = {"destination": selected, "open": False, "closing": True}
                self.until = time.monotonic() + INTERVAL / 2
            return self.snapshot, self.screen, self.doors, self.dial


room = Room(Redis.from_url(settings.REDIS_URL, decode_responses=True,
                           socket_timeout=2, socket_connect_timeout=2))


class RoomConsumer(AsyncWebsocketConsumer):
    async def __call__(self, scope, receive, send):
        try:
            await super().__call__(scope, receive, send)
        finally:
            # Also release the lease on cancelled handshakes and transport errors.
            if hasattr(self, "uid"):
                await self.shutdown()

    async def connect(self):
        self.store = room
        self.uid = uuid.uuid4().hex
        self.pose = SPAWN
        self.pending = None
        self.next_control = 0
        self.next_door = 0
        self.tokens = 30
        self.updated = time.monotonic()
        self.task = None
        self.closing = False
        try:
            await self.store.put(self.uid, self.pose)
            self.previous, self.screen, self.doors, self.dial = await self.store.read_room(fresh=True)
            await self.accept()
            await self.send(text_data=json.dumps({
                "type": "snapshot", "my_id": self.uid,
                "visitor_info": list(self.previous.values()), "doors": self.doors, "dial": self.dial,
                "cinema": at_time(self.screen, time.time()),
            }))
            self.task = asyncio.create_task(self.sync())
        except (RedisError, OSError):
            await self.shutdown(1011)

    async def receive(self, text_data=None, bytes_data=None):
        if self.closing:
            return
        now = time.monotonic()
        self.tokens = min(30, self.tokens + (now - self.updated) * 20)
        self.updated = now
        if self.tokens < 1:
            await self.shutdown(1008)
            return
        self.tokens -= 1
        try:
            message = parse_message(text_data)
            if isinstance(message, dict) and message.get("type") == "cinema":
                if now < self.next_control or not await update_screen(
                        self.store.db, self.store.screen_key, message):
                    await self.send(text_data=json.dumps({"type": "cinema_busy"}))
                self.next_control = now + 0.25
            elif isinstance(message, dict) and message.get("type") == "dial":
                if now >= self.next_door:
                    self.next_door = now + .18
                    if self.pending:
                        await self.store.put(self.uid, self.pending)
                    await dial.operate(self.store.db, self.store.dial_key, self.store.key,
                                       message, self.pending or self.pose)
            elif isinstance(message, dict) and message.get("type") == "door":
                gate = message.get("gate", 0)
                if (not message.keys() <= {"type", "gate", "open"} or type(message.get("open")) is not bool
                        or type(gate) is not int or not 0 <= gate < len(DOORS)):
                    raise ValueError
                if now >= self.next_door and near_door(self.pending or self.pose, gate):
                    self.next_door = now + 0.4
                    if message["open"]:
                        # A visitor can move and press F between two pose flushes.
                        if self.pending:
                            await self.store.put(self.uid, self.pending)
                        await self.store.db.set(self.store.door_keys[gate], "open")
                    else:
                        await self.store.db.delete(self.store.door_keys[gate])
            else:
                self.pending = validate_pose(message)
        except (RedisError, OSError):
            await self.shutdown(1011)
        except (ValueError, RecursionError):
            await self.shutdown(1008)

    async def sync(self):
        refresh = time.monotonic() + LEASE / 3
        try:
            while True:
                await asyncio.sleep(INTERVAL)
                if self.pending or time.monotonic() >= refresh:
                    self.pose = self.pending or self.pose
                    self.pending = None
                    await self.store.put(self.uid, self.pose)
                    refresh = time.monotonic() + LEASE / 3
                current, screen, doors, selector = await self.store.read_room()
                if self.screen != screen:
                    self.screen = screen
                    await self.send(text_data=json.dumps({
                        "type": "cinema", "cinema": at_time(screen, time.time()),
                    }))
                changed = [v for k, v in current.items()
                           if k != self.uid and self.previous.get(k) != v]
                left = list(self.previous.keys() - current.keys() - {self.uid})
                if changed or left or doors != self.doors or selector != self.dial:
                    self.doors, self.dial = doors, selector
                    await self.send(text_data=json.dumps({
                        "type": "delta", "changed": changed, "left": left, "doors": doors, "dial": selector,
                    }))
                self.previous = current
        except (RedisError, OSError):
            await self.shutdown(1011)
        except Exception:
            log.exception("Room synchronization failed")
            await self.shutdown(1011)

    async def shutdown(self, code=None):
        if self.closing:
            return
        self.closing = True
        if self.task and self.task is not asyncio.current_task():
            self.task.cancel()
            with suppress(asyncio.CancelledError):
                await self.task
        try:
            await self.store.leave(self.uid)
        except RedisError:
            log.warning("Room cleanup deferred to lease expiry")
        if code:
            with suppress(OSError):
                await self.close(code=code)

    async def disconnect(self, close_code):
        await self.shutdown()
