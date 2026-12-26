"""One shared, expiring playback clock per room. Never store URLs or fetch media."""
import json
import re
import time
import uuid

from redis.exceptions import WatchError

MAX_TIME = 86400
SCREEN_TTL = 6 * 3600
SOURCE = re.compile(r"[A-Za-z0-9_-]{11}|/media/[A-Za-z0-9_-]{1,80}\.(?:mp4|webm)")


def validate(command):
    action = command.get("action")
    fields = {"type", "action", "revision"}
    revision = command.get("revision")
    if revision is not None and (not isinstance(revision, str)
                                 or not re.fullmatch("[0-9a-f]{32}", revision)):
        raise ValueError
    if action == "load":
        fields.add("video")
        video = command.get("video")
        if not isinstance(video, str) or not SOURCE.fullmatch(video):
            raise ValueError
    elif action == "seek":
        fields.add("position")
        position = command.get("position")
        if type(position) not in (int, float) or not 0 <= position <= MAX_TIME:
            raise ValueError
    elif action not in ("play", "pause", "clear"):
        raise ValueError
    if command.keys() != fields or command["type"] != "cinema":
        raise ValueError


def at_time(state, now):
    if not state:
        return None
    elapsed = max(0, now - state["at"]) if state["playing"] else 0
    return {"video": state["video"], "revision": state["revision"],
            "playing": state["playing"], "position": min(MAX_TIME, state["position"] + elapsed)}


async def update_screen(db, key, command):
    # Ignore delayed controls for a video that was replaced on another worker.
    validate(command)
    async with db.pipeline() as pipe:
        try:
            await pipe.watch(key)
            raw = await pipe.get(key)
            old = json.loads(raw) if raw else None
            if command["revision"] != (old and old["revision"]):
                return False
            action = command["action"]
            if not old and action != "load":
                return False
            now = time.time()
            pipe.multi()
            if action == "clear":
                pipe.delete(key)
            else:
                if action == "load":
                    state = {"video": command["video"], "position": 0, "playing": True}
                else:
                    state = at_time(old, now)
                    if action == "seek":
                        state["position"] = command["position"]
                    else:
                        state["playing"] = action == "play"
                state.update(at=now, revision=uuid.uuid4().hex)
                pipe.set(key, json.dumps(state), ex=SCREEN_TTL)
            await pipe.execute()
            return True
        except WatchError:
            return False
