"""One shared arched door, paired with exactly one return at a time."""
import json
import math
import time

from redis.exceptions import WatchError

# Lake, town, volcano, island. Match the arch positions in travel.ts.
ARCHES = ((-5.25, 10.25), (141.05, 8.7), (258, 2.25), (378, 2.25))
# Allow the 0.48s animation and a room update before unlocking the dial.
CLOSING = 0.65


def state(raw):
    value = json.loads(raw) if raw else {"destination": 1, "open": False}
    return {"destination": value["destination"], "open": value["open"],
            "closing": value.get("until", 0) > time.time()}


def near(pose, destination, radius):
    p = pose["position"]
    return -0.3 < p["y"] < 1.5 and any(
        math.hypot(p["x"] - x, p["z"] - z) <= radius
        for x, z in (ARCHES[0], ARCHES[destination]))


async def operate(db, key, members, command, pose=None, auto=False):
    destination = command.get("destination")
    if (not command.keys() <= {"type", "open", "destination"}
            or type(destination) is not int or not 1 <= destination < len(ARCHES)
            or ("open" in command and type(command["open"]) is not bool)):
        raise ValueError
    if not auto and not near(pose, destination, 1.9):
        return False

    async with db.pipeline() as pipe:
        try:
            await pipe.watch(key)
            current = state(await pipe.get(key))
            if current["closing"]:
                return False
            change = "open" not in command
            if change:
                if current["open"]:
                    return False
            elif current["destination"] != destination or current["open"] == command["open"]:
                return False
            value = {"destination": destination, "open": command.get("open", False)}
            if current["open"]:
                # Automatic closing also checks the return side. A manual
                # close may not strand a visitor standing in the threshold.
                await pipe.watch(members)
                radius = 3.25 if auto else .27
                if any(near(json.loads(raw), destination, radius) for raw in await pipe.hvals(members)):
                    return False
                value["until"] = time.time() + CLOSING
            pipe.multi()
            pipe.set(key, json.dumps(value))
            await pipe.execute()
            return True
        except WatchError:
            return False
